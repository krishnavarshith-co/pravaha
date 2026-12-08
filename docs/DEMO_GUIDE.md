# Interactive Demo & Presentation Guide — PRAVAHA

PRAVAHA includes an isolated, server-enforced demonstration environment designed for judge evaluation and live presentations (**IIT Bombay Techfest InnovateX**). Every demo launch provisions its own per-session SQLite workspace and upload directory—no production database records or real administrator credentials are touched or exposed.

![PRAVAHA Guided Presentation Overlay](assets/screenshots/13-presentation-guide.png)

---

## 1. Launching the Demonstration Environment (`/sign-in`)

From the `/sign-in` view under **EXPERIENCE PRAVAHA · Explore the experience.**, four sandbox entry points are available without manual credential entry:

| Action / Control | Role Assigned | Presentation Guide Default | Intended Usage |
| --- | --- | --- | --- |
| **Launch Presentation Demo →** | `admin` (`Aarav Deshmukh (Demo Admin)`) | **Open** (`/dashboard?presentation=1`) | Full 8-stage walkthrough for judges & evaluators |
| **Administrator** | `admin` (`Aarav Deshmukh (Demo Admin)`) | Collapsed (toggleable in top bar) | Dispatch approval, request transition approvals, safety clearance, recovery verification |
| **Field Operator** | `field_operator` (`Rohan Patil (Demo Operator)`) | Collapsed | Inspection logging, photo uploads, pending batch recording (`403` on Admin/Analyst approvals) |
| **Analyst** | `analyst` (`Meera Nair (Demo Analyst)`) | Collapsed | Forecast review, risk diagnostics, supervisor clearance, recovery verification, partner receipts |

> **Isolation Mechanism:** `POST /api/demo/start` creates an ephemeral `32`-character hex session ID (`demo_sid`) and clones deterministic seed data into `demo_sessions/<demo_sid>.db`. Role switches (`POST /api/demo/role`) re-issue a demo-scoped token bound to the same `demo_sid`. Clicking **Reset Demo** (guarded by a native confirmation `<dialog>`) deletes session artifacts and restores the initial `forecast` baseline.

---

## 2. Seeded Dataset (`Mumbai Coastal Intelligence — First Flush Scenario`)

All demonstration metrics are explicitly labeled **Simulated** and use bundled offline evidence plates under `first-flush/frontend/public/assets/demo/*.png` (stamped *DEMONSTRATION EVIDENCE — NOT ACTUAL PROJECT FIELD EVIDENCE*):

- **Scenario Conditions:** Observed rainfall `0.8 mm/hr`; forecast rainfall peak `26.0 mm/hr`; antecedent dry period `12 days`; storm arrival lead window `3.5 hours` (`210 minutes`); `2` field teams; `20m` depot travel / `25m` inspection / `55m` cleaning / `15m` safety buffer.
- **Conceptual Infrastructure:** `5` monitored stations (`MUM-DR-001`–`MUM-DR-005`), `1` subsurface confluence junction (`MUM-JUNC-A`), `1` bay outfall (`MUM-OUT-01`).
- **Field Observations (`8` total):** `7` submitted and `1` draft walkover (`MUM-DR-003`), totaling **`21.0 kg`** measured sample collection (`14.6 kg` at Worli Market Nala `MUM-DR-004` + `6.4 kg` at Bandra Bazaar Channel `MUM-DR-001`).
- **Initial Recovery State:** `2` pending recovery batches (`REC-DEMO-001`: `14.6 kg`, `REC-DEMO-002`: `6.4 kg`) with **`0.0 kg` verified recovery** until photographic evidence and Analyst approval are completed.

---

## 3. Recommended 8-Stage Walkthrough Sequence

The **Guided Presentation Mode** (`PresentationGuide.tsx`) stays persistent across routes and can be expanded to fullscreen or hidden from the **Demo Workspace Bar**:

