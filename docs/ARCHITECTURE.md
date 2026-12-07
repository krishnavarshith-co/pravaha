# System Architecture — PRAVAHA (`Predicting the First Flush`)

This document describes the verified runtime architecture, trust boundaries, data-flow pipelines, 3D rendering subsystem, and persistence schema of the **PRAVAHA** Coastal Environmental Intelligence Platform.

---

## 1. High-Level System Architecture

PRAVAHA separates public/browser UI execution from authenticated backend operations through a Next.js App Router Backend-for-Frontend (BFF) layer. FastAPI JWT tokens are held inside server-issued `HttpOnly` cookies (`ff_session`) rather than browser `localStorage`.

```mermaid
flowchart LR
    subgraph Client["Browser Client (React 19 · Next.js 16 App Router)"]
        UI["UI Views & Presentation Mode"]
        Three["Three.js / R3F 3D Catchment & Sculpture"]
        Charts["Recharts & Leaflet GeoJSON"]
        BffClient["Same-Origin Fetch Client (src/lib/api.ts)"]
    end

    subgraph EdgeBFF["Next.js Server & Proxy Layer (first-flush/frontend/src)"]
        RouteGuard["Request Proxy Guard (src/proxy.ts · jose JWT)"]
        ProxyHelper["Shared Proxy Client (src/lib/server-backend.ts)"]
        AuthRoutes["/api/auth/* (demo, login, register, me, logout)"]
        ApiProxy["/api/backend/[...path] & /api/uploads/[...path]"]
    end

    subgraph Backend["FastAPI Async Core (first-flush/backend)"]
        AuthSec["Auth & RBAC (bcrypt + HS256 JWT)"]
        RiskEngine["Weighted Risk Engine (30/20/20/15/15)"]
        RainClock["RainClock Constrained Scheduler (HMAC Anti-Replay)"]
        SafetyProto["Unexpected Rainfall Lockout & Clearance"]
        ReqWorkflow["Request State Machine & Audit Log"]
        RecoveryLedger["Evidence-Gated Recovery & QR Ledger"]
        AnalyticsSvc["Analytics Provenance Aggregator"]
        DemoMgr["Isolated Demo Provisioner (/api/demo/*)"]
        UploadGuard["Image Validator (MIME + Magic Bytes <= 10 MB)"]
    end

    subgraph Storage["Persistence & Isolated Storage"]
        ProdDB[("SQLite Primary DB (firstflush.db)")]
        DemoDB[("Per-Session Demo DBs (demo_sessions/<sid>.db)")]
        Uploads[("Local / Disk Uploads (uploads/ & uploads/demo/<sid>/)")]
    end

    subgraph External["Optional External Providers"]
        OpenMeteo["Open-Meteo Weather API"]
        VisionAPI["Gemini Vision / OpenAI Vision (Optional Keys)"]
    end

    UI --> BffClient
    Three --> UI
    Charts --> UI
    BffClient --> RouteGuard
    RouteGuard --> AuthRoutes
    RouteGuard --> ApiProxy
    AuthRoutes --> ProxyHelper
    ApiProxy --> ProxyHelper
    ProxyHelper -->|"Bearer JWT over Server Fetch (retries on 502/503/504)"| AuthSec
    AuthSec --> RiskEngine & RainClock & SafetyProto & ReqWorkflow & RecoveryLedger & AnalyticsSvc & DemoMgr
    RiskEngine & RainClock & SafetyProto & ReqWorkflow & RecoveryLedger & AnalyticsSvc --> ProdDB
    DemoMgr -->|"is_demo + validated demo_sid routing"| DemoDB
    UploadGuard --> Uploads
    Backend -->|"Optional Live Weather Sync"| OpenMeteo
    Backend -->|"Optional Image Screening (No Fake Fallback)"| VisionAPI
```

---

## 2. Core Component Responsibilities

### 2.1 Frontend & Same-Origin BFF Layer (`first-flush/frontend/src`)

