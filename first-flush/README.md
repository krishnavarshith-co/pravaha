# PRAVAHA (`first-flush`) — Application Workspace

**"Intelligence in Every Drop. — Predict the Storm. Protect the Coast."**  
Scientific project: **Predicting the First Flush** · IIT Bombay Techfest InnovateX

This directory contains the Next.js frontend ([frontend/](frontend/)) and FastAPI backend ([backend/](backend/)).

- For full system documentation, architecture diagrams, risk/RainClock mathematical formulations, API specifications, interactive demo instructions, security architecture, screenshots, and deployment guides, see the repository root **[README.md](../README.md)** and **[docs/](../docs/)**.

---

## Quick Local Run

```bash
# 1. Start Backend (http://127.0.0.1:8000)
cd backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
uvicorn main:app --host 127.0.0.1 --port 8000

# 2. Start Frontend (http://localhost:3000) in a second terminal
cd ../frontend
npm install
cp .env.example .env.local
# Ensure BACKEND_JWT_SECRET matches backend SECRET_KEY
npm run dev
```

Or run prebuilt production servers together with `./start.sh`. Open `http://localhost:3000/sign-in` and use **Launch Presentation Demo →** to open an isolated demonstration session without exposing production credentials.

## Verification Commands

```bash
cd backend && ./venv/bin/pytest -v
cd frontend && npx tsc --noEmit && npx eslint src && npm run build
cd frontend && npx playwright test --project=desktop-chrome --project=desktop-webkit
```
