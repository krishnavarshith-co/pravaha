# PRAVAHA — Predicting the First Flush

**"Predict the Storm. Protect the Coast."**

PRAVAHA's interface, interactive 3D scenes, and operational workflows have been redesigned. See [the implementation and verification report](PRAVAHA_REDESIGN.md) for the changes, screenshot locations, checks, and remaining limitations.

The subsequent [flagship visual refinement](PRAVAHA_FLAGSHIP.md) adds the architectural coastal district, licensed assets, interactive product showcases, station-linked field logs and an actual 3D motion review.

Competition Prototype by **Nxt Step Innovators** (Krishna Varshith K, Sadhvi Sakinala, Veda)  
IIT Bombay Techfest InnovateX 2026 — Grand Finals

---

## Overview

**Predicting the First Flush** is a full-stack coastal-plastic intelligence platform linking:
1. **Daily Monitoring** — structured field inspections, photo evidence uploads, and physical scale-measured plastic weights.
2. **Catchment Digital Twin** — interactive Leaflet GeoJSON + hydraulic topology across 5 conceptual monitored stations (`MUM-DR-001` to `MUM-DR-005`), 1 supporting junction (`MUM-JUNC-A`), and 1 coastal outfall (`MUM-OUT-01`).
3. **Forecast & Risk Intelligence** — Open-Meteo hourly precipitation sync (with labeled offline demo fallback) paired with a transparent 30/20/20/15/15 weighted heuristic framework and explicit missing-data warnings.
4. **RainClock Decision Engine** — constrained multi-team intervention planner balancing risk priority, travel/cleaning durations, and safety buffers before storm arrival, gated by human approval.
5. **Unexpected Rainfall Mode** — emergency protocol that suspends unsafe active-drain intervention, reassesses vulnerable stations, and queues post-rainfall inspections.
6. **Evidence-Verified Recovery Ledger** — separates predicted risk, completed cleanup, measured kilograms, and partner acceptance receipts with QR traceability.

---

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Three.js / React Three Fiber, GSAP, Framer Motion, Leaflet + GeoJSON, Recharts, QRCode.
- **Backend:** Python FastAPI, SQLAlchemy Async, SQLite (`aiosqlite`), Alembic migrations, Pydantic v2, JWT + bcrypt authentication.
- **Tests:** `pytest` + `pytest-asyncio` (unit & API integration) and Playwright (end-to-end browser & responsive QA).

---

## Local Setup & Run Instructions

### 1. Backend (FastAPI + SQLite)
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
uvicorn main:app --host 127.0.0.1 --port 8000
```

### 2. Frontend (Next.js)
```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```
Open `http://127.0.0.1:3000`.

For a production preview, run `npm run build` followed by `npm run start`. The production build uses Next.js's supported Webpack builder and the Tailwind PostCSS adapter. Fonts are bundled locally with their OFL licenses; building does not fetch fonts from Google. `BACKEND_URL` selects the server-side API destination and defaults to the existing backend configuration.

---

## Demo Accounts (Local Competition Sandbox Only)

| Role | Email | Password |
| :--- | :--- | :--- |
| Administrator | `admin@firstflush.demo` | `Admin@123456` |
| Field Operator | `operator@firstflush.demo` | `Operator@123456` |
| Analyst | `analyst@firstflush.demo` | `Analyst@123456` |

> Do not use demo secrets or sample passwords in production deployments.

---

## Automated Verification

```bash
# Backend unit + API tests
cd backend && source venv/bin/activate && pytest -v

# Frontend typecheck & production build
cd frontend && npx tsc --noEmit && npm run build

# End-to-end Playwright browser tests (with backend & frontend running)
cd frontend && npx playwright test
```

---

## Known Limitations & Disclosures

1. **Conceptual Geographic Network:** The 5 monitored stations and 2 supporting nodes represent a conceptual Mumbai-inspired catchment; coordinates are illustrative and not surveyed municipal drain coordinates.
2. **Illustrative Risk Scoring:** Weighted risk scores (0–100) and Low/Moderate/High/Critical thresholds are transparent prioritization heuristics, not calibrated flood or plastic-flux probabilities.
3. **3D Hero Visualization:** The landing page Three.js scene is an artistic environmental visualization, not a physical hydrodynamic runoff simulation.
4. **AI Photo Inspection:** External vision inference requires configuring `GEMINI_API_KEY` or `OPENAI_API_KEY` in `backend/.env`. When unconfigured, the system reports an honest unavailable state and preserves manual field inspection workflows without fabricating detections.
5. **Email Password Recovery:** Automated SMTP reset is unconfigured in standalone competition mode; `/forgot-password` reports configuration status transparently.