| Component | Source Path | Verified Responsibility |
| --- | --- | --- |
| Route Guard Proxy | [src/proxy.ts](../first-flush/frontend/src/proxy.ts) | Verifies `ff_session` JWT signature (`HS256`, `BACKEND_JWT_SECRET`) before rendering `/dashboard`, `/digital-twin`, `/daily-monitoring`, `/forecast-intelligence`, `/rainclock`, `/unexpected-rainfall`, `/requests`, `/recovery`, `/analytics`, `/profile`, and `/settings`. Redirects authenticated users away from `/sign-in`, `/sign-up`, and `/forgot-password`. |
| Shared Proxy Helper | [src/lib/server-backend.ts](../first-flush/frontend/src/lib/server-backend.ts) | Normalizes `BACKEND_URL` per request, applies `HttpOnly` (`SameSite=Lax`, protocol-aware `Secure`) session cookies, enforces `22s` upstream timeouts (`15s` on localhost) with automatic transient `502/503/504` retry for Render cold starts, and reports unreachable backend hosts safely. |
| API Route Handlers | `src/app/api/{auth/*,backend/[...path],uploads/[...path]}/route.ts` | Forwards JSON and multipart uploads to FastAPI with `dynamic = "force-dynamic"` and `maxDuration = 60`, deleting stale cookies on upstream `401`. |
| Auth & Demo Contexts | [auth-context.tsx](../first-flush/frontend/src/lib/auth-context.tsx), [DemoContext.tsx](../first-flush/frontend/src/components/demo/DemoContext.tsx) | Manages authenticated state via `/api/auth/me`, isolated demo lifecycle, scenario switching, role switching (`admin`, `field_operator`, `analyst`), and `sessionStorage` presentation state persistence. |
| Guided Presentation Shell | [PresentationGuide.tsx](../first-flush/frontend/src/components/demo/PresentationGuide.tsx), [DemoWorkspaceBar.tsx](../first-flush/frontend/src/components/demo/DemoWorkspaceBar.tsx) | Provides the 8-stage walkthrough rail (collapsible and fullscreen-capable), 4-mode scenario switcher, role switcher, and accessible `<dialog>` Reset confirmation. |

### 2.2 Backend Domain Services (`first-flush/backend/app`)

| Component | Source Path | Verified Responsibility |
| --- | --- | --- |
| Application Lifecycle | [main.py](../first-flush/backend/main.py) | Runs SQLite schema initialization, initial idempotent seeding (`seed_initial_data`), CORS configuration (`ALLOWED_ORIGINS`), `/uploads` static mount, `/api/health`, and graceful disposal of cached demo engines on shutdown. |
| Auth & RBAC | [auth.py](../first-flush/backend/app/auth.py) | Implements direct `bcrypt` password verification/hashing, `HS256` JWT issuance (`python-jose`), sliding-window IP auth rate limiting (`30 req / 60s`), bearer/cookie token extraction, and role checks (`admin`, `analyst`, `field_operator`). |
| Database & Demo Router | [database.py](../first-flush/backend/app/database.py) | Routes regular sessions to `settings.DATABASE_URL` (`firstflush.db`) and demo JWT sessions (validated against `^[a-f0-9]{16,64}$`) to `demo_sessions/<demo_sid>.db`. Caches and prunes idle engines after `6 hours` (`max 24` active engines). |
| Deterministic Seeder | [demo_seed.py](../first-flush/backend/app/demo_seed.py) | Seeds isolated demo sessions with the **Mumbai Coastal Intelligence — First Flush Scenario** (5 monitored nodes, 2 supporting nodes, 8 observations = `21.0 kg`, 2 pending recovery batches, 5 requests, computed risk assessments, and 4 switchable scenario states). |
| Risk Engine | [risk_engine.py](../first-flush/backend/app/risk_engine.py) | Computes transparent weighted heuristic scores (`0–100`) without silent zero imputation. |
| RainClock Scheduler | [rainclock.py](../first-flush/backend/app/rainclock.py), [routers/rainclock.py](../first-flush/backend/app/routers/rainclock.py) | Generates time-bounded pre-rain multi-team plans, enforces the `15 min` safety buffer, issues domain-separated single-use dispatch tokens, and prevents duplicate or overlapping crew dispatch under an async lock. |
| Media Validation | [uploads.py](../first-flush/backend/app/uploads.py) | Enforces declared MIME (`JPEG`, `PNG`, `WEBP`), magic-byte signatures, `10 MB` cap, and path-safe UUID storage. |

---

## 3. Conceptual Catchment Topology

PRAVAHA models an illustrative coastal urban catchment connecting upstream commercial, residential, and mixed-use drains through an interceptor junction (`MUM-JUNC-A`) and a direct market-adjacent open channel (`MUM-DR-004`) toward a coastal bay outfall (`MUM-OUT-01`).

![Conceptual Catchment Topology Schematic](assets/diagrams/catchment-topology.svg)

| Node Code | Name | Node Type | Drainage Class | Land Use | Downstream Target | Depot Travel Time |
| --- | --- | --- | --- | --- | --- | ---: |
| `MUM-DR-001` | Bandra Bazaar Channel | Monitored | Open Channel (`1.8m x 1.2m`) | Commercial | `MUM-JUNC-A` | 20 min |
| `MUM-DR-002` | Santacruz West Culvert | Monitored | Covered Channel (`1.3m x 0.95m`) | Dense Residential | `MUM-JUNC-A` | 20 min |
| `MUM-DR-003` | Dharavi Link Collector | Monitored | Box Culvert (`2.5m x 1.8m`) | Mixed | `MUM-JUNC-A` | 24 min |
| `MUM-DR-004` | Worli Market Nala | Monitored | Open Nala (`3.0m x 2.0m`) | Market | `MUM-OUT-01` | 18 min |
| `MUM-DR-005` | Mahim Causeway Screen | Monitored | Open Channel (`2.8m x 1.7m`) | Mixed | `MUM-OUT-01` | 15 min |
| `MUM-JUNC-A` | Drainage Junction | Supporting (`is_accessible=false`) | Junction (`3.4m x 2.2m`) | Mixed | `MUM-DR-005` | 16 min |
| `MUM-OUT-01` | Coastal Outfall | Outfall (`is_accessible=false`) | Outfall (`4.5m x 2.8m`) | Open | Coastal bay | 20 min |

