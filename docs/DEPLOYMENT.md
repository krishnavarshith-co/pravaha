# Local Development & Deployment Guide — PRAVAHA

All build, migration, environment, and deployment procedures below have been verified directly against `first-flush/backend` and `first-flush/frontend`.

---

## 1. Prerequisites & Verified Runtimes

- **Node.js & npm:** Next.js `16.4.6` / React `19.3.0` (`package.json`)
- **Python:** FastAPI `0.165.0`, SQLAlchemy `>=2.0.30`, Pydantic v2 (`requirements.txt`; verified locally on Python `3.15.2`, compatible with Python `3.11+`)
- **SQLite (`aiosqlite`):** File-backed SQLite database (no external Postgres server required in current `requirements.txt`)
- **Playwright (optional, for browser tests):** `@playwright/test ^1.65.1` (WebKit & Chromium projects in `playwright.config.ts`)

---

## 2. Local Development Setup

### Step 1: Clone & Backend Setup (`first-flush/backend`)

```bash
git clone https://github.com/krishnavarshith21-co/pravaha.git
cd pravaha/first-flush/backend

python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

cp .env.example .env
# Edit .env and replace SECRET_KEY before non-local deployment

alembic upgrade head
uvicorn main:app --host 127.0.0.1 --port 8000
```

> On startup, `main.py` runs `init_db()` and `seed_initial_data()` idempotently, creating initial tables (`firstflush.db` by default) and `uploads/`.

### Step 2: Frontend Setup (`first-flush/frontend`)

In a second terminal:

```bash
cd first-flush/frontend
npm install
cp .env.example .env.local
```

Ensure `first-flush/frontend/.env.local` sets the same JWT secret as the backend `SECRET_KEY`:

```dotenv
NEXT_PUBLIC_APP_NAME="Predicting the First Flush"
BACKEND_URL=http://127.0.0.1:8000
BACKEND_JWT_SECRET=replace-with-same-secret-as-backend
ENVIRONMENT=development
```

Start the development server:

```bash
npm run dev
```

Open `http://localhost:3000` (or `http://localhost:3000/sign-in` to launch the isolated Presentation Demo).

### Production Build Preview & Unified Local Launcher

From `first-flush/frontend`:

```bash
npx tsc --noEmit
npm run lint
npm run build   # Executes next build --webpack
npm run start
```

> All fonts (`Instrument Sans`, `Inter`, `Bodoni Moda`, `Newsreader`, `Manrope`, `Hanken Grotesk`, `IBM Plex Mono`, `Geist`, `Noto Sans Devanagari`) are self-hosted in `first-flush/frontend/src/app/fonts/` with OFL license files—offline builds do not require Google Fonts network access.

Alternatively, once `venv` and `.next` production build exist, launch both backend (`8000`) and frontend (`3000`) together via:

```bash
./first-flush/start.sh
```

---

## 3. Environment Configuration Reference

### Backend Variables (`first-flush/backend/app/config.py`)

| Variable | Required | Default / Example Placeholder | Behavior When Unset / Notes |
| --- | :---: | --- | --- |
| `ENVIRONMENT` | Yes (prod) | `production` (`development` locally) | Enables `Secure` flag on session cookies when set to `production`. |
| `SECRET_KEY` | **Yes (prod)** | `<64-char-hex-secret>` (`openssl rand -hex 32`) | Local dev fallback exists only for local dev; **must** be rotated in production. Matches `BACKEND_JWT_SECRET` on frontend. |
| `DATABASE_URL` | Optional | `sqlite+aiosqlite:///./firstflush.db` (or `sqlite+aiosqlite:////var/data/firstflush.db` with Render Disk) | Defaults to `./firstflush.db`. Per-session demo DBs are created in `<db_dir>/demo_sessions/`. |
| `UPLOAD_DIR` | Optional | `./uploads` (or `/var/data/uploads`) | Stores uploaded inspection and recovery evidence images cleanly inside `UPLOAD_DIR/[demo/<sid>/]`. |
| `ALLOWED_ORIGINS` | **Yes (prod)** | `https://pravahaaii.vercel.app` | Comma-separated CORS origins (no quotes or trailing slashes). Defaults to `http://localhost:3000,http://127.0.0.1:3000`. |
| `ALGORITHM` | Optional | `HS256` | JWT signing algorithm. |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Optional | `1440` | Token and cookie lifetime in minutes (`24h`). |
| `OPEN_METEO_BASE_URL` | Optional | `https://api.open-meteo.com/v1` | Weather API host for `/api/forecast/sync-open-meteo`. |
| `GEMINI_API_KEY` | Optional | *(empty)* | Enables Gemini (`gemini-2.5-flash`) photo screening when set. |
| `OPENAI_API_KEY` | Optional | *(empty)* | Fallback OpenAI (`gpt-4o-mini`) photo screening when `GEMINI_API_KEY` is empty. **Without either key, `/api/vision` returns `unavailable` and preserves manual inspection.** |

