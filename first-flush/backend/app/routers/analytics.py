from fastapi import APIRouter, Depends
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.database import get_db
from app.models import (
    ForecastData,
    MonitoringLocation,
    Observation,
    RainEvent,
    RecoveryRecord,
    Request,
    RiskAssessment,
    User,
)

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/summary")
async def get_summary(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    obs_res = await db.execute(select(Observation).order_by(desc(Observation.observation_date)))
    observations = obs_res.scalars().all()

    loc_res = await db.execute(select(MonitoringLocation).order_by(MonitoringLocation.location_id))
    locations = loc_res.scalars().all()
    monitored_locations = [l for l in locations if l.is_monitored]

    req_res = await db.execute(select(Request).order_by(desc(Request.created_at)))
    requests = req_res.scalars().all()

    rec_res = await db.execute(select(RecoveryRecord).order_by(desc(RecoveryRecord.collection_date)))
    recoveries = rec_res.scalars().all()

    forecast_res = await db.execute(select(ForecastData).order_by(desc(ForecastData.retrieval_timestamp)).limit(1))
    latest_forecast = forecast_res.scalar_one_or_none()

    rain_events_res = await db.execute(select(func.count(RainEvent.id)))
    rain_events_count = rain_events_res.scalar() or 0

    total_observations = len(observations)
    submitted_observations = sum(1 for o in observations if o.status == "submitted")
    total_cleanups = sum(1 for o in observations if o.cleaning_performed)
    measured_weight_obs = sum((o.measured_weight_kg or 0.0) for o in observations if o.weight_is_measured)

    verified_recoveries = [r for r in recoveries if r.verification_status == "verified"]
    verified_weight_kg = sum((r.measured_weight_kg or 0.0) for r in verified_recoveries if r.weight_is_verified)
    partner_accepted_count = sum(1 for r in recoveries if r.partner_accepted)
    partner_accepted_kg = sum((r.measured_weight_kg or 0.0) for r in recoveries if r.partner_accepted)

    pending_statuses = {"draft", "submitted", "under_review", "approved", "assigned", "in_progress", "evidence_pending"}
    pending_requests = sum(1 for r in requests if r.status in pending_statuses)
    completed_requests = sum(1 for r in requests if r.status in {"verified", "closed"})
    completion_rate = round((completed_requests / len(requests)) * 100, 1) if requests else 0.0

    # Latest risk assessment per monitored location
    risk_dist = {"low": 0, "moderate": 0, "high": 0, "critical": 0, "unassessed": 0}
    sites_with_missing_data = 0
    for loc in monitored_locations:
        r_res = await db.execute(
            select(RiskAssessment)
            .where(RiskAssessment.location_id == loc.id)
            .order_by(desc(RiskAssessment.assessment_date))
            .limit(1)
        )
        r = r_res.scalar_one_or_none()
        if not r or not r.risk_category:
            risk_dist["unassessed"] += 1
        elif r.risk_category in risk_dist:
            risk_dist[r.risk_category] += 1
        if r and r.missing_data_warnings:
            sites_with_missing_data += 1

    # Inspections per monitoring location
    loc_name_map = {l.id: l.name for l in locations}
    loc_code_map = {l.id: l.location_id for l in locations}
    inspections_per_location = []
    for loc in monitored_locations:
        loc_obs = [o for o in observations if o.location_id == loc.id]
        loc_weight = sum((o.measured_weight_kg or 0.0) for o in loc_obs if o.weight_is_measured)
        inspections_per_location.append({
            "location_id": loc.id,
            "code": loc.location_id,
            "name": loc.name,
            "observations": len(loc_obs),
            "cleanups": sum(1 for o in loc_obs if o.cleaning_performed),
            "measured_weight_kg": round(loc_weight, 2),
        })

    recent_list = [
        {
            "id": o.id,
            "location_id": o.location_id,
            "location_code": loc_code_map.get(o.location_id, o.location_id),
            "location_name": loc_name_map.get(o.location_id, o.location_id),
            "date": o.observation_date.isoformat() if o.observation_date else None,
            "status": o.status,
            "plastic_accumulation": o.plastic_accumulation,
            "weight_kg": o.measured_weight_kg if o.weight_is_measured else None,
            "weight_is_measured": o.weight_is_measured,
        }
        for o in observations[:8]
    ]

    return {
        "total_observations": total_observations,
        "submitted_observations": submitted_observations,
        "total_cleanups": total_cleanups,
        "total_weight_kg": round(measured_weight_obs, 2),
        "verified_weight_kg": round(verified_weight_kg, 2),
        "partner_accepted_kg": round(partner_accepted_kg, 2),
        "partner_accepted_count": partner_accepted_count,
        "total_requests": len(requests),
        "pending_requests": pending_requests,
        "completed_requests": completed_requests,
        "task_completion_rate_pct": completion_rate,
        "active_locations": len(monitored_locations),
        "supporting_nodes": len(locations) - len(monitored_locations),
        "verified_recoveries": len(verified_recoveries),
        "unverified_recoveries": len(recoveries) - len(verified_recoveries),
        "rain_events_count": rain_events_count,
        "sites_with_missing_data": sites_with_missing_data,
        "risk_distribution": risk_dist,
        "inspections_per_location": inspections_per_location,
        "recent_observations": recent_list,
        "data_freshness": {
            "latest_observation_at": observations[0].observation_date.isoformat() if observations else None,
            "forecast_source": latest_forecast.source if latest_forecast else "none",
            "forecast_is_demo": latest_forecast.is_demo_data if latest_forecast else True,
            "forecast_retrieved_at": latest_forecast.retrieval_timestamp.isoformat() if latest_forecast else None,
        },
        "provenance_note": (
            "Metrics reflect persisted database records. Demo scenario forecasts and illustrative risk scores "
            "are explicitly separated from verified field weights and partner receipts."
        ),
    }
