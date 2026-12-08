# Security & Responsible Engineering — PRAVAHA

PRAVAHA enforces server-side authorization, isolated demonstration databases, human-in-the-loop operational dispatch gates, and evidence-backed recovery verification. Below is an exact record of safeguards implemented in the codebase versus recommended hardening for municipal production deployment.

---

## 1. Implemented Security & Access Controls

### Authentication & Session Storage
- **Password Hashing ([auth.py](../first-flush/backend/app/auth.py)):** Passwords are salted and hashed with `bcrypt` (`bcrypt.hashpw` / `bcrypt.checkpw`, UTF-8 safely bounded to `72` bytes). Plaintext passwords are never stored or returned. Registration requires minimum 8 characters with at least one letter and one digit.
- **No Exposed Real Credentials:** Interactive demo entry uses isolated `/api/demo/start` sessions (`secrets.token_urlsafe(24)` ephemeral hash in `demo_seed.py`) with zero hardcoded admin passwords in client components or login prompts. Legacy `@firstflush.demo` email logins are blocked in production via [login/route.ts](../first-flush/frontend/src/app/api/auth/login/route.ts) unless `ENABLE_SANDBOX_DEMO_ACCOUNTS="true"`.
- **HttpOnly BFF Cookies ([server-backend.ts](../first-flush/frontend/src/lib/server-backend.ts)):** FastAPI `HS256` JWTs are stored inside `ff_session` cookies (`HttpOnly`, `SameSite=Lax`, `Secure` over HTTPS, `24h` expiry) managed strictly by Next.js server routes—never exposed to `localStorage` or client JavaScript.
- **SSR Route Guard ([proxy.ts](../first-flush/frontend/src/proxy.ts)):** Validates `ff_session` signatures via `jose` (`HS256`, `BACKEND_JWT_SECRET`) before serving protected routes, deleting invalid tokens cleanly.

### Server-Side Role-Based Access Control (RBAC)
All privileged operations enforce `require_role("admin", "analyst")` on the FastAPI backend—never trusting UI visibility alone:
- `POST /api/rainclock/dispatch` -> `Admin` / `Analyst` only (`403` for `field_operator`).
- `PUT /api/requests/{id}` setting `approved`, `rejected`, `verified`, or modifying/exiting `safety_hold` -> `Admin` / `Analyst` only (`403` for `field_operator`); transitioning `preventive_cleaning` to `approved`/`assigned`/`in_progress` or exiting `safety_hold` during active lockout returns `409 Conflict`.
- `PUT /api/recovery/{id}/verify` & `PUT /api/recovery/{id}/partner-accept` -> `Admin` / `Analyst` only.
- `POST /api/demo/unexpected-rainfall/clear` -> Demo `Admin` / `Analyst` only.

### RainClock Anti-Tampering & Safety Lockouts ([routers/rainclock.py](../first-flush/backend/app/routers/rainclock.py))
- **Domain-Separated Dispatch Tokens:** `plan_token` is signed using an HMAC-derived subkey (`hmac(SECRET_KEY, "pravaha/rainclock/plan/v1")`) so planning tokens cannot impersonate user session JWTs (`10 min` expiry, bound to `sub` user ID, `task_hash`, and `jti` nonce).
- **Replay & Double-Booking Prevention:** `dispatch_approved_plan` acquires `_dispatch_lock` (`asyncio.Lock`), verifies untouched `task_hash`, rejects duplicate `jti` via deterministic `uuid5` `AuditLog` ID + SQL `IntegrityError`, blocks observed/unexpected rainfall dispatch (`409 Conflict`), and checks existing non-closed `Request` crew intervals to prevent overlapping crew reservations.

### Upload Validation & Path Traversal Protection ([uploads.py](../first-flush/backend/app/uploads.py), [vision.py](../first-flush/backend/app/routers/vision.py))
- Validates `Content-Type` against `image/jpeg`, `image/png`, `image/webp`.
- Enforces file size `<= 10 MB` and non-empty body.
- Verifies binary file headers (magic signatures: `\xff\xd8\xff`, `\x89PNG\r\n\x1a\n`, `RIFF...WEBP`).
- Generates UUID filenames and verifies `os.path.abspath(...)` containment within `settings.UPLOAD_DIR` before reading in Vision analysis or deleting demo upload directories.

### Per-Session Demo Database Isolation ([database.py](../first-flush/backend/app/database.py))
- Validates demo session IDs strictly with `^[a-f0-9]{16,64}$`.
- Resolves isolated SQLite paths strictly inside `demo_sessions/` (`os.path.abspath` containment guard) so demonstration actions (triggers, clearances, uploads, resets) can never read or modify production `firstflush.db` records.
- Idle cached SQLAlchemy demo engines are evicted after `30 minutes` (`_DEMO_ENGINE_CACHE_TTL_SEC`) or when cache exceeds `24` LRU entries, and closed cleanly on shutdown; demo JWTs, SQLite session files (`demo_sessions/`), and per-session `uploads/demo/<sid>/` directories are bounded by a `6 hour` (`DEMO_SESSION_TTL_SEC`) lifetime and `64`-session disk cap swept on startup and cache pruning.

### Rate Limiting & Audit Trails
- In-memory sliding window (`30 req / 60s` per IP) protects `/api/auth/login` and `/api/auth/register`.
- Append-style `AuditLog` records login/registration, observation creation/updates/uploads/AI reviews, request creation/status updates, RainClock dispatches, unexpected rainfall events/clearances, recovery creation/uploads/verification/partner acceptance, and demo lifecycle switches.

---

## 2. Operational & Environmental Safety Safeguards
- **Human-in-the-Loop Dispatch:** Automated plans never dispatch crews autonomously (`human_approved: true` required).
- **Active-Rain Lockout:** Neither scenario switching (`409 Conflict`) nor direct request updates reopen active-drain entry after unexpected rain (`preventive_cleaning` requests transition to `safety_hold`); Supervisor clearance requires explicit `verified_runoff_subsided: true` confirmation and an audit trail note (`POST /api/demo/reset` is explicitly audited as `demo_sandbox_reset` rather than operational safety clearance).
- **Evidence-Gated Recovery Accounting:** Measured weights remain `unverified` (`0.0 kg` verified recovery) until photographic evidence and positive weight verification pass; partner handoff further requires verified status plus non-empty `receipt_reference`.

---

## 3. Prototype Boundaries & Production Recommendations

PRAVAHA is an competition/evaluation prototype and does **not** claim SOC 2, ISO 27001, penetration testing certification, hardware HSM/KMS integration, or encrypted-at-rest storage compliance. Before municipal production deployment, the following upgrades are recommended:

| Current Prototype Implementation | Recommended Production Hardening |
| --- | --- |
| SQLite (`firstflush.db`) with single-process `_dispatch_lock` | Migrate to PostgreSQL with row-level locking, connection pooling, and automated backups |
| Local `UPLOAD_DIR` filesystem storage | Store evidence images in private object storage (S3/GCS) with signed URLs and AV/malware scanning |
| Process-local `_rate_buckets` dictionary | Move auth throttling to Redis or API Gateway WAF rate limits |
| Environment `.env` `SECRET_KEY` management | Use cloud KMS / secret manager rotation and asymmetric JWT keys |
| No external SMTP delivery (`configured: false`) | Integrate verified transactional email provider and optional municipal SSO/OIDC |
| Internal `AuditLog` SQL table | Mirror immutable security events to external append-only SIEM / log sink |