---

## 4. 3D Rendering Pipeline (`Three.js` / `React Three Fiber`)

Interactive 3D views exist on the landing/sign-in hero (`CoastalCatchmentScene.tsx`) and inside the operational **Catchment Digital Twin** (`CatchmentDigitalTwin3D.tsx`):

- **Hero Optical Flow Sculpture (`PravahaFlowSculpture.tsx`):** Displays optical-glass helical conduits and animated tidal reflection geometry alongside a static high-resolution preview (`flow-sculpture.webp`) so initial authentication and page paint never block on WebGL initialization.
- **Architectural Coastal District (`CoastalDistrict.tsx`, `DistrictGeometry.ts`, `WaterAndWeather.tsx`):** Uses GLSL shader-perturbed coastal water normals, custom vertex wave swells, rain-reactive asphalt roughness/clearcoat changes, subsurface drain pipe visualization in **Infrastructure View**, and glTF coastal vegetation, bench, lamp, and manhole assets (`public/assets/flagship/`).
- **Adaptive Rendering & Software WebGL Guard (`ui-preferences.tsx`, `CatchmentSceneObjects.tsx`):** `useRenderingProfile()` checks `WEBGL_debug_renderer_info` and `gl.RENDERER` under `Auto` quality mode. When software rasterization (`SwiftShader`, `llvmpipe`, `softpipe`, `Software`) is detected or `Performance` mode is selected, the scene disables `2048x2048` shadow maps, locks DPR to `[1, 1]`, scales water mesh tessellation (`[44, 44]` vs `[150, 150]`), limits promenade tree instances (`12`) and rain streak counts (`140` vs `560`), and paces rendering cleanly via `LowPowerFrameDriver` (`demand` frameloop) so DOM controls and OrbitControls remain responsive.
- **Failure Isolation (`RendererLifecycle.tsx` + Fallback):** Handles `webglcontextlost`/`webglcontextrestored` events and degrades gracefully to descriptive fallback UI when WebGL contexts are disabled.

---

## 5. Data Model & Entity Relationships

PRAVAHA persists all operational state via SQLAlchemy ORM models in [models.py](../first-flush/backend/app/models.py).

```mermaid
erDiagram
    USERS ||--o{ OBSERVATIONS : records
    USERS ||--o{ REQUESTS : creates_or_executes
    USERS ||--o{ RECOVERY_RECORDS : collects_or_verifies
    USERS ||--o{ AUDIT_LOGS : triggers
    USERS ||--o{ RAIN_EVENTS : logs

    MONITORING_LOCATIONS ||--o{ OBSERVATIONS : receives
    MONITORING_LOCATIONS ||--o{ RISK_ASSESSMENTS : evaluated_by
    MONITORING_LOCATIONS ||--o{ REQUESTS : targets
    MONITORING_LOCATIONS ||--o{ RECOVERY_RECORDS : sourced_at

    RAIN_EVENTS ||--o{ OBSERVATIONS : links
    RAIN_EVENTS ||--o{ RECOVERY_RECORDS : links

    OBSERVATIONS ||--o{ RECOVERY_RECORDS : yields
    REQUESTS ||--o{ RECOVERY_RECORDS : yields

    DEMO_SESSION_STATE {
        string id PK
        string scenario_key
        boolean safety_lockout_active
        boolean supervisor_cleared
        float active_rainfall_mm_hr
        float forecast_peak_mm_hr
        float dry_days
        float forecast_lead_hours
        string active_role
    }

    FORECAST_DATA {
        string id PK
        string source
        datetime forecast_time
        float precipitation_mm
        float precipitation_probability
        string data_kind
        boolean is_demo_data
    }
```

### Data Separation Boundary

| Data Class | Storage Model(s) | Distinguishing Flags & Guarantees |
| --- | --- | --- |
| **Persisted Field Records** | `Observation`, `RecoveryRecord`, `Request`, `AuditLog` | Scale weights carry explicit `weight_is_measured` and `weight_is_verified` booleans; recovery verification requires uploaded `photo_evidence_urls` and positive weight. |
| **External Weather Feeds** | `ForecastData` (`source="open-meteo"`) | Past hours labeled `data_kind="observed"`; future hours `data_kind="forecast"`; timestamps record `retrieval_timestamp`. |
| **Illustrative & Simulated Artifacts** | `RiskAssessment`, `RainEvent` (`is_simulated_trigger`), `DemoSessionState` | Stored in isolated per-session SQLite files during Presentation Demo mode; responses include `is_calibrated_probability: false` or `is_simulated: true`. |
