# Architecture Overview — Predicting the First Flush

## High-Level System Architecture

```
Browser (Next.js App Router + React 19)
   │
   ├── Server Proxy (`src/proxy.ts`)
   │     Verifies `ff_session` HttpOnly JWT cookie via `jose` before rendering.
   │     Redirects logged-in users from `/`, `/sign-in`, `/sign-up` -> `/dashboard`.
   │     Redirects unauthenticated users from protected routes -> `/sign-in`.
   │
   ├── Same-Origin BFF Route Handlers (`src/app/api/auth/*`, `/api/backend/*`, `/api/uploads/*`)
   │     Stores FastAPI JWT inside HttpOnly `ff_session` cookie (never exposed to localStorage).
   │     Forwards authenticated REST & multipart file requests to FastAPI.
   │
   ▼
FastAPI Backend (`backend/main.py`)
   ├── Auth & RBAC (`app/auth.py`, `app/routers/auth.py`)
   ├── Catchment & Digital Twin (`app/routers/locations.py`)
   ├── Daily Monitoring & Safe Uploads (`app/routers/observations.py`, `app/uploads.py`)
   ├── Risk Scoring Engine (`app/risk_engine.py`, `app/routers/risk.py`)
   ├── RainClock Constrained Scheduler (`app/rainclock.py`, `app/routers/rainclock.py`)
   ├── Forecast & Unexpected Rainfall Mode (`app/routers/forecast.py`)
   ├── Request State Machine & Audit Log (`app/routers/requests.py`)
   ├── Recovery & Evidence Verification (`app/routers/recovery.py`)
   └── AI Vision Screening (`app/routers/vision.py`)
   │
   ▼
SQLite Database (`firstflush.db`) via SQLAlchemy Async + Alembic Migrations
```

## Scientific & Operational Guardrails

- **No Silent Zero Imputation:** Missing risk factors remain `None`, emit explicit `missing_data_warnings`, and proportionally re-normalize available factor weights.
- **Strict Concept Separation:** Predicted Risk, Completed Cleanup, Measured Collected Weight (`weight_is_measured`), and Partner-Accepted Recovery (`partner_accepted` gated by photo evidence + receipt reference) are separate database fields and workflows.
- **Human-in-the-Loop Dispatch:** RainClock outputs require explicit human confirmation (`human_approved: true`) and Admin/Analyst privileges to create persisted tasks.
- **Unexpected Rain Safety Lock:** When active or unexpected rain is flagged, active-drain cleaning recommendations are suspended and replaced with post-rainfall inspection tasks.