### Frontend Variables (`first-flush/frontend/.env.example`, `proxy.ts`, `server-backend.ts`)

| Variable | Required | Example Value | Behavior / Notes |
| --- | :---: | --- | --- |
| `BACKEND_URL` | **Yes (prod)** | `https://<service>.onrender.com` | Server-side API target used by Next.js `/api/auth/*`, `/api/backend/*`, and `/api/uploads/*`. Stripped of quotes/trailing slashes automatically; defaults to `http://127.0.0.1:8000` locally. |
| `BACKEND_JWT_SECRET` | **Yes (prod)** | `<same-secret-as-backend-SECRET_KEY>` | Used in [src/proxy.ts](../first-flush/frontend/src/proxy.ts) via `jose` to validate `ff_session` before protected SSR routes render. |
| `NEXT_PUBLIC_APP_NAME` | Optional | `"Predicting the First Flush"` | Display title fallback. |
| `ENABLE_SANDBOX_DEMO_ACCOUNTS` | Optional | `"false"` | Keeps legacy `@firstflush.demo` email login blocked in production (`login/route.ts`); isolated `/api/demo/start` remains enabled cleanly. |

> **Never commit `.env`, `.env.local`, `firstflush.db`, or `demo_sessions/*.db` files.** All are excluded via [.gitignore](../.gitignore).

---

## 4. Verified Production Deployment (Render + Vercel)

PRAVAHA is configured for split hosting:

### Backend Hosting on Render (`first-flush/backend`)

- **Root Directory:** `first-flush/backend`
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `uvicorn main:app --host 0.0.0.0 --port $PORT`
- **Health Check Path:** `/api/health` (returns `200 OK` JSON `{status, version, environment}`)
- **Persistence Recommendation:** Render's default container filesystem is ephemeral across restarts/deploys. Attach a Render **Persistent Disk** mounted at `/var/data` and set `DATABASE_URL=sqlite+aiosqlite:////var/data/firstflush.db` and `UPLOAD_DIR=/var/data/uploads` if long-term persistence across deploys is required.
- **Cold-Start Handling:** On Render free-tier web services that sleep when idle, initial requests may take `20–50s`. Frontend proxy handlers (`server-backend.ts`, `maxDuration = 60`, plus `/sign-in` health wake-up ping) tolerate cold starts cleanly.

### Frontend Hosting on Vercel (`first-flush/frontend`)

- **Root Directory:** `first-flush/frontend`
- **Framework Preset:** Next.js (`next build --webpack`)
- **Required Environment Variables (case-sensitive):**
  - `BACKEND_URL` -> exact Render HTTPS origin (`https://<service>.onrender.com`, no trailing slash)
  - `BACKEND_JWT_SECRET` -> exact match to Render `SECRET_KEY`
- **Post-Deploy Verification:**
  1. Confirm `GET https://<render-host>/api/health` returns `{"status":"healthy",...}`.
  2. Ensure Render's `ALLOWED_ORIGINS` includes the deployed Vercel origin (`https://<app>.vercel.app`).
  3. Open `<vercel-url>/sign-in` and verify **Launch Presentation Demo →** initializes an isolated workspace and opens `/dashboard`.
