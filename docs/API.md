# REST API Reference — PRAVAHA Backend

All API endpoints are served by the FastAPI application ([main.py](../first-flush/backend/main.py)) under `/api/*` and proxied same-origin by Next.js App Router handlers under `/api/auth/*`, `/api/backend/*`, and `/api/uploads/*`.

> Interactive Swagger documentation is exposed at `/docs` on a running backend server. All endpoints below are verified against router implementations in [first-flush/backend/app/routers](../first-flush/backend/app/routers).

---

## Authentication & Token Model

- **Session Delivery:** FastAPI issues `HS256` JWTs (`access_token`) returned in JSON and mirrored into an `HttpOnly` cookie (`ff_session`) by both FastAPI and Next.js `/api/auth/*` handlers.
- **Roles (`UserRole`):** `admin`, `field_operator`, `analyst`.
- **Rate Limiting:** `/api/auth/register` and `/api/auth/login` enforce an in-memory per-IP limit of `30 requests / 60 seconds` outside `ENVIRONMENT=test` (`429 Too Many Requests`).
- **Demo Routing:** Tokens issued by `/api/demo/start` and `/api/demo/role` embed `"is_demo": true` and `"demo_sid"`, transparently routing all SQLAlchemy database reads/writes to `demo_sessions/<demo_sid>.db`.

---

## 1. Health & Auth Endpoints

| Method | Endpoint | Auth | Purpose & Key Errors |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns service health `{status, version, environment}`. |
| `POST` | `/api/auth/register` | Public | Registers user (`admin`, `field_operator`, `analyst`); password must be `>=8` chars with 1 letter + 1 digit (`400` invalid input/duplicate email). |
| `POST` | `/api/auth/login` | Public | Authenticates email/password against `bcrypt` hash (`401` bad credentials, `403` inactive user). |
| `GET` | `/api/auth/me` | Authenticated | Returns `UserResponse` including `is_demo` and `demo_session_id`. |
| `POST` | `/api/auth/logout` | Public | Clears `ff_session` cookie. |
| `POST` | `/api/auth/forgot-password` | Public | Validates email (`400`); returns `configured: false` honest status (SMTP reset unconfigured in standalone prototype). |
| `GET` | `/api/auth/users` | Authenticated | Lists active users (`UserSummary`: `id`, `full_name`, `role`) for request assignment dropdowns. |

---

## 2. Isolated Demonstration Environment (`/api/demo`)

| Method | Endpoint | Auth | Purpose & Behavior |
| --- | --- | --- | --- |
| `POST` | `/api/demo/start` | Public | Provisions new UUID `demo_sid`, creates/seeds isolated SQLite DB with Mumbai First Flush Scenario, returns `TokenResponse` for `role` (`admin` \| `field_operator` \| `analyst`). |
| `GET` | `/api/demo/state` | Demo Session | Returns `DemoStateResponse` (`scenario_key`, `safety_lockout_active`, `supervisor_cleared`, weather metrics, active requests, recent audit entries). |
| `POST` | `/api/demo/role` | Demo Session | Issues fresh demo token scoped to target role within the same isolated `demo_sid` DB (`400` invalid role). |
| `POST` | `/api/demo/scenario` | Demo Session | Switches active scenario across `normal`, `forecast`, `unexpected`, `recovery`; returns `409 Conflict` when attempting to exit active `unexpected` lockout without supervisor clearance; updates forecast timeline and recomputes station risks. |
| `POST` | `/api/demo/unexpected-rainfall/trigger` | Demo Session | Idempotently activates `unexpected` (`34 mm/hr`) lockout, places active `preventive_cleaning` requests into `safety_hold`, generates non-duplicated `post_rainfall_inspection` requests linked via `source_event_id`, and returns event + safety banner. |
| `POST` | `/api/demo/unexpected-rainfall/clear` | Demo Admin / Analyst | Requires active lockout and `verified_runoff_subsided: true` (`400` otherwise); transitions via `apply_demo_scenario("recovery")`, restores `safety_hold` requests to `approved`, and records clearance audit entry (`403` for `field_operator`). |
| `POST` | `/api/demo/reset` | Demo Session | Disposes demo engine, deletes per-session DB + demo uploads, re-seeds initial deterministic Mumbai `forecast` baseline (`200`), and records explicit `demo_sandbox_reset` audit entry. |

### Example Request & Response (`POST /api/demo/start`)

