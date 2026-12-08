from datetime import datetime, timedelta
from typing import List
import uuid

from fastapi import APIRouter, Depends
import httpx
from sqlalchemy import delete, desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.config import get_settings
from app.database import get_db, operational_lock
from app.models import AuditLog, ForecastData, MonitoringLocation, Observation, RainEvent, Request, RiskAssessment, User
from app.risk_engine import DRAINAGE_TYPE_BASELINE, calculate_risk
from app.routers.risk import DRAINAGE_CONDITION_SCORES, PLASTIC_ACCUMULATION_SCORES
from app.schemas import ForecastResponse, RainEventCreate, RainEventResponse
from app.time_utils import utc_now

router = APIRouter(prefix="/api/forecast", tags=["forecast"])
settings = get_settings()


@router.get("", response_model=List[ForecastResponse])
async def get_forecast(
    hours: int = 48,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    res = await db.execute(
        select(ForecastData)
        .order_by(ForecastData.forecast_time)
        .limit(hours)
    )
    return [ForecastResponse.model_validate(f) for f in res.scalars().all()]


@router.post("/sync-open-meteo")
async def sync_open_meteo(
    latitude: float = 19.0760,
    longitude: float = 72.8777,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Fetch live hourly observed + forecast precipitation from Open-Meteo.
    Falls back gracefully without faking live data if external API is unreachable.
    """
    url = f"{settings.OPEN_METEO_BASE_URL}/forecast"
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "hourly": "precipitation,precipitation_probability,temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code",
        "past_days": 1,
        "forecast_days": 2,
        "timezone": "UTC",
    }

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(url, params=params)
            resp.raise_for_status()
            payload = resp.json()
    except Exception as exc:
        return {
            "synced": False,
            "source": "demo-scenario",
            "message": f"Live Open-Meteo API unavailable ({type(exc).__name__}); preserving existing dataset.",
        }

    hourly = payload.get("hourly", {})
    times = hourly.get("time", [])
    precips = hourly.get("precipitation", [])
    probs = hourly.get("precipitation_probability", [])
    temps = hourly.get("temperature_2m", [])
    hums = hourly.get("relative_humidity_2m", [])
    winds = hourly.get("wind_speed_10m", [])
    codes = hourly.get("weather_code", [])

    if not times:
        return {"synced": False, "source": "demo-scenario", "message": "Open-Meteo returned empty hourly payload."}

    now = utc_now()
    await db.execute(delete(ForecastData))

    inserted = 0
    for idx, t_str in enumerate(times):
        t_dt = datetime.fromisoformat(t_str)
        data_kind = "observed" if t_dt <= now else "forecast"
        db.add(
            ForecastData(
                id=str(uuid.uuid4()),
                source="open-meteo",
                retrieval_timestamp=now,
                forecast_time=t_dt,
                latitude=latitude,
                longitude=longitude,
                precipitation_mm=precips[idx] if idx < len(precips) else None,
                precipitation_probability=probs[idx] if idx < len(probs) else None,
                temperature_c=temps[idx] if idx < len(temps) else None,
                humidity_pct=hums[idx] if idx < len(hums) else None,
                wind_speed_kmh=winds[idx] if idx < len(winds) else None,
                weather_code=codes[idx] if idx < len(codes) else None,
                data_kind=data_kind,
                is_demo_data=False,
            )
        )
        inserted += 1

    await db.commit()
    return {
        "synced": True,
        "source": "open-meteo",
        "records": inserted,
        "retrieval_timestamp": now.isoformat(),
    }


@router.get("/rain-events", response_model=List[RainEventResponse])
async def list_rain_events(
    limit: int = 20,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    res = await db.execute(select(RainEvent).order_by(desc(RainEvent.created_at)).limit(limit))
    return [RainEventResponse.model_validate(e) for e in res.scalars().all()]


@router.post("/rain-events", response_model=RainEventResponse, status_code=201)
async def create_rain_event(
    data: RainEventCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    event = RainEvent(id=str(uuid.uuid4()), created_by=current_user.id, **data.model_dump())
    db.add(event)
    await db.commit()
    await db.refresh(event)
    return RainEventResponse.model_validate(event)


@router.post("/unexpected-rainfall")
async def trigger_unexpected_rainfall(
    data: RainEventCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    async with operational_lock:
        return await _execute_unexpected_rainfall(data, db, current_user)


async def _execute_unexpected_rainfall(
    data: RainEventCreate,
    db: AsyncSession,
    current_user: User,
):
    """
    Unexpected Rainfall Operating Mode:
    1. Records observed unexpected rainfall event distinct from forecast.
    2. Reassesses risk across all 5 monitored locations under active rain.
    3. Flags historically vulnerable locations.
    4. Holds active preventive_cleaning interventions into safety_hold.
    5. Generates non-duplicated post_rainfall_inspection requests linked to the event.
    """
    event_id = str(uuid.uuid4())
    now = utc_now()
    intensity = data.intensity_mm_hr or 28.0
    total_mm = data.total_mm or round(intensity * 1.5, 1)

    active_cleaning = (
        await db.execute(
            select(Request)
            .where(Request.request_type == "preventive_cleaning")
            .where(Request.status.in_(["approved", "assigned", "in_progress"]))
        )
    ).scalars().all()
    for active_req in active_cleaning:
        prev_status = active_req.status
        hist = list(active_req.activity_history or [])
        hist.append({
            "action": "safety_hold_engaged",
            "by": current_user.full_name,
            "previous_status": prev_status,
            "rain_event_id": event_id,
            "at": now.isoformat(),
        })
        active_req.status = "safety_hold"
        active_req.activity_history = hist
        active_req.updated_at = now

    loc_res = await db.execute(
        select(MonitoringLocation)
        .where(MonitoringLocation.is_monitored == True)
        .order_by(MonitoringLocation.location_id)
    )
    monitored_locations = loc_res.scalars().all()

    reassessed = []
    vulnerable_ids = []
    created_requests = []

    for loc in monitored_locations:
        obs_res = await db.execute(
            select(Observation)
            .where(Observation.location_id == loc.id)
            .where(Observation.status == "submitted")
            .order_by(desc(Observation.observation_date))
            .limit(1)
        )
        latest_obs = obs_res.scalar_one_or_none()
        plastic_score = PLASTIC_ACCUMULATION_SCORES.get(latest_obs.plastic_accumulation) if latest_obs and latest_obs.plastic_accumulation else None
        drain_score = (
            DRAINAGE_CONDITION_SCORES.get(latest_obs.drainage_condition, 0.5)
            if latest_obs and latest_obs.drainage_condition
            else DRAINAGE_TYPE_BASELINE.get(loc.drainage_type or "", 0.5)
        )

        risk_res = calculate_risk(
            rainfall_intensity_mm_hr=intensity,
            antecedent_dry_days=8.0,
            historical_plastic_score=plastic_score,
            drainage_condition_score=drain_score,
            land_use=loc.land_use,
        )

        assessment = RiskAssessment(
            id=str(uuid.uuid4()),
            location_id=loc.id,
            assessment_date=now,
            rainfall_intensity_mm_hr=intensity,
            antecedent_dry_days=8.0,
            historical_plastic_score=plastic_score,
            drainage_condition_score=drain_score,
            land_use_score=risk_res["factor_contributions"]["land_use"]["raw_value"],
            total_risk_score=risk_res["total_risk_score"],
            risk_category=risk_res["risk_category"],
            factor_contributions=risk_res["factor_contributions"],
            missing_data_warnings=risk_res["missing_data_warnings"],
            data_sources={"rain_event_id": event_id, "mode": "unexpected_rainfall"},
            scenario_type="unexpected_rain",
            scoring_version=risk_res["scoring_version"],
        )
        db.add(assessment)

        is_vulnerable = (risk_res["total_risk_score"] or 0) >= 51 or (plastic_score or 0) >= 0.70
        reassessed.append({
            "location_id": loc.id,
            "code": loc.location_id,
            "name": loc.name,
            "risk_score": risk_res["total_risk_score"],
            "risk_category": risk_res["risk_category"],
            "historically_vulnerable": is_vulnerable,
            "active_drain_entry_blocked": True,
        })

        if is_vulnerable:
            vulnerable_ids.append(loc.id)
            existing_post = (
                await db.execute(
                    select(Request)
                    .where(Request.location_id == loc.id)
                    .where(Request.request_type == "post_rainfall_inspection")
                    .where(Request.status.notin_(["closed", "cancelled", "rejected"]))
                    .limit(1)
                )
            ).scalar_one_or_none()
            if existing_post is not None:
                created_requests.append({
                    "id": existing_post.id,
                    "request_number": existing_post.request_number,
                    "location_name": loc.name,
                    "priority": existing_post.priority,
                    "already_open": True,
                })
                continue

            req = Request(
                id=str(uuid.uuid4()),
                request_number=f"REQ-{now.strftime('%y%m%d%H%M')}-{uuid.uuid4().hex[:4].upper()}",
                location_id=loc.id,
                request_type="post_rainfall_inspection",
                title=f"Post-Rainfall Inspection: {loc.name}",
                description=(
                    f"Auto-generated from unexpected rainfall event ({intensity} mm/hr). "
                    f"Active-drain manual cleaning suspended during flow; perform safe post-rain inspection & recovery once flow recedes."
                ),
                priority="critical" if risk_res["risk_category"] == "critical" else "high",
                source_event_id=event_id,
                created_by=current_user.id,
                status="submitted",
                activity_history=[
                    {
                        "action": "auto_generated_unexpected_rain",
                        "by": current_user.full_name,
                        "rain_event_id": event_id,
                        "at": now.isoformat(),
                    }
                ],
            )
            db.add(req)
            created_requests.append({
                "id": req.id,
                "request_number": req.request_number,
                "location_name": loc.name,
                "priority": req.priority,
            })

    event = RainEvent(
        id=event_id,
        event_type="unexpected",
        title=data.title or f"Unexpected Rainfall Pulse ({intensity} mm/hr)",
        start_time=data.start_time,
        end_time=data.end_time or (data.start_time + timedelta(hours=2)),
        intensity_mm_hr=intensity,
        total_mm=total_mm,
        was_forecast=False,
        forecast_deviation_mm=data.forecast_deviation_mm if data.forecast_deviation_mm is not None else total_mm,
        affected_location_ids=vulnerable_ids,
        is_simulated_trigger=data.is_simulated_trigger,
        notes=data.notes or "Unexpected observed rainfall triggered post-rainfall inspection protocol.",
        created_by=current_user.id,
    )
    db.add(event)
    db.add(
        AuditLog(
            id=str(uuid.uuid4()),
            user_id=current_user.id,
            action="unexpected_rainfall_triggered",
            entity_type="rain_event",
            entity_id=event_id,
            details={"intensity_mm_hr": intensity, "requests_generated": len(created_requests)},
        )
    )
    await db.commit()
    await db.refresh(event)

    return {
        "event": RainEventResponse.model_validate(event),
        "safety_protocol": "ACTIVE_DRAIN_ENTRY_SUSPENDED: No in-drain cleaning recommendations issued during active runoff.",
        "reassessed_locations": reassessed,
        "generated_requests": created_requests,
    }
