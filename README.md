<div align="center">

<img src="docs/assets/branding/pravaha-banner.svg" alt="PRAVAHA — Intelligence in Every Drop. Predict the Storm. Protect the Coast." width="100%" />

<br />
<br />

**PRAVAHA** (`प्रवाह`) · **Predicting the First Flush**  
*Coastal Environmental Intelligence & Intervention Management Platform*

<p>
  <img src="https://img.shields.io/badge/Next.js-16.4.6-182D29?style=flat-square&logo=nextdotjs&logoColor=FAF9F6" alt="Next.js 16.4.6" />
  <img src="https://img.shields.io/badge/React-19.3.0-19463F?style=flat-square&logo=react&logoColor=FAF9F6" alt="React 19.3.0" />
  <img src="https://img.shields.io/badge/FastAPI-0.165.0-19463F?style=flat-square&logo=fastapi&logoColor=FAF9F6" alt="FastAPI 0.165.0" />
  <img src="https://img.shields.io/badge/Three.js-0.187.0-826B48?style=flat-square&logo=threedotjs&logoColor=FAF9F6" alt="Three.js 0.187.0" />
  <img src="https://img.shields.io/badge/SQLite-SQLAlchemy_Async-465C57?style=flat-square&logo=sqlite&logoColor=FAF9F6" alt="SQLite SQLAlchemy Async" />
  <img src="https://img.shields.io/badge/Playwright_%2B_Pytest-Verified-19463F?style=flat-square" alt="Playwright and Pytest" />
</p>

<p>
  <a href="#executive-overview">Overview</a> ·
  <a href="#three-integrated-solutions">Solutions</a> ·
  <a href="#system-architecture">Architecture</a> ·
  <a href="#risk-scoring-methodology">Risk Scoring</a> ·
  <a href="#rainclock-decision-engine">RainClock</a> ·
  <a href="#catchment-digital-twin">Digital Twin</a> ·
  <a href="#local-development-setup">Setup</a> ·
  <a href="docs/API.md">API Reference</a> ·
  <a href="docs/DEMO_GUIDE.md">Demo Guide</a>
</p>

<br />

<img src="docs/assets/screenshots/01-landing.png" alt="PRAVAHA landing interface showing interactive optical-glass water sculpture and coastal decision pillars" width="96%" />

</div>

---

## Executive Overview

**PRAVAHA** (*"Predict the Storm. Protect the Coast."*, scientific project **Predicting the First Flush**) is a coastal plastic interception and environmental decision-intelligence platform engineered for pre-monsoon and storm-drain operations (**IIT Bombay Techfest InnovateX**).

Urban stormwater networks accumulate packaging films, PET bottles, and surface plastic debris throughout dry weather intervals. When rainfall begins, early surface runoff—the **first flush**—mobilizes concentrated loads through open channels (*nalas*) and culverts directly toward coastal outfalls before tide dilution or reactive beach cleanup can occur.

Rather than functioning as a passive telemetry dashboard, PRAVAHA links field inspections, meteorological forecasts, transparent risk scoring, constrained crew feasibility planning (`RainClock`), storm safety lockouts, and evidence-verified plastic recovery into one auditable workflow:

- **Preventive Before Storm Onset:** Converts dry-period accumulation logs and hourly rainfall windows into feasible, time-bounded team dispatch schedules.
- **Safety-First Under Active Rain:** Suspends hazardous active-drain entry during unforecast storm pulses and mandates human supervisor verification before reopening operations.
- **Zero-Greenwashing Recovery Accounting:** Strictly separates *predicted risk*, *completed drainage work*, *physical scale-measured kilograms*, and *photo- and receipt-verified recovery*.

---

## Problem Statement

Urban coastal municipalities face eight compounding operational failures when managing stormwater plastic transport:

1. **Dry-Period Accumulation:** Litter builds rapidly inside market-adjacent open channels and curb inlets during multi-day dry spells.
2. **First-Flush Surge Transport:** Initial runoff pulses flush accumulated surface debris downstream toward estuaries and coastal outfalls within hours of rainfall onset.
3. **Ineffectiveness of Reactive Cleanup:** Collecting fragmented waste after coastal discharge is labor-intensive and misses upstream point sources.
4. **Forecast Lead Uncertainty:** Sudden tropical or convective rain cells limit reliable pre-storm response time.
5. **Constrained Intervention Windows:** Even when high-risk stations are identified, limited crews cannot travel, inspect, and clear every drain before rainfall begins.
6. **Field Crew Safety Hazards:** Sending workers inside enclosed culverts or fast-rising open drains during active runoff creates drowning and collapse risk.
7. **Incomplete Monitoring Telemetry:** Missing inspection records frequently get masked by silent zero defaults, distorting downstream priorities.
8. **Lack of Recovery Accountability:** Unverified self-reported weights blur actual mass diverted with estimated risk reduction.

PRAVAHA addresses why **monitoring alone is insufficient**: identifying dirty drains without validating travel time, cleaning duration, safety buffers, active-rain lockouts, and physical weigh-in evidence leaves cities either under-prepared or operationally unsafe.

---

## Three Integrated Solutions

### Solution 01 — Daily Monitoring

| Aspect | Verified Implementation ([observations.py](first-flush/backend/app/routers/observations.py), [daily-monitoring/page.tsx](first-flush/frontend/src/app/%28authenticated%29/daily-monitoring/page.tsx)) |
| --- | --- |
| **Problem Addressed** | Unstructured field logs and unverified visual estimates fail to feed reliable risk prioritization. |
| **Input Data** | Station selection (`MUM-DR-001`–`MUM-DR-005`), drainage condition, blockage `%`, water level, surrounding cleanliness, plastic accumulation tier, litter categories, before/after photos (`JPEG`/`PNG`/`WEBP <= 10 MB`), physical scale weight (`0–5000 kg`), `weight_is_measured` flag. |
| **Processing Logic** | Validates inputs cleanly (`weight_is_measured` forced `false` if weight is null), isolates demo uploads under `UPLOAD_DIR/demo/<sid>/`, verifies file magic bytes (`uploads.py`), and optionally invokes visual screening (`/api/vision/analyze/{id}`) if `GEMINI_API_KEY` or `OPENAI_API_KEY` is configured. |
| **Operational Workflow** | Crew records inspection (`draft` -> `submitted`), attaches before/after evidence, reviews optional AI annotations (`PUT .../ai-review`), and logs physical scale weight. |
| **Expected Output** | Persistent observation ledger with interactive before/after photo scrubbers and honest AI unavailability notices when keys are omitted. |
| **Safety & Integrity Constraints** | Never fabricates AI detections or kilogram estimates from photos; missing observations remain absent rather than zeroed. |
| **Environmental Relevance** | Establishes ground-truth baseline litter load and hydraulic blockage ahead of storm mobilization. |

