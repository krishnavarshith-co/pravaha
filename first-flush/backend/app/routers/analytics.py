from fastapi import APIRouter, Depends
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.database import get_db
from app.models import (
    AuditLog,
    DemoSessionState,
    ForecastData,
    MonitoringLocation,
    Observation,
    RainEvent,
    RecoveryRecord,
    Request,
    RiskAssessment,
    User,
)
from app.rainclock import schedule_interventions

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

    forecast_all_res = await db.execute(select(ForecastData).order_by(ForecastData.forecast_time))
    forecast_points = forecast_all_res.scalars().all()
    latest_forecast = max(forecast_points, key=lambda f: f.retrieval_timestamp, default=None)

    rain_events_res = await db.execute(select(func.count(RainEvent.id)))
    rain_events_count = rain_events_res.scalar() or 0

    audit_res = await db.execute(select(AuditLog).order_by(desc(AuditLog.timestamp)).limit(15))
    audit_entries = audit_res.scalars().all()

    demo_state = None
    if getattr(current_user, "is_demo", False):
        demo_state = await db.get(DemoSessionState, "active")

    total_observations = len(observations)
    submitted_observations = sum(1 for o in observations if o.status == "submitted")
    total_cleanups = sum(1 for o in observations if o.cleaning_performed)
    measured_weight_obs = sum((o.measured_weight_kg or 0.0) for o in observations if o.weight_is_measured)

    verified_recoveries = [r for r in recoveries if r.verification_status == "verified"]
    verified_weight_kg = sum((r.measured_weight_kg or 0.0) for r in verified_recoveries if r.weight_is_verified)
    partner_accepted_count = sum(1 for r in recoveries if r.partner_accepted)
    partner_accepted_kg = sum((r.measured_weight_kg or 0.0) for r in recoveries if r.partner_accepted)

    pending_statuses = {"draft", "submitted", "under_review", "approved", "assigned", "in_progress", "safety_hold", "evidence_pending"}
    pending_requests = sum(1 for r in requests if r.status in pending_statuses)
    completed_requests = sum(1 for r in requests if r.status in {"verified", "closed"})
    completion_rate = round((completed_requests / len(requests)) * 100, 1) if requests else 0.0

    # Latest risk assessment per monitored location
    risk_dist = {"low": 0, "moderate": 0, "high": 0, "critical": 0, "unassessed": 0}
    sites_with_missing_data = 0
    rainclock_loc_inputs = []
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
        rainclock_loc_inputs.append({
            "id": loc.id,
            "location_id": loc.location_id,
            "name": loc.name,
            "risk_score": r.total_risk_score if (r and r.total_risk_score is not None) else 50.0,
            "risk_category": r.risk_category if (r and r.risk_category) else "moderate",
            "is_accessible": loc.is_accessible,
            "accessibility_note": loc.accessibility_note,
            "travel_time_from_depot_min": loc.travel_time_from_depot_min,
        })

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

    # Request completion breakdown by stage
    status_order = [
        "draft",
        "submitted",
        "under_review",
        "approved",
        "assigned",
        "in_progress",
        "safety_hold",
        "evidence_pending",
        "verified",
        "closed",
    ]
    status_counts = {}
    for req in requests:
        status_counts[req.status] = status_counts.get(req.status, 0) + 1
    request_status_breakdown = [
        {"status": st, "label": st.replace("_", " ").title(), "count": status_counts[st]}
        for st in status_order
        if status_counts.get(st, 0) > 0
    ]

    # Before & after inspection comparison aggregates
    with_before = sum(1 for o in observations if bool(o.before_photo_url))
    with_after = sum(1 for o in observations if bool(o.after_photo_url))
    with_both = sum(1 for o in observations if bool(o.before_photo_url) and bool(o.after_photo_url))
    blockages = [o.blockage_percentage for o in observations if o.blockage_percentage is not None]
    avg_blockage = round(sum(blockages) / len(blockages), 1) if blockages else 0.0

    # RainClock feasibility snapshot derived from actual DB state + scenario window
    from datetime import timedelta
    from app.time_utils import utc_now
    lead_hours = float(demo_state.forecast_lead_hours) if demo_state and demo_state.forecast_lead_hours is not None else 3.5
    lockout_active = bool(demo_state.safety_lockout_active) if demo_state else False
    rc_plan = schedule_interventions(
        locations=rainclock_loc_inputs,
        rainfall_start=utc_now() + timedelta(hours=max(lead_hours, 0.0)),
        num_teams=2,
        inspection_duration_min=25,
        cleaning_duration_min=55,
        travel_time_min=20,
        rainfall_active=lockout_active,
    )
    feasible_tasks = sum(len(team["tasks"]) for team in rc_plan.get("assignments", []))

    hourly_rainfall = [
        {
            "forecast_time": f.forecast_time.isoformat() if f.forecast_time else None,
            "precipitation_mm": f.precipitation_mm or 0.0,
            "data_kind": f.data_kind,
            "source": f.source,
        }
        for f in forecast_points[:32]
    ]

    recovery_traceability = [
        {
            "id": r.id,
            "recovery_number": r.recovery_number,
            "location_id": r.location_id,
            "location_code": loc_code_map.get(r.location_id, r.location_id),
            "location_name": loc_name_map.get(r.location_id, r.location_id),
            "measured_weight_kg": round(r.measured_weight_kg or 0.0, 2),
            "photo_count": len(r.photo_evidence_urls or []),
            "verification_status": r.verification_status,
            "weight_is_verified": bool(r.weight_is_verified),
            "partner_accepted": bool(r.partner_accepted),
            "transfer_destination": r.transfer_destination,
            "receipt_reference": r.receipt_reference,
            "collection_date": r.collection_date.isoformat() if r.collection_date else None,
        }
        for r in recoveries
    ]

    audit_trail = [
        {
            "id": a.id,
            "action": a.action,
            "entity_type": a.entity_type,
            "entity_id": a.entity_id,
            "details": a.details,
            "timestamp": a.timestamp.isoformat() if a.timestamp else None,
        }
        for a in audit_entries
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
        "hourly_rainfall": hourly_rainfall,
        "request_status_breakdown": request_status_breakdown,
        "before_after_comparison": {
            "total_observations": total_observations,
            "with_before_photo": with_before,
            "with_after_photo": with_after,
            "with_both_photos": with_both,
            "cleanup_completed": total_cleanups,
            "average_blockage_pct": avg_blockage,
        },
        "rainclock_feasibility": {
            "feasible_count": feasible_tasks,
            "deferred_count": len(rc_plan.get("unassigned", [])),
            "usable_window_minutes": rc_plan.get("usable_window_minutes", 0.0),
            "safety_buffer_minutes": rc_plan.get("safety_buffer_minutes", 15),
            "safety_lockout_active": lockout_active,
            "comparison": rc_plan.get("comparison", {}),
        },
        "recovery_traceability": recovery_traceability,
        "audit_trail": audit_trail,
        "is_demo_session": bool(getattr(current_user, "is_demo", False)),
        "demo_scenario_key": demo_state.scenario_key if demo_state else None,
        "safety_lockout_active": lockout_active,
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