```json
// Request
{
  "role": "analyst",
  "presentation_mode": true
}

// Response (200 OK — abbreviated synthetic IDs)
{
  "access_token": "<hs256-jwt-with-is_demo-true>",
  "token_type": "bearer",
  "user": {
    "id": "demo-analyst-001",
    "email": "demo.analyst@pravaha.demo",
    "full_name": "Meera Nair (Demo Analyst)",
    "role": "analyst",
    "is_active": true,
    "is_demo": true,
    "demo_session_id": "a1b2c3d4e5f6..."
  }
}
```

---

## 3. Catchment Locations (`/api/locations`)

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/locations` | Authenticated | Lists stations ordered by `location_id`; supports query `?monitored_only=true`. |
| `GET` | `/api/locations/{location_id}` | Authenticated | Fetches single node by primary UUID (`404` if missing). |

---

## 4. Daily Monitoring & Field Observations (`/api/observations`)

| Method | Endpoint | Auth | Purpose & Validation |
| --- | --- | --- | --- |
| `GET` | `/api/observations` | Authenticated | Lists observations ordered descending by `observation_date` (filters: `location_id`, `status`, `rain_event_id`, `limit=50`). |
| `POST` | `/api/observations` | Authenticated | Creates `draft` or `submitted` inspection (`400` if weight `<0` or `>5000 kg`; `weight_is_measured` forced `false` if weight is null). |
| `GET` | `/api/observations/{id}` | Authenticated | Retrieves single observation (`404` if missing). |
| `PUT` | `/api/observations/{id}` | Authenticated | Updates observation fields and logs `observation_updated` audit event. |
| `POST` | `/api/observations/{id}/upload/{photo_type}` | Authenticated | Uploads `before` or `after` JPEG/PNG/WEBP (`<=10 MB`, magic-byte verified) to `UPLOAD_DIR/[demo/<sid>/]observations/<id>/`. |
| `PUT` | `/api/observations/{id}/ai-review` | Authenticated | Records human operator corrections/approval over AI screening output; sets `ai_review_status="operator_verified"`. |

---

## 5. Risk Scoring Engine (`/api/risk`)

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/risk/calculate` | Authenticated | Evaluates illustrative weighted risk for `location_id` combining scenario inputs (`rainfall_intensity_mm_hr`, `antecedent_dry_days`, optional overrides) and latest `submitted` observation; persists `RiskAssessment`. |
| `GET` | `/api/risk/assessments` | Authenticated | Returns assessment history (filters: `location_id`, `limit=25`). |
| `GET` | `/api/risk/assessments/latest` | Authenticated | Returns latest persisted `RiskAssessment` for each monitored station. |

### Example Request (`POST /api/risk/calculate`)

```json
{
  "location_id": "loc-004",
  "rainfall_intensity_mm_hr": 26.0,
  "antecedent_dry_days": 12.0,
  "scenario_type": "simulated"
}
```

---

## 6. RainClock Intervention Engine (`/api/rainclock`)

| Method | Endpoint | Auth | Purpose & Safeguards |
| --- | --- | --- | --- |
| `POST` | `/api/rainclock/plan` | Authenticated | Schedules accessible monitored drains into team queues before `rainfall_start_time` honoring `SAFETY_BUFFER_MIN = 15`. Scales depot travel proportionally if `travel_time_min != 20`. Returns assignments, deferred reasons, 3-strategy comparison, and 10-minute signed `plan_token`. |
| `POST` | `/api/rainclock/dispatch` | Admin / Analyst | Verifies `human_approved == true` (`400`), HMAC-domain `plan_token` integrity (`400`/`403`), non-active demo safety lockout (`409`), no live non-simulated rain event (`409`), single-use `jti` audit lock (`409`), and non-overlapping crew intervals (`409`) before creating `approved` requests (`403` for `field_operator`). |

---

