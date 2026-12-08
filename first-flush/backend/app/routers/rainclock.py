from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import json
from typing import Any
import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.exc import IntegrityError
from jose import JWTError, jwt
from app.config import get_settings

from app.auth import get_current_user, require_role
from app.database import get_db, operational_lock
from app.models import AuditLog, DemoSessionState, MonitoringLocation, Request, RiskAssessment, User, RainEvent
from app.rainclock import schedule_interventions
from app.schemas import RainClockDispatchInput, RainClockInput
from app.time_utils import utc_now

router = APIRouter(prefix="/api/rainclock", tags=["rainclock"])
_dispatch_lock = operational_lock

def _plan_key() -> bytes:
    # Domain separation: a planning token must never authenticate as a session JWT.
    return hmac.new(get_settings().SECRET_KEY.encode(), b"pravaha/rainclock/plan/v1", hashlib.sha256).digest()


def _normalize_hash_value(value: Any) -> Any:
    """Normalize integer-valued floats so browser JSON.stringify (.0 elision) matches server hashes."""
    if isinstance(value, dict):
        return {k: _normalize_hash_value(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_normalize_hash_value(v) for v in value]
    if isinstance(value, float) and value.is_integer():
        return int(value)
    return value


def _task_hash(tasks: list[dict]) -> str:
    normalized = _normalize_hash_value(tasks)
    return hashlib.sha256(json.dumps(normalized, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def _utc(value: str) -> datetime:
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    return parsed.astimezone(timezone.utc).replace(tzinfo=None) if parsed.tzinfo else parsed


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

        base_depot_travel = loc.travel_time_from_depot_min
        if base_depot_travel is not None and data.travel_time_min != 20:
            base_depot_travel = max(5, round(base_depot_travel * data.travel_time_min / 20))

        entry = {
            "id": loc.id,
            "location_id": loc.location_id,
            "name": loc.name,
            "risk_score": risk.total_risk_score if (risk and risk.total_risk_score is not None) else 50.0,
            "risk_category": risk.risk_category if (risk and risk.risk_category) else "moderate",
            "is_accessible": loc.is_accessible,
            "accessibility_note": loc.accessibility_note,
            "travel_time_from_depot_min": base_depot_travel,
            "latitude": loc.latitude,
            "longitude": loc.longitude,
        }
        if loc.location_id in overrides_map:
            entry.update(overrides_map[loc.location_id])
        location_inputs.append(entry)

    effective_rainfall_active = data.rainfall_active
    safety_lockout_active = False
    if getattr(current_user, "is_demo", False):
        demo_state = await db.get(DemoSessionState, "active")
        if demo_state and demo_state.safety_lockout_active:
            effective_rainfall_active = True
            safety_lockout_active = True

    plan = schedule_interventions(
        locations=location_inputs,
        rainfall_start=data.rainfall_start_time,
        num_teams=data.num_teams,
        inspection_duration_min=data.inspection_duration_min,
        cleaning_duration_min=data.cleaning_duration_min,
        travel_time_min=data.travel_time_min,
        rainfall_active=effective_rainfall_active,
    )
    if safety_lockout_active:
        plan["safety_lockout_active"] = True
        plan["warnings"] = [
            "Safety lockout active due to unexpected coastal rainfall (34 mm/hr). Supervisor clearance required before resuming in-drain dispatch."
        ] + list(plan.get("warnings") or [])
    tasks = [task for team in plan["assignments"] for task in team["tasks"]]
    settings = get_settings()
    now = datetime.now(timezone.utc)
    plan["plan_token"] = jwt.encode({
        "purpose": "rainclock_dispatch", "sub": current_user.id,
        "jti": str(uuid.uuid4()), "exp": now + timedelta(minutes=10),
        "task_hash": _task_hash(tasks), "rainfall_active": effective_rainfall_active,
        "rainfall_start": data.rainfall_start_time.isoformat(),
        "safety_buffer_minutes": plan["safety_buffer_minutes"],
    }, _plan_key(), algorithm=settings.ALGORITHM)
    return plan



@router.post("/dispatch")
async def dispatch_approved_plan(
    data: RainClockDispatchInput,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "analyst")),
):
    # Serialize crew-reservation checks and commits within this local service process.
    async with _dispatch_lock:
        return await _dispatch_plan(data, db, current_user)


async def _dispatch_plan(data: RainClockDispatchInput, db: AsyncSession, current_user: User):
    if getattr(current_user, "is_demo", False):
        demo_state = await db.get(DemoSessionState, "active")
        if demo_state and demo_state.safety_lockout_active:
            raise HTTPException(
                status_code=409,
                detail="Safety lockout is active due to unexpected coastal rainfall. Complete supervisor clearance first.",
            )

    if not data.human_approved:
        raise HTTPException(
            status_code=400,
            detail="Human approval confirmation is required before dispatching field tasks.",
        )

    settings = get_settings()
    try:
        claims = jwt.decode(data.plan_token or "", _plan_key(), algorithms=[settings.ALGORITHM])
    except JWTError:
        raise HTTPException(400, "Recompute the plan before dispatch: approval token is missing, invalid, or expired.")
    if claims.get("purpose") != "rainclock_dispatch" or claims.get("sub") != current_user.id:
        raise HTTPException(403, "This plan was not computed for the approving account.")
    if claims.get("task_hash") != _task_hash(data.assignments):
        raise HTTPException(400, "Assignments differ from the server-computed plan. Recompute before approval.")
    if claims.get("rainfall_active") or not data.assignments:
        raise HTTPException(400, "No safe pre-rain assignments are available for dispatch.")

    now = utc_now()
    audit_id = str(uuid.uuid5(uuid.NAMESPACE_URL, "pravaha:rainclock:" + claims["jti"]))
    if await db.get(AuditLog, audit_id):
        raise HTTPException(409, "This plan has already been dispatched.")
    rain = await db.execute(select(RainEvent).where(
        RainEvent.is_simulated_trigger == False,
        RainEvent.start_time <= now,
        (RainEvent.end_time == None) | (RainEvent.end_time > now),
    ).limit(1))
    if rain.scalar_one_or_none():
        raise HTTPException(409, "Observed rainfall is active. Pre-rain dispatch is blocked.")

    deadline = _utc(claims["rainfall_start"]) - timedelta(minutes=claims["safety_buffer_minutes"])
    intervals: dict[str, list[tuple[datetime, datetime]]] = {}
    seen_locations = set()
    for task in data.assignments:
        start, end = _utc(task["start_time"]), _utc(task["end_time"])
        if not task.get("feasible") or end <= start or end <= now or end > deadline:
            raise HTTPException(409, "The intervention window is no longer safe. Recompute the plan.")
        loc = await db.get(MonitoringLocation, task.get("location_db_id"))
        if not loc or not loc.is_accessible or loc.id in seen_locations:
            raise HTTPException(409, "A location is unavailable or duplicated. Recompute the plan.")
        seen_locations.add(loc.id)
        crew = intervals.setdefault(task["team_id"], [])
        if any(start < other_end and other_start < end for other_start, other_end in crew):
            raise HTTPException(409, "Overlapping crew assignments are not allowed.")
        crew.append((start, end))

    previous = await db.execute(select(AuditLog).where(
        AuditLog.action == "rainclock_plan_dispatched",
        AuditLog.timestamp >= now - timedelta(days=1),
    ))
    for audit in previous.scalars():
        # Completed or cancelled work no longer reserves a crew.
        active = await db.execute(select(Request.id).where(
            Request.request_number.in_((audit.entity_id or "").split(",")),
            Request.status.notin_(["closed", "cancelled", "rejected"]),
        ).limit(1))
        if not active.first():
            continue
        for existing in (audit.details or {}).get("assignments", []):
            start, end = _utc(existing["start_time"]), _utc(existing["end_time"])
            if any(start < new_end and new_start < end for new_start, new_end in intervals.get(existing["team_id"], [])):
                raise HTTPException(409, "A crew is already assigned during this window. Review active requests.")

    created_requests = []
    now = utc_now()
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
            id=audit_id,
            user_id=current_user.id,
            action="rainclock_plan_dispatched",
            entity_type="rainclock",
            entity_id=",".join(created_requests),
            details={"count": len(created_requests), "note": data.approval_note, "assignments": data.assignments},
        )
    )
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(409, "This plan has already been dispatched.")
    return {"dispatched_count": len(created_requests), "request_numbers": created_requests}