### Solution 02 — Forecast-Based Prevention

| Aspect | Verified Implementation ([risk_engine.py](first-flush/backend/app/risk_engine.py), [rainclock.py](first-flush/backend/app/rainclock.py), [forecast.py](first-flush/backend/app/routers/forecast.py)) |
| --- | --- |
| **Problem Addressed** | Prioritizing drain maintenance without rainfall lead-time or team-capacity constraints leads to missed windows or unfinished cleanings. |
| **Input Data** | Observed/forecast hourly rainfall (Open-Meteo sync or scenario baseline), antecedent dry days, station land-use and channel geometry, latest submitted field inspection, crew count (`1–8`), depot travel time, inspection/cleaning durations. |
| **Processing Logic** | Computes 5-factor weighted risk (`30/20/20/15/15`) per monitored station with proportional weight re-normalization for missing inputs; runs RainClock greedy earliest-finish scheduler respecting the mandatory `15 min` safety buffer. |
| **Operational Workflow** | Analysts inspect hourly precipitation curves, examine station risk factor breakdowns and Catchment Digital Twin state, compute a RainClock schedule (`POST /api/rainclock/plan`), and dispatch signed tasks with explicit approval (`POST /api/rainclock/dispatch`). |
| **Expected Output** | Ranked station risk table, timed crew dispatch blocks (`Team-A`, `Team-B`, ...), deferred site alternatives (e.g. `25 min` rapid inspection), and 3-strategy comparison (`Routine`, `Risk-Only`, `RainClock`). |
| **Safety & Integrity Constraints** | Admin/Analyst RBAC gate, explicit `human_approved: true`, single-use HMAC-signed dispatch tokens (`10 min` TTL), and crew double-booking rejection (`409 Conflict`). |
| **Environmental Relevance** | Focuses constrained labor onto the highest-risk accessible drains completable safely before first-flush mobilization. |

### Solution 03 — Unexpected Rainfall Response

