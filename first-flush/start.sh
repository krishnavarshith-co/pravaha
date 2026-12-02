#!/usr/bin/env bash
set -e

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"

cleanup() {
  echo ""
  echo "Stopping local servers..."
  kill "${BACKEND_PID:-0}" "${FRONTEND_PID:-0}" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "Starting First Flush Backend (http://127.0.0.1:8000)..."
(
  cd "$ROOT_DIR/backend"
  source venv/bin/activate
  uvicorn main:app --host 127.0.0.1 --port 8000
) &
BACKEND_PID=$!

echo "Starting First Flush Frontend (http://localhost:3000)..."
(
  cd "$ROOT_DIR/frontend"
  npm run start -- -p 3000
) &
FRONTEND_PID=$!

echo ""
echo "Localhost running:"
echo "  Frontend: http://localhost:3000"
echo "  Backend:  http://localhost:8000 (Docs: http://localhost:8000/docs)"
echo "Press Ctrl+C to stop both servers."

wait