1. **01 — Command Center (`/dashboard`):** Inspect KPI cards (`5` monitored sites, `8` observations / `21.00 kg` collected, `0 kg` verified recovery) and click between `DR-004` (Worli Market Nala, `67.9` high risk) and `DR-003` (Dharavi Link Collector) in the 3D overview panel.
2. **02 — Daily Monitoring (`/daily-monitoring`):** Open **Inspect Photos** on `MUM-DR-004` (`14.60 kg`) to test the before/after cleanup image slider and review the honest `Unavailable (No API Key Configured)` AI screening notice.
3. **03 — Forecast Intelligence (`/forecast-intelligence`):** Compare `0.8 mm/hr` past observed hours against the `26 mm/hr` forecast storm ramp and note Dharavi's missing-data honesty warnings alongside Worli's `100%` factor breakdown.
4. **04 — Catchment Digital Twin (`/digital-twin`):** Open **3D Environment**, adjust rainfall intensity and dry-period sliders, switch between **Environmental View**, **Infrastructure View** (subsurface conduits), and **Risk Intelligence**, and inspect **Geographic Context** / **Network Topology**.
5. **05 — RainClock Intervention Planner (`/rainclock`):** Observe the `03:30` lead window yielding `195 min` usable time (`2` feasible dispatches: `Team-A` Worli `98m`, `Team-B` Bandra `100m`). Adjust lead time from `3.5h` down to `1.5h` or crew count to `1` and inspect the **Routine Fixed Rotation**, **Unconstrained Risk-Only**, and **RainClock Constrained** comparison cards.
6. **06 — Unexpected Rainfall Response (`/unexpected-rainfall`):** Click **Simulate Unexpected Rainfall (`34 mm/hr`)**. Confirm that the red `SAFETY LOCKOUT` banner appears in the top bar, RainClock dispatch is blocked (`409` on API / disabled UI), and `post_rainfall_inspection` tasks are created. Then complete the **Supervisor Review & Safety Clearance** checkbox and submit to transition into `Post-Rain Recovery`.
7. **07 — Evidence-Verified Recovery (`/recovery`):** Open `REC-DEMO-001` (`14.60 kg`), attach a sample evidence image, run **Analyst Verification**, and record a downstream **Partner Acceptance** receipt reference (`QR` traceability updates automatically).
8. **08 — Analytics & Evidence Provenance (`/analytics`):** Confirm that verified recovery rises live from `0.00 kg` to `14.60 kg` alongside the 9 diagnostic views (`Hourly Rainfall`, `Risk Tier Distribution`, `RainClock Feasibility`, `Before/After Blockage`, `Recovery Traceability`, and `Audit Trail`).

---

## 4. Scenario Switcher Presets

The **Demo Workspace Bar** allows instant switching (`POST /api/demo/scenario`) across four coherent states (when `unexpected` safety lockout is active, switching back to other scenarios is blocked with `409 Conflict` until cleared via **Supervisor Review & Safety Clearance** or **Reset Demo**):

| Scenario Key | Label | Observed Rain | Forecast Peak | Dry Days | Lead Window | Safety Lockout |
| --- | --- | ---: | ---: | ---: | ---: | :---: |
| `normal` | Normal Conditions | `0.0 mm/hr` | `4.5 mm/hr` | `6 d` | `8.0 h` | Clear |
| `forecast` | Forecast Rainfall *(default)* | `0.8 mm/hr` | `26.0 mm/hr` | `12 d` | `3.5 h` | Clear |
| `unexpected` | Unexpected Rainfall | `34.0 mm/hr` | `34.0 mm/hr` | `12 d` | `0.0 h` | **Engaged** |
| `recovery` | Post-Rain Recovery | `0.4 mm/hr` | `2.0 mm/hr` | `0 d` | `6.0 h` | Cleared |

---

## 5. Offline Competition Backup Runbook

PRAVAHA is designed so the entire Techfest InnovateX demonstration works cleanly even on congested venue Wi-Fi or completely offline without external Open-Meteo or Gemini Vision APIs:

1. **Start Local Backend (Isolated Local SQLite):**
   ```bash
   cd first-flush/backend
   ./venv/bin/uvicorn main:app --host 127.0.0.1 --port 8000
   ```
   Verify health locally: `curl -sf http://127.0.0.1:8000/api/health`
2. **Start Local Production Frontend:**
   ```bash
   cd first-flush/frontend
   BACKEND_URL=http://127.0.0.1:8000 npm run build && BACKEND_URL=http://127.0.0.1:8000 npm start
   ```
3. **Offline Behavior Guarantees:**
   - **Demo Seeded Telemetry & Maps:** Deterministic 48-hour Mumbai forecast, 5 monitored drains (`MUM-DR-001`..`005`), 2 supporting nodes, before/after sample PNGs, and all WebGL 3D assets load locally from FastAPI + Next.js with zero third-party requests required.
   - **External Forecast Sync:** When Open-Meteo is unreachable, `/api/forecast/sync-open-meteo` preserves existing seeded scenario records without fabricating live weather (`synced: false`).
   - **Vision Screening:** When Gemini/OpenAI keys are unset or external API calls are blocked, `/api/vision/analyze/{id}` reports `available: false` / `inference_error` honestly while full manual field categorization remains active.
   - **Map Tiles Offline:** Switching `/digital-twin` to `Geographic Context` when map tiles are offline degrades cleanly with a `Retry tiles` button while `3D Environment` and `Network Topology` run 100% locally.