## 7. Forecast & Unexpected Rainfall Mode (`/api/forecast`)

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/forecast` | Authenticated | Returns hourly `ForecastData` series (default `limit=48`). |
| `POST` | `/api/forecast/sync-open-meteo` | Authenticated | Pulls live hourly precipitation & meteorological series from Open-Meteo (`latitude=19.0760`, `longitude=72.8777`); falls back without fabricating live records if unreachable (`synced: false`). |
| `GET` | `/api/forecast/rain-events` | Authenticated | Lists recorded forecast/observed/unexpected rain events (`limit=20`). |
| `POST` | `/api/forecast/rain-events` | Authenticated | Logs a `RainEvent` (`201`). |
| `POST` | `/api/forecast/unexpected-rainfall` | Authenticated | Triggers Unexpected Rainfall Response: reassesses vulnerable stations under active rain, idempotently creates open `post_rainfall_inspection` requests (skipping duplicates per station), and returns `ACTIVE_DRAIN_ENTRY_SUSPENDED` protocol summary. |

---

## 8. Requests & Intervention Workflow (`/api/requests`)

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/requests` | Authenticated | Lists requests filtered by `status`, `request_type`, `location_id`. |
| `POST` | `/api/requests` | Authenticated | Creates `draft` request (`inspection`, `preventive_cleaning`, `post_rainfall_inspection`, `evidence_verification`, `material_handoff`). |
| `GET` | `/api/requests/{id}` | Authenticated | Fetches single request (`404`). |
| `PUT` | `/api/requests/{id}` | Authenticated (Role-gated states) | Applies validated transitions; setting `status` to `approved`, `rejected`, or `verified`, or exiting `safety_hold`, requires `admin` or `analyst` (`403` for `field_operator`); advancing `preventive_cleaning` or leaving `safety_hold` under active safety lockout returns `409 Conflict`. Appends immutable `activity_history` and `AuditLog`. |

**Validated Transitions (`VALID_TRANSITIONS`):**
`draft` -> `submitted | cancelled`; `submitted` -> `under_review | rejected | cancelled`; `under_review` -> `approved | rejected`; `approved` -> `assigned | cancelled`; `assigned` -> `in_progress | cancelled`; `in_progress` -> `evidence_pending | closed`; `evidence_pending` -> `verified | in_progress`; `safety_hold` -> `approved | assigned | cancelled`; `verified` -> `closed`.

---

## 9. Evidence-Verified Recovery (`/api/recovery`)

| Method | Endpoint | Auth | Purpose & Integrity Gates |
| --- | --- | --- | --- |
| `GET` | `/api/recovery` | Authenticated | Lists recovery records (filters: `location_id`, `verification_status`). |
| `POST` | `/api/recovery` | Authenticated | Logs pending recovery batch with QR payload metadata (`weight_is_verified=false`, `partner_accepted=false`). |
| `POST` | `/api/recovery/{id}/upload-evidence` | Authenticated | Attaches validated photographic proof (`JPEG/PNG/WEBP <= 10 MB`). |
| `PUT` | `/api/recovery/{id}/verify` | Admin / Analyst | Marks record `verified` and `weight_is_verified=true` ONLY if `photo_evidence_urls` is non-empty and `measured_weight_kg > 0` (`400` otherwise; `403` for `field_operator`). |
| `PUT` | `/api/recovery/{id}/partner-accept` | Admin / Analyst | Records downstream facility handoff ONLY after `verification_status == "verified"` with non-empty `receipt_reference` and evidence (`400` otherwise). |
| `GET` | `/api/recovery/{id}` | Authenticated | Fetches single recovery batch (`404`). |

---

## 10. AI Vision Screening (`/api/vision`) & Analytics (`/api/analytics`)

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/vision/status` | Authenticated | Checks whether `GEMINI_API_KEY` (`gemini-2.5-flash`) or `OPENAI_API_KEY` (`gpt-4o-mini`) is configured; otherwise reports `available: false` cleanly. |
| `POST` | `/api/vision/analyze/{observation_id}?photo_type=before\|after` | Authenticated | Sends stored observation photo to configured vision provider requesting conservative counts/categories (explicitly forbids polymer-type claims or weight estimation). Returns `status: "unavailable"` when unconfigured without fabricating results. |
| `GET` | `/api/analytics/summary` | Authenticated | Aggregates observations, cleanup counts, `total_weight_kg`, `verified_weight_kg`, `partner_accepted_kg`, request status counts, hourly rainfall points, RainClock snapshot (`comparison`, `usable_window_minutes`, `safety_lockout_active`), recovery traceability, audit trail, and `provenance_note`. |

---

## 11. Next.js Server Proxy Routes (`first-flush/frontend/src/app/api`)

Browser components never call the FastAPI origin directly with stored tokens; instead they call same-origin Next.js routes:
- `POST /api/auth/demo`, `POST /api/auth/demo/role`
- `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`, `POST /api/auth/logout`, `POST /api/auth/forgot-password`
- `GET|POST|PUT|PATCH|DELETE /api/backend/[...path]` -> forwards to `${BACKEND_URL}/api/<path>` with Bearer token extracted from `ff_session` cookie
- `GET /api/uploads/[...path]` -> streams authenticated image files from `${BACKEND_URL}/uploads/<path>`
