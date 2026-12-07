from contextlib import asynccontextmanager
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select

from app.config import get_settings
from app.database import async_session, close_all_demo_engines, init_db
from app.models import User
from app.routers import (
    analytics,
    auth,
    demo,
    forecast,
    locations,
    observations,
    rainclock,
    recovery,
    requests,
    risk,
    vision,
)
from app.seed import (
    get_seed_forecasts,
    get_seed_locations,
    get_seed_observations,
    get_seed_rain_events,
    get_seed_recovery,
    get_seed_requests,
    get_seed_risk_assessments,
    get_seed_users,
)

settings = get_settings()


async def seed_initial_data():
    async with async_session() as db:
        result = await db.execute(select(User))
        if result.scalars().first():
            return

        users = get_seed_users()
        for u in users:
            db.add(u)
        await db.flush()

        for loc in get_seed_locations():
            db.add(loc)
        await db.flush()

        admin = next(u for u in users if u.role == "admin")
        operator = next(u for u in users if u.role == "field_operator")
        analyst = next(u for u in users if u.role == "analyst")

        for obs in get_seed_observations(operator.id):
            db.add(obs)
        for ra in get_seed_risk_assessments():
            db.add(ra)
        for f in get_seed_forecasts():
            db.add(f)
        for re_ev in get_seed_rain_events(analyst.id):
            db.add(re_ev)
        for req in get_seed_requests(admin.id, operator.id, analyst.id):
            db.add(req)
        for rec in get_seed_recovery(operator.id, analyst.id):
            db.add(rec)

        await db.commit()


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    await seed_initial_data()
    yield
    await close_all_demo_engines()


app = FastAPI(
    title="Predicting the First Flush API",
    description="Adaptive AI-Assisted Coastal Plastic Intelligence Platform — Nxt Step Innovators",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

app.include_router(auth.router)
app.include_router(demo.router)
app.include_router(locations.router)
app.include_router(observations.router)
app.include_router(risk.router)
app.include_router(rainclock.router)
app.include_router(requests.router)
app.include_router(recovery.router)
app.include_router(forecast.router)
app.include_router(analytics.router)
app.include_router(vision.router)


@app.get("/api/health")
async def health():
    return {"status": "healthy", "version": "1.0.0", "environment": settings.ENVIRONMENT}