| Aspect | Verified Implementation ([forecast.py](first-flush/backend/app/routers/forecast.py#L140-L291), [demo.py](first-flush/backend/app/routers/demo.py#L240-L378), [unexpected-rainfall/page.tsx](first-flush/frontend/src/app/%28authenticated%29/unexpected-rainfall/page.tsx)) |
| --- | --- |
| **Problem Addressed** | Unforecast storms catch active field crews inside storm channels while leaving vulnerable upstream drains uninspected post-storm. |
| **Input Data** | Observed unexpected rainfall pulse intensity (e.g. `34.0 mm/hr`), total rainfall (`mm`), forecast deviation (`mm`), event title/notes, affected monitored stations. |
| **Processing Logic** | Logs a distinct `unexpected` `RainEvent` (`was_forecast: false`), reassesses risk across monitored stations under active rain, engages `safety_lockout_active = true`, blocks RainClock pre-rain dispatches (`409 Conflict`), flags active workflow requests, and queues `post_rainfall_inspection` requests for stations with risk `>= 51` or historical plastic `>= 0.70`. |
| **Operational Workflow** | Operator or Analyst records unexpected rain -> emergency lockout engages across Command Center, Digital Twin, and RainClock -> crews execute remote/post-rain safety steps -> Admin/Analyst verifies runoff subsidence via Supervisor Clearance (`verified_runoff_subsided: true`) to transition to `recovery` (`0.4 mm/hr` receding observation, `6.0 h` post-rain lead window). |
| **Expected Output** | Active safety lockout banner, reassessed vulnerability list, auto-generated post-rainfall inspection queue, and immutable clearance audit entry. |
| **Safety & Integrity Constraints** | Active-drain entry is strictly suspended; countdown timers expiring never re-authorize entry without explicit supervisor verification (`400` if unconfirmed; `403` for field operator role). |
| **Environmental Relevance** | Protects human safety while organizing rapid post-rain recovery of residual debris and damage assessment. |

---

## Product Capabilities

All 13 modules listed below are implemented across [first-flush/frontend/src/app](first-flush/frontend/src/app) and [first-flush/backend/app/routers](first-flush/backend/app/routers):

| Module | Route | Status | Core Implemented Capabilities |
| --- | --- | --- | --- |
| **Command Center** | `/dashboard` | Implemented | Operational KPIs, station inspector, embedded 3D catchment overview, active protocol status, scenario summary. |
| **Catchment Digital Twin** | `/digital-twin` | Implemented | Three.js/R3F 3D coastal district (Environment, Infrastructure subsurface conduits, Risk layers), Leaflet geographic map, SVG network topology, interactive rainfall/dry-day controls, 6-stage guided story. |
| **Daily Monitoring** | `/daily-monitoring` | Implemented | Inspection CRUD, magic-byte photo uploads, before/after photo slider, physical scale weights, manual fallback when vision API is unset. |
| **Forecast & Risk Intelligence** | `/forecast-intelligence` | Implemented | Open-Meteo API sync (`past_days=1`, `forecast_days=2`) with demo fallback, hourly observed vs. forecast bars, weighted 5-factor breakdown and missing-data warnings. |
| **RainClock Planner** | `/rainclock` | Implemented | Lead-window & crew controls, depot-scaled travel timeline, deferred site checks, 3-strategy comparison, HMAC-signed human-approved dispatch. |
| **Unexpected Rainfall Response** | `/unexpected-rainfall` | Implemented | Unforecast rainfall trigger (`34 mm/hr`), RainClock lockout enforcement, automatic post-rain inspection generation, supervisor clearance workflow. |
| **Requests Workflow** | `/requests` | Implemented | Table/board views, server-enforced finite state machine (`draft` -> `closed`/`rejected`/`cancelled`), role-gated approvals, activity log. |
| **Evidence-Verified Recovery** | `/recovery` | Implemented | Sample recovery batches, mandatory photo + positive-weight verification gate (`admin`/`analyst`), partner handoff receipt gate, scannable QR batch tags. |
| **Analytics & Provenance** | `/analytics` | Implemented | Nine diagnostic visualizations/ledgers summarizing observations, verified vs. unverified weights, hourly rain, risk distribution, request funnel, RainClock feasibility, before/after comparison, and audit trail. |
| **Platform Settings** | `/settings` | Implemented | System health diagnostics (`/api/health`), AI Vision provider status, reduce-motion / comfortable-reading / 3D rendering quality preferences (`localStorage`). |
| **Role-Based Authentication** | `/sign-in`, `/sign-up`, `/profile` | Implemented | `bcrypt` credentials, `HS256` JWT inside `HttpOnly` `ff_session` cookie (`jose` SSR guard), server-enforced `admin`, `field_operator`, and `analyst` RBAC. |
| **Guided Presentation Mode** | `/dashboard?presentation=1` | Implemented | Persistent collapsible/fullscreen 8-stage judge walkthrough rail mapped to routes and suggested live actions. |
| **Interactive Demo Workspace** | `/sign-in` + top workspace bar | Implemented | Zero-password isolated sandbox provisioning (`demo_sessions/<sid>.db`), instant role switching, 4 scenario presets, accessible `<dialog>` Reset confirmation. |

---

## System Architecture

> Full architecture tables, BFF request flow, 3D software-WebGL adaptation notes, and entity details are documented in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

```mermaid
flowchart LR
    Browser["Browser UI (Next.js 16 + React 19 + Three.js + Leaflet + Recharts)"]
    ProxyGuard["SSR Route Guard (src/proxy.ts · jose JWT)"]
    BffApi["Same-Origin Next.js BFF (/api/auth/* · /api/backend/* · /api/uploads/*)"]
    FastAPI["FastAPI Backend (uvicorn · Auth RBAC · Risk · RainClock · Safety · Recovery · Demo)"]
    ProdDB[("SQLite Primary DB (firstflush.db)")]
    DemoDB[("Isolated Demo DBs (demo_sessions/<sid>.db)")]
    External["Open-Meteo Weather API & Optional Gemini/OpenAI Vision"]

    Browser --> ProxyGuard --> Browser
    Browser --> BffApi -->|"HttpOnly ff_session -> Bearer JWT (retries on 502/503/504)"| FastAPI
    FastAPI --> ProdDB
    FastAPI -->|"is_demo + validated demo_sid"| DemoDB
    FastAPI -->|"Optional External Feeds"| External
```

---

## End-to-End Workflow

PRAVAHA executes a closed six-stage operational loop where **Learn** represents structured human evidence review, audit traceability, and weight-reconciliation rather than autonomous machine-learning self-retraining:

```mermaid
flowchart TD
    Observe["1. Observe: Field Inspections & Scale Weigh-Ins (/api/observations)"]
    Analyze["2. Analyze: Weather Sync & 30/20/20/15/15 Risk Engine (/api/forecast, /api/risk)"]
    Prioritize["3. Prioritize: RainClock Crew & Safety-Buffer Feasibility (/api/rainclock/plan)"]
    Act["4. Act: Human-Approved Dispatch & Request Execution (/api/rainclock/dispatch, /api/requests)"]
    Verify["5. Verify: Evidence-Gated Weight & Partner Receipts (/api/recovery)"]
    Learn["6. Learn: Provenance Analytics & Human Audit Review (/api/analytics/summary)"]

    Observe --> Analyze --> Prioritize --> Act --> Verify --> Learn --> Observe

    MissData["Missing Field Factors -> Exclude Missing Input & Emit Warning (No Silent Zero)"]
    NoAI["No AI Vision Key -> Preserve Manual Categorization (No Fake Inference)"]
    UnexpectedRain["Unexpected Rain -> Suspend Active-Drain Work & Queue Post-Rain Inspections"]
    InfeasibleWin["Window <= 15m or Exceeded -> Defer Site & Propose Rapid 25m Assessment"]
    EvidenceFail["Missing Photo / Zero Weight -> Block Verify Verification (HTTP 400)"]
    PendingPartner["Verified Batch Without Receipt -> Hold Partner Accepted = False"]

    Observe -.-> NoAI
    Analyze -.-> MissData
    Prioritize -.-> InfeasibleWin
    Prioritize -.-> UnexpectedRain
    Act -.-> UnexpectedRain
    Verify -.-> EvidenceFail
    Verify -.-> PendingPartner
```

---

## AI & Intelligence Architecture

PRAVAHA draws a hard architectural boundary between **generative AI assistance**, **deterministic heuristics**, and **human verification**:

- **AI Visual Screening (Optional Only):** `POST /api/vision/analyze/{observation_id}` calls Gemini (`gemini-2.5-flash` when `GEMINI_API_KEY` is configured) or OpenAI (`gpt-4o-mini` fallback when `OPENAI_API_KEY` is configured). Prompts explicitly forbid claiming plastic polymer chemistry from RGB imagery or estimating weights in kilograms.
- **No Fabricated Detections:** Without configured keys, `GET /api/vision/status` returns `available: false` and observation screening records `ai_review_status = "unavailable"`, preserving manual categorization (`observations.py`, `vision.py`).
- **Deterministic Computation:** Risk calculations (`risk_engine.py`), RainClock scheduling (`rainclock.py`), safety lockouts, and analytics rollups contain **zero machine learning models**.
- **Human-in-the-Loop Governance:** AI screening requires operator confirmation (`PUT /api/observations/{id}/ai-review`), RainClock dispatches require explicit approval (`human_approved: true`), safety lockouts require supervisor clearance confirmation, and recovery totals require photo-backed Analyst verification.

---

## Risk Scoring Methodology

> Complete lookup dictionaries and formula proofs are detailed in [docs/METHODOLOGY.md](docs/METHODOLOGY.md).

Implemented in [risk_engine.py](first-flush/backend/app/risk_engine.py) (`scoring_version = "v1.0-illustrative"`):

| Risk Factor | Weight | Normalization / Source |
| --- | ---: | --- |
| Rainfall intensity | 30% | $\min(\max(R / 50.0,\; 0),\; 1)$ mm/hr |
| Antecedent dry period | 20% | $\min(\max(D / 30.0,\; 0),\; 1)$ days |
| Historical plastic accumulation | 20% | Latest `submitted` observation tier (`none: 0.0` to `very_heavy: 0.95`) |
| Drainage condition | 15% | `0.7 * inspection_condition + 0.3 * drainage_type_baseline` |
| Land use exposure | 15% | Site metadata (`market: 0.90`, `commercial: 0.85`, `mixed: 0.70`, ..., `park: 0.20`) |

### Formula & Thresholds

For available factors $A$:

$$
\text{Risk Score} = 100 \sum_{i \in A} \left(\frac{w_i}{\sum_{j \in A} w_j}\right) f_i
$$

**Missing Factors:** Excluded from $A$ and logged in `missing_data_warnings`—never defaulted to zero. **Thresholds:** `0–25` `low` · `26–50` `moderate` · `51–75` `high` · `76–100` `critical`. **Disclosure:** Illustrative prioritization heuristics only (`is_calibrated_probability: false`), not calibrated flood or ocean plastic discharge probabilities.

### Worked Example (`MUM-DR-004` Worli Market Nala — Demo Forecast Baseline: `26.0 mm/hr`, `12` dry days)

$$
100 \times \big[ 0.30(0.52) + 0.20(0.40) + 0.20(0.95) + 0.15(0.785) + 0.15(0.90) \big] = 15.6 + 8.0 + 19.0 + 11.775 + 13.5 = \mathbf{67.9\;(High)}
$$

Conversely, **`MUM-DR-003` Dharavi Link Collector** holds only a `draft` observation (`obs-demo-008`), so `historical_plastic` and `drainage_condition` are omitted (`65.0%` completeness), yielding `52.5` (`High`) alongside explicit missing-data warnings.

---

## RainClock Decision Engine

Implemented in [rainclock.py](first-flush/backend/app/rainclock.py) and [routers/rainclock.py](first-flush/backend/app/routers/rainclock.py), RainClock evaluates whether high-risk drains can be inspected and cleared **safely before forecast storm onset**:

1. Computes usable time $W_{\text{usable}} = \max(0,\; W_{\text{avail}} - 15\text{ min})$ (`SAFETY_BUFFER_MIN = 15`).
2. Suspends all active-drain dispatch when `rainfall_active == True`, `safety_lockout_active == True`, or $W_{\text{avail}} \le 15\text{ min}$.
3. Sorts accessible monitored stations descending by `risk_score`, assigning each drain to the crew (`Team-A`, `Team-B`, ...) with the earliest `elapsed_min` whenever `elapsed_min + leg_travel + inspection_min + cleaning_min <= W_usable`. If full cleaning overflows $W_{\text{usable}}$, checks whether a `25 min` rapid inspection fits instead.
4. Issues a 10-minute HMAC-signed `plan_token` bound to `task_hash`, user identity, and single-use `jti` audit nonce; rejects tampered assignments, double dispatch, active-rain dispatch, or overlapping crew intervals (`409 Conflict`).

### Reproducible Schedule (`210 min` arrival window -> `195 min` usable, `2` teams, `25m` inspect / `55m` clean / `20m` base travel)

| Strategy Compared (`_generate_comparison`) | Stations Covered | High-Risk Sites | Risk Score Addressed | Pre-Rain Feasible? | Outcome on Mumbai Scenario |
| --- | ---: | ---: | ---: | :---: | --- |
| Routine Fixed Rotation (`ID` order) | `2` (`DR-001`, `DR-002`) | `1` | `106.4` | Yes | Misses highest-risk site `MUM-DR-004` (`67.9`). |
| Unconstrained Risk-Only | `5` attempted (`2` fit safely) | `4` attempted | `280.0` (unbounded) | **No** | Exceeds `195 min` cutoff; risks crew storm exposure. |
| **RainClock Constrained** | **`2` (`DR-004`, `DR-001`)** | **`2`** | **`128.6`** | **Yes** | Completes `Worli` (`98m`, `112m` margin) & `Bandra` (`100m`, `110m` margin); defers remaining 3 sites (`198m > 195m`). |

> RainClock is a deterministic greedy time-constrained heuristic (`is_simulated: true`), not an integer-linear global optimizer across arbitrary street routing graphs.

---

## Catchment Digital Twin

The Catchment Digital Twin ([CatchmentDigitalTwin3D.tsx](first-flush/frontend/src/components/three/CatchmentDigitalTwin3D.tsx), [CoastalDistrict.tsx](first-flush/frontend/src/components/three/flagship/CoastalDistrict.tsx)) renders the 7-node conceptual district across three synchronized representations:

- **3D Environment (`Three.js` / `@react-three/fiber` / `@react-three/drei`):** Offers **Environmental View** (coastal buildings, glTF trees/shrubs/lamps/seating, shader-animated ocean swell, rain particles, wet asphalt specular response), **Infrastructure View** (translucent surface fade exposing underground drainage pipes to `MUM-JUNC-A` and `MUM-OUT-01`), and **Risk Intelligence** (color-coded station markers). Supports station selection, camera presets (`Overview`, `Follow Flow`, `View Outfall`, `Reset Camera`), `Pause`/`Play`, `Fullscreen`, and a **6-stage Guided Story**.
- **Adaptive Software-WebGL Scaling (`ui-preferences.tsx`, `CatchmentSceneObjects.tsx`):** Detects software rasterizers (`SwiftShader`, `llvmpipe`, `softpipe`) in `Auto` rendering mode (or user-selected `Performance` mode) to disable heavy shadow maps, reduce water tessellation and tree/rain instances, and pace frames cleanly while keeping controls responsive.
- **Geographic Context (`DigitalTwinMap.tsx`) & Network Topology:** Leaflet interactive map synced with backend coordinates alongside the catchment edge graph schematic ([docs/assets/diagrams/catchment-topology.svg](docs/assets/diagrams/catchment-topology.svg)).

> **Scientific Disclosure:** Coordinates, structural dimensions, and 3D hydrodynamics represent a **conceptual visualization** for scenario planning, not surveyed municipal CAD drains or physical Navier–Stokes/SWMM flood models.

---

## Technology Stack

Verified directly against [first-flush/frontend/package.json](first-flush/frontend/package.json) and [first-flush/backend/requirements.txt](first-flush/backend/requirements.txt):

| Layer | Verified Technologies | Responsibility |
| --- | --- | --- |
| **Frontend** | Next.js `16.4.6` (App Router, Webpack builder), React `19.3.0`, TypeScript `^5`, Tailwind CSS `^4.3.3` | SSR/CSR operational workspace, responsive layouts, same-origin BFF API handlers |
| **UI, Motion & Forms** | React Hook Form `^7.92.0`, Zod `^4.6.7`, Framer Motion `^14.14.0`, GSAP `^3.15.1`, Lucide React, React Hot Toast, Zustand `^5.1.0` | Accessible forms, validation schemas, command palette (`Ctrl/Cmd+K`), transition animations |
| **Backend** | Python, FastAPI `0.165.0`, Uvicorn `[standard]`, Pydantic v2 (`pydantic-settings >=2.3.0`), `httpx`, `aiofiles`, `python-multipart` | Async REST APIs, risk & RainClock engines, upload validation, demo provisioning |
| **Database** | SQLite (`aiosqlite >=0.20.0`), SQLAlchemy `[asyncio] >=2.0.30`, Alembic `>=1.13.0` | Primary async DB (`firstflush.db`), per-session isolated demo DBs, schema migrations |
| **Visualization** | Recharts `^3.11.1`, Leaflet `^1.9.4`, `react-leaflet ^5.0.0`, `qrcode ^1.5.4` | Precipitation timelines, KPI breakdowns, station maps, recovery verification QR codes |
| **3D Rendering** | `three ^0.187.0`, `@react-three/fiber ^9.8.2`, `@react-three/drei ^10.7.9` | Optical flow sculpture, 3D coastal district, GLSL water/rain shaders, software-WebGL adaptation |
| **AI Integration** | Gemini API (`gemini-2.5-flash`) / OpenAI API (`gpt-4o-mini`) via `httpx` | Optional RGB photo litter screening (no fake inference fallback when unconfigured) |
| **Weather** | Open-Meteo Forecast API (`/v1/forecast` via `httpx`) | Live hourly observed/forecast weather sync with offline demo series fallback |
| **Authentication** | `bcrypt >=4.0.0`, `python-jose[cryptography]`, Next.js `jose ^6.2.18`, `HttpOnly` `ff_session` cookie | Credential hashing, RBAC (`admin`, `field_operator`, `analyst`), SSR JWT verification |
| **Testing** | `pytest >=8.0.0`, `pytest-asyncio >=0.24.0`, `@playwright/test ^1.65.1`, ESLint `^9`, `tsc` | Backend unit/API/demo-isolation tests, multi-browser WebKit + Chromium E2E checks |

---

## Project Structure

```text
.
├── README.md                              # Primary platform overview & engineering index
├── .gitignore                             # Excludes .env*, venv/, .next/, DBs, uploads, QA media
├── docs/                                  # Modular documentation & visual assets
│   ├── ARCHITECTURE.md                    # System design, BFF trust boundaries, 3D pipeline, ERD
│   ├── API.md                             # Complete REST endpoint & state-transition specification
│   ├── METHODOLOGY.md                     # Risk math, worked examples, RainClock, AI disclosures
│   ├── DEMO_GUIDE.md                      # InnovateX 8-stage walkthrough & isolated demo state
│   ├── DEPLOYMENT.md                      # Local setup, environment table, Render + Vercel guide
│   ├── SECURITY.md                        # Implemented safeguards & production roadmap gaps
│   └── assets/
│       ├── branding/                      # PRAVAHA vector banner and emblem SVGs
│       ├── diagrams/                      # Catchment topology vector schematic
│       └── screenshots/                   # 13 high-resolution captures from running build
└── first-flush/
    ├── start.sh                           # Unified local startup launcher (ports 8000 & 3000)
    ├── README.md                          # Subproject quick-reference pointing to root docs
    ├── backend/
    │   ├── main.py                        # FastAPI entrypoint, seeding lifecycle, CORS, /api/health
    │   ├── requirements.txt               # Verified Python dependencies
    │   ├── alembic.ini & alembic/         # Database migration configuration & initial revision
    │   ├── .env.example                   # Safe backend env template
    │   ├── app/
    │   │   ├── auth.py                    # Direct bcrypt hashing, HS256 JWT, RBAC, rate limits
    │   │   ├── config.py                  # Pydantic Settings configuration loader
    │   │   ├── database.py                # Primary engine + per-session isolated demo DB router
    │   │   ├── models.py & schemas.py     # SQLAlchemy ORM tables & Pydantic request/response schemas
    │   │   ├── risk_engine.py             # Weighted 5-factor risk scoring & missing-data handler
    │   │   ├── rainclock.py               # Time-constrained crew scheduling & 3-way comparison
    │   │   ├── seed.py & demo_seed.py     # Baseline seed & Mumbai First Flush isolated demo seed
    │   │   ├── uploads.py                 # MIME, size, magic-byte & path-containment validation
    │   │   └── routers/                   # 11 modular FastAPI API routers
    │   └── tests/                         # Pytest unit, workflow, dispatch-lock, demo-isolation tests
    └── frontend/
        ├── package.json & next.config.ts  # Next.js 16 dependencies & Webpack build settings
        ├── playwright.config.ts           # Desktop Safari (WebKit) & Desktop Chrome projects
        ├── .env.example                   # Safe frontend BFF env template
        ├── public/assets/                 # Sample offline demo plates, HDRIs, glTF 3D models, credits
        ├── src/
        │   ├── proxy.ts                   # SSR route protection via jose JWT verification
        │   ├── app/
        │   │   ├── (authenticated)/       # 11 authenticated operational module routes
        │   │   ├── api/                   # Same-origin Next.js BFF & upload proxy routes
        │   │   ├── fonts/                 # Self-hosted WOFF2 fonts with OFL licenses
        │   │   └── *.tsx / *.css          # Public pages, /sign-in, /sign-up, design tokens
        │   ├── components/                # Brand, 3D scene, maps, demo rail, UI primitives
        │   └── lib/                       # API client, proxy helper, auth/UI contexts, catchment data
        └── tests/                         # 8 Playwright E2E, 3D, accessibility & demo test suites
```

---

## Local Development Setup

> Full environment explanations, Render/Vercel checklists, and `.env` formatting notes are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

### 1. Start the FastAPI Backend (`http://127.0.0.1:8000`)

```bash
cd first-flush/backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
uvicorn main:app --host 127.0.0.1 --port 8000
```

*(On Windows PowerShell, activate the environment with `.\venv\Scripts\Activate.ps1`.)*

### 2. Start the Next.js Frontend (`http://localhost:3000`)

```bash
cd first-flush/frontend
npm install
cp .env.example .env.local
# Ensure BACKEND_JWT_SECRET in .env.local matches SECRET_KEY in backend/.env
npm run dev
```

Open `http://localhost:3000/sign-in` and click **Launch Presentation Demo →** to open an isolated sandbox workspace. For a production build check:

```bash
cd first-flush/frontend
npx tsc --noEmit && npm run lint && npm run build
npm run start
```

Or start both prebuilt services together via `./first-flush/start.sh`.

---

## Environment Configuration

Key environment variables verified in [config.py](first-flush/backend/app/config.py), [backend/.env.example](first-flush/backend/.env.example), and [frontend/.env.example](first-flush/frontend/.env.example) (full table in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)):

| Scope | Variable | Required | Default / Placeholder | Behavior When Unavailable |
| --- | --- | :---: | --- | --- |
| Backend | `ENVIRONMENT` | Prod | `development` (`production` on Render) | Disables HTTPS-only cookie flag outside `production` |
| Backend | `SECRET_KEY` | **Prod** | `replace-with-secure-random-hex-secret` | Uses dev fallback locally; **must** be rotated in production |
| Backend | `DATABASE_URL` | Optional | `sqlite+aiosqlite:///./firstflush.db` | Local SQLite DB + adjacent `demo_sessions/` directory |
| Backend | `UPLOAD_DIR` | Optional | `./uploads` | Local upload directory (`UPLOAD_DIR/[demo/<sid>/]`) |
| Backend | `ALLOWED_ORIGINS` | **Prod** | `http://localhost:3000,http://127.0.0.1:3000` | Must list deployed frontend origin (`https://...`) |
| Backend | `OPEN_METEO_BASE_URL` | Optional | `https://api.open-meteo.com/v1` | Weather sync preserves demo forecast if API is unreachable |
| Backend | `GEMINI_API_KEY` / `OPENAI_API_KEY` | Optional | *(empty)* | Vision endpoints report `unavailable` & preserve manual inspection |
| Frontend | `BACKEND_URL` | **Prod** | `http://127.0.0.1:8000` | Target backend origin for server-side BFF routes (`server-backend.ts`) |
| Frontend | `BACKEND_JWT_SECRET` | **Prod** | `replace-with-same-secret-as-backend` | Validates `ff_session` JWT in `src/proxy.ts`; must equal `SECRET_KEY` |

---

## Interactive Demo & Presentation Mode

> Detailed stage cues and dataset parameters are documented in [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md).

Without registering accounts or exposing real/admin credentials, evaluators can launch **EXPERIENCE PRAVAHA** on `/sign-in`:

- **Launch Presentation Demo →:** Opens `/dashboard?presentation=1` inside an isolated sandbox DB seeded with the **Mumbai Coastal Intelligence — First Flush Scenario** (`0.8 mm/hr` observed, `26 mm/hr` peak forecast, `12` dry days, `3.5 h` arrival window, `2` teams, `8` sample observations = `21.0 kg`, `REC-DEMO-001` & `REC-DEMO-002` at `0.0 kg` initially verified, bundled `/assets/demo/*.png` evidence images).
- **Direct Role Access (`Administrator`, `Field Operator`, `Analyst`):** Switches permissions dynamically within the same isolated session via `POST /api/demo/role` without leaving the dashboard.
- **Scenario Switcher & Reset:** Switch live between `Normal Conditions`, `Forecast Rainfall`, `Unexpected Rainfall`, and `Post-Rain Recovery`, or reset the session cleanly via the top bar.
- **Recommended Walkthrough Path:** `Command Center -> Daily Monitoring -> Forecast Intelligence -> Digital Twin -> RainClock -> Unexpected Rainfall -> Recovery -> Analytics`.

---

## API Documentation Summary

All 11 API modules live under `/api/*` and are documented in full with parameters, role guards, error statuses, and sample payloads in [docs/API.md](docs/API.md):

- **Health & Identity:** `GET /api/health`, `POST /api/auth/{register,login,logout,forgot-password}`, `GET /api/auth/{me,users}`
- **Isolated Demo Orchestration:** `POST /api/demo/{start,role,scenario,reset}`, `GET /api/demo/state`, `POST /api/demo/unexpected-rainfall/{trigger,clear}`
- **Catchment & Observations:** `GET /api/locations`, `GET|POST /api/observations`, `PUT /api/observations/{id}`, `POST /api/observations/{id}/upload/{before|after}`, `PUT /api/observations/{id}/ai-review`
- **Risk, RainClock & Forecast:** `POST /api/risk/calculate`, `GET /api/risk/assessments/latest`, `POST /api/rainclock/{plan,dispatch}`, `GET /api/forecast`, `POST /api/forecast/sync-open-meteo`, `POST /api/forecast/unexpected-rainfall`
- **Workflow, Recovery, Vision & Analytics:** `GET|POST /api/requests`, `PUT /api/requests/{id}`, `GET|POST /api/recovery`, `POST /api/recovery/{id}/upload-evidence`, `PUT /api/recovery/{id}/{verify,partner-accept}`, `GET /api/vision/status`, `POST /api/vision/analyze/{id}`, `GET /api/analytics/summary`

---

## Data Model & Persistence

PRAVAHA persists 10 core SQLAlchemy entities across `firstflush.db` (and isolated per-session `demo_sessions/<sid>.db` files). See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#5-data-model--entity-relationships) for the complete Mermaid Entity-Relationship Diagram covering `User`, `MonitoringLocation`, `Observation`, `RiskAssessment`, `ForecastData`, `RainEvent`, `Request`, `RecoveryRecord`, `AuditLog`, and `DemoSessionState`, alongside rules separating real measurements from demo scenarios.

---

## Security & Responsible Engineering

Verified safeguards (detailed alongside production recommendations in [docs/SECURITY.md](docs/SECURITY.md)):

- **Credential & Session Safety:** `bcrypt` salted hashing (`auth.py`), `HttpOnly` `SameSite=Lax` cookies (`ff_session`), SSR JWT signature check (`proxy.ts`), per-IP auth rate limiting (`30/60s`).
- **Server-Side RBAC:** Approving/rejecting requests, dispatching RainClock plans, clearing storm lockouts, verifying recovery weights, and recording partner acceptance require `admin` or `analyst` roles on the backend (`403 Forbidden` for `field_operator`).
- **Anti-Tampering Dispatch & Isolation:** RainClock `plan_token` uses a domain-separated HMAC subkey (`pravaha/rainclock/plan/v1`), SHA-256 `task_hash`, single-use `jti` audit lock, and crew overlap validation; demo sessions run in strictly regex-validated (`^[a-f0-9]{16,64}$`) per-session SQLite files and upload subfolders.
- **Upload Validation:** Enforces MIME allowlist, `10 MB` limit, binary magic-byte header verification, and path containment (`uploads.py`).

---

## Scientific Integrity

- **Measured vs. Projected Isolation:** Persisted scale weights carry `weight_is_measured` and `weight_is_verified` booleans; unverified recovery counts (`0.00 kg` initially) remain strictly separated from collected debris (`21.00 kg`).
- **Simulated Data Labels:** Demo forecasts, scenario risk recomputations, and offline evidence plates explicitly state simulated/demonstration provenance.
- **No Uncalibrated Probabilities:** Risk scores (`0–100`) are transparent multi-criteria prioritization indices (`is_calibrated_probability: false`), never hydrologic discharge or plastic mass-flux predictions.
- **Prototype Scope:** PRAVAHA requires surveyed catchment hydraulics, field sensor calibration, and empirical weight-flux validation before operational municipal deployment; recovered drainage weight is not equated directly with verified marine plastic diversion.

---

## Application Showcase

All 12 application screens and the interactive Guided Presentation rail below were captured directly from a running production build at `1440×900` (`Retina @2x`, zero browser dev overlays, isolated demo session).

| Screen | Capture | Description |
| --- | --- | --- |
| **Landing Page** | ![PRAVAHA Landing Page](docs/assets/screenshots/01-landing.png) | Luxury Porcelain editorial hero with interactive 3D optical flow sculpture and three-stage navigation. |
| **Sign-In & Sandbox Access** | ![Sign-In & Experience PRAVAHA](docs/assets/screenshots/02-sign-in.png) | Credential authentication paired with zero-password isolated role access (`Launch Presentation Demo`, `Admin`, `Field Operator`, `Analyst`). |
| **Command Center** | ![Command Center Dashboard](docs/assets/screenshots/03-command-center.png) | Live coastal operations cockpit uniting station telemetry (`21.00 kg` collected / `0 kg` verified), workflow KPIs, and interactive 3D district inspector. |
| **Catchment Digital Twin** | ![Catchment Digital Twin 3D](docs/assets/screenshots/04-digital-twin.png) | Real-time Three.js coastal catchment showing water shaders, rain simulation, weather sliders (`26 mm/hr`, `12` dry days), and station risk chips. |
| **Daily Monitoring** | ![Daily Monitoring Inspections](docs/assets/screenshots/05-daily-monitoring.png) | Field inspection ledger with before/after photo viewer, scale-measured weights (`14.60 kg` at Worli), and transparent AI availability notice. |
| **Forecast Intelligence** | ![Forecast & Risk Intelligence](docs/assets/screenshots/06-forecast-intelligence.png) | Hourly observed vs. forecast rainfall timeline (`0.8 -> 26 mm/hr`) paired with 5-factor risk explanations and missing-data warnings. |
| **RainClock Planner** | ![RainClock Intervention Planner](docs/assets/screenshots/07-rainclock.png) | Pre-rain team scheduling (`03:30` window, `195 min` usable, `15m` safety buffer), Leaflet route context, and crew assignment Gantt bars. |
| **Unexpected Rainfall Mode** | ![Unexpected Rainfall Safety Lockout](docs/assets/screenshots/08-unexpected-rainfall.png) | Active `34 mm/hr` emergency safety lockout suspending active-drain entry until explicit Supervisor Clearance confirmation. |
| **Requests Workflow** | ![Intervention Requests Table](docs/assets/screenshots/09-requests.png) | Role-governed request queue (`REQ-DEMO-001`–`005`) tracking transitions from draft submission through verification and closure. |
| **Evidence Recovery Ledger** | ![Evidence-Verified Recovery Ledger](docs/assets/screenshots/10-recovery.png) | Traceable batch ledger (`REC-DEMO-001`, `REC-DEMO-002`) gating `Verified Recovery` (`0.00 kg`) on uploaded proof and partner handoff receipts. |
| **Analytics & Provenance** | ![Analytics & Provenance View](docs/assets/screenshots/11-analytics.png) | Provenance-aware charts tracking hourly rainfall, risk tier distribution, observation counts, RainClock comparison, and audit logs. |
| **Platform Settings** | ![Platform Settings & Diagnostics](docs/assets/screenshots/12-settings.png) | Workspace role metadata, reduced-motion & 3D rendering quality preferences (`Auto` / `Performance`), backend health, and AI readiness status. |

*Also available: [Guided Presentation Mode Overlay](docs/assets/screenshots/13-presentation-guide.png) for step-by-step live walkthroughs.*

---

## Testing & Quality Assurance

Verified test suites exist across backend and frontend workspaces (commands below run cleanly locally without mocking business math):

```bash
# Backend unit, API workflow, dispatch lock & demo-isolation tests
cd first-flush/backend && ./venv/bin/pytest -v

# Frontend TypeScript check, ESLint & production Webpack build
cd first-flush/frontend && npx tsc --noEmit && npx eslint src && npm run build

# End-to-end Playwright suites (Chromium & WebKit across 8 spec files)
cd first-flush/frontend && npx playwright test --project=desktop-chrome --project=desktop-webkit
```

### Observed Verification Scope & Coverage Highlights

- **Backend (`pytest -v` — `9 passed` after final edit):** Covers exact weighted risk calculation (`67.9` / `52.5` etc.), category thresholds, zero silent imputation on missing inputs (`None` / missing factor re-normalization), RainClock team/window capacity & active-rain blocking, full API workflows, signed dispatch tampering/replay/crew-overlap rejection (`test_api_and_logic.py`), and end-to-end demo DB isolation, RBAC `403` guards, `34 mm/hr` safety lockout/clearance, photo-gated recovery verification, and demo reset (`test_demo_isolation.py`).
- **Frontend Static & Production Build (`0` errors after final edit):** `npx tsc --noEmit`, `npx eslint src`, and `npm run build` (`next build --webpack`, 31 routes built).
- **End-to-End Browser Verification (`Playwright`):** Following the latest BFF proxy hardening (`server-backend.ts`), the `14`-test auth/demo/reference subset (`demo-presentation.spec.ts`, `e2e.spec.ts`, `reference-match.spec.ts` across Chromium and WebKit) passed cleanly (`14 passed`). Prior to the proxy helper refactor, the complete `46`-test two-browser suite (adding `flagship.spec.ts`, `pravaha.spec.ts`, `coastal-atelier.spec.ts`, `signature-edition.spec.ts`, and `visual-upgrade.spec.ts`) passed `45 passed, 1 skipped` (intentional WebKit `webglcontextlost` test skip; Chromium executed `46/46` assertions including mobile `390px` 3D layout, WebGL fallback, camera drag, pause/play, and story steps). *(Coverage percentage tooling is not configured and not estimated.)*

---

## Performance & Optimization

Verified performance mechanisms implemented directly in the frontend build:

- **Dynamic Code Splitting:** 3D components (`CoastalCatchmentScene` via `next/dynamic(..., { ssr: false })` on `/sign-in` and `CatchmentDigitalTwin3D`) avoid blocking initial SSR paint or authentication controls.
- **Self-Hosted WOFF2 Typography:** Zero external Google Fonts fetches during runtime or offline presentations.
- **Software-WebGL & Performance Profiling (`ui-preferences.tsx`):** `useRenderingProfile()` automatically steps down shadows, pixel density (`dpr: [1, 1]`), water mesh density, instance counts, and demand frame pacing when running under software renderers (`SwiftShader`/`llvmpipe`) or `Performance` quality mode.
- **Geometry Merging & Disposal:** District urban architecture merges static meshes via Three.js `BufferGeometryUtils.mergeGeometries` and disposes shaders/materials cleanly on unmount; idle demo SQLAlchemy engines are pruned automatically after `6 hours` (`max 24` cached).
- **Accessibility Motion Controls:** Respects OS `prefers-reduced-motion` and explicit Reduce Motion / Comfortable Reading user preferences.
*(Note: Formal FPS / Lighthouse CI frame-rate benchmarks have not been recorded and are not claimed.)*

---

## Deployment Guide

> Detailed step-by-step instructions and production checks are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

- **Backend (`first-flush/backend`) on Render:** Build `pip install -r requirements.txt`, start `uvicorn main:app --host 0.0.0.0 --port $PORT`, health check `/api/health`, set `ENVIRONMENT=production`, rotated `SECRET_KEY`, `ALLOWED_ORIGINS`, and mount a Persistent Disk at `/var/data` (`DATABASE_URL=sqlite+aiosqlite:////var/data/firstflush.db`, `UPLOAD_DIR=/var/data/uploads`) to retain uploads and records across deploys.
- **Frontend (`first-flush/frontend`) on Vercel:** Next.js preset (`next build --webpack`), set `BACKEND_URL` to your Render HTTPS URL and `BACKEND_JWT_SECRET` to match Render `SECRET_KEY`. Next.js proxy handlers include cold-start retry tolerances (`maxDuration = 60`) and `/sign-in` backend wake-up pings.

---

## Roadmap

All items below represent **planned / exploratory** future engineering milestones and are **not** currently implemented in this prototype:

- **Surveyed CAD / GIS Drainage Ingestion:** Import verified municipal stormwater GIS shapefiles, elevations, and culvert cross-sections alongside physical SWMM hydraulic modeling.
- **Empirical First-Flush & Calibration Pipeline:** Calibrate risk factor weights and rainfall intensity thresholds against multi-monsoon field mass-balance data.
- **IoT Level & Flow Sensor Telemetry:** Ingest ultrasonic depth/flow telemetry and automated weir cameras with calibrated drift alerts.
- **Domain-Tuned Waste Computer Vision:** Evaluate lightweight edge plastic-debris segmentation models trained on labeled municipal drain imagery (maintaining human review).
- **Uncertainty-Aware Ensemble Forecasting & Fleet Routing:** Incorporate probabilistic ensemble rain arrival distributions and road-network travel routing into RainClock (`OR-Tools` / MILP optimization).
- **Municipal ERP & Extended Recovery Partner Webhooks:** Integrate ticketing sync with municipal SWM systems and signed digital weighbridge receipts from MRF recycling partners.
- **Production Infrastructure Hardening:** Migrate from SQLite to PostgreSQL (`asyncpg`), Redis rate limiting/locks, S3/GCS private evidence storage, and OIDC single sign-on.

---

## Documentation Directory

| Document | Contents |
| --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Trust boundaries, Next.js BFF proxy, 3D rendering pipeline, catchment topology, Mermaid ER diagram |
| [docs/API.md](docs/API.md) | Complete REST API reference, RBAC matrix, request lifecycle transitions, JSON samples |
| [docs/METHODOLOGY.md](docs/METHODOLOGY.md) | Mathematical risk scoring equations, worked examples (`MUM-DR-004` & `MUM-DR-003`), RainClock scheduling & AI policy |
| [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md) | Judge walkthrough (`01`–`08`), isolated role sessions, seeded Mumbai scenario, scenario presets |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Local development setup, full environment variable table, Render + Vercel hosting guide |
| [docs/SECURITY.md](docs/SECURITY.md) | Implemented auth, RBAC, upload/path validation, anti-replay locks, and production security roadmap |

---

<div align="center">

**PRAVAHA** (`प्रवाह`) · *Intelligence in Every Drop.* · Predict the Storm. Protect the Coast.

</div>
