from datetime import datetime
import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user, require_role
from app.database import get_db
from app.models import AuditLog, MonitoringLocation, Request, RiskAssessment, User
from app.rainclock import schedule_interventions
from app.schemas import RainClockDispatchInput, RainClockInput

router = APIRouter(prefix="/api/rainclock", tags=["rainclock"])


@router.post("/plan")
async def compute_plan(
    data: RainClockInput,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    loc_res = await db.execute(
        select(MonitoringLocation)
        .where(MonitoringLocation.is_monitored == True)
        .order_by(MonitoringLocation.location_id)
    )
    locations = loc_res.scalars().all()

    overrides_map = {}
    if data.location_overrides:
        overrides_map = {item.get("location_id"): item for item in data.location_overrides if item.get("location_id")}

    location_inputs = []
    for loc in locations:
        risk_res = await db.execute(
            select(RiskAssessment)
            .where(RiskAssessment.location_id == loc.id)
            .order_by(desc(RiskAssessment.assessment_date))
            .limit(1)
        )
        risk = risk_res.scalar_one_or_none()

        entry = {
            "id": loc.id,
            "location_id": loc.location_id,
            "name": loc.name,
            "risk_score": risk.total_risk_score if (risk and risk.total_risk_score is not None) else 50.0,
            "risk_category": risk.risk_category if (risk and risk.risk_category) else "moderate",
            "is_accessible": loc.is_accessible,
            "accessibility_note": loc.accessibility_note,
            "travel_time_from_depot_min": loc.travel_time_from_depot_min,
            "latitude": loc.latitude,
            "longitude": loc.longitude,
        }
        if loc.location_id in overrides_map:
            entry.update(overrides_map[loc.location_id])
        location_inputs.append(entry)

    return schedule_interventions(
        locations=location_inputs,
        rainfall_start=data.rainfall_start_time,
        num_teams=data.num_teams,
        inspection_duration_min=data.inspection_duration_min,
        cleaning_duration_min=data.cleaning_duration_min,
        travel_time_min=data.travel_time_min,
        rainfall_active=data.rainfall_active,
    )


@router.post("/dispatch")
async def dispatch_approved_plan(
    data: RainClockDispatchInput,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "analyst")),
):
    if not data.human_approved:
        raise HTTPException(
            status_code=400,
            detail="Human approval confirmation is required before dispatching field tasks.",
        )

    created_requests = []
    now = datetime.utcnow()
    for item in data.assignments:
        loc_db_id = item.get("location_db_id")
        if not loc_db_id:
            continue
        req = Request(
            id=str(uuid.uuid4()),
            request_number=f"REQ-{now.strftime('%y%m%d%H%M')}-{uuid.uuid4().hex[:4].upper()}",
            location_id=loc_db_id,
            request_type="preventive_cleaning",
            title=f"RainClock Approved Dispatch: {item.get('location_name', loc_db_id)}",
            description=(
                f"Dispatched to {item.get('team_id', 'Field Team')} after human approval. "
                f"Window: {item.get('start_time')} to {item.get('end_time')}. "
                f"{data.approval_note or ''}"
            ).strip(),
            priority="critical" if item.get("risk_category") == "critical" else "high",
            created_by=current_user.id,
            status="approved",
            activity_history=[
                {
                    "action": "rainclock_dispatch_approved",
                    "by": current_user.full_name,
                    "team": item.get("team_id"),
                    "at": now.isoformat(),
                }
            ],
        )
        db.add(req)
        created_requests.append(req.request_number)

    db.add(
        AuditLog(
            id=str(uuid.uuid4()),
            user_id=current_user.id,
            action="rainclock_plan_dispatched",
            entity_type="rainclock",
            entity_id=",".join(created_requests),
            details={"count": len(created_requests), "note": data.approval_note},
        )
    )
    await db.commit()
    return {"dispatched_count": len(created_requests), "request_numbers": created_requests}
