from datetime import timedelta
import os
import shutil
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import delete, desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import SESSION_COOKIE_NAME, create_access_token, get_current_user, require_role
from app.config import get_settings
from app.database import DEMO_SESSION_TTL_SEC, get_db, get_demo_session_maker, operational_lock
from app.time_utils import utc_now
from app.demo_seed import (
    SCENARIO_DEFINITIONS,
    SCENARIO_TITLE,
    apply_demo_scenario,
    seed_demo_database,
)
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
from app.schemas import (
    DemoClearanceRequest,
    DemoRoleSwitchRequest,
    DemoScenarioRequest,
    DemoStartRequest,
    DemoStateResponse,
    TokenResponse,
    UserResponse,
)

router = APIRouter(prefix="/api/demo", tags=["demo"])
settings = get_settings()

ROLE_TO_DEMO_USER_ID = {
    "admin": "demo-admin-001",
    "field_operator": "demo-operator-001",
    "analyst": "demo-analyst-001",
}


def _set_demo_cookie(response: Response, token: str):
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        secure=settings.ENVIRONMENT == "production",
        max_age=DEMO_SESSION_TTL_SEC,
        path="/",
    )


def _issue_demo_token(user_id: str, role: str, demo_sid: str) -> str:
    return create_access_token(
        data={
            "sub": user_id,
            "role": role,
            "is_demo": True,
            "demo_sid": demo_sid,
        },
        expires_delta=timedelta(seconds=DEMO_SESSION_TTL_SEC),
    )


def _require_demo_user(user: User) -> str:
    if not getattr(user, "is_demo", False) or not getattr(user, "demo_session_id", None):
        raise HTTPException(
            status_code=403,
            detail="This action is restricted to isolated demonstration sessions.",
        )
    return str(getattr(user, "demo_session_id"))


async def _build_demo_state_response(db: AsyncSession, demo_sid: str) -> DemoStateResponse:
    state = await db.get(DemoSessionState, "active")
    if state is None:
        state = DemoSessionState(id="active", scenario_key="forecast", scenario_name=SCENARIO_TITLE)

    req_res = await db.execute(
        select(Request)
        .where(Request.status.in_(["approved", "assigned", "in_progress", "submitted"]))
        .order_by(desc(Request.created_at))
        .limit(10)
    )
    loc_res = await db.execute(select(MonitoringLocation))
    loc_map = {l.id: l for l in loc_res.scalars().all()}

    affected_requests = [
        {
            "id": r.id,
            "request_number": r.request_number,
            "location_id": r.location_id,
            "location_name": loc_map.get(r.location_id).name if r.location_id in loc_map else r.location_id,
            "request_type": r.request_type,
            "title": r.title,
            "status": r.status,
            "priority": r.priority,
        }
        for r in req_res.scalars().all()
    ]

    audit_res = await db.execute(select(AuditLog).order_by(desc(AuditLog.timestamp)).limit(15))
    audit_logs = [
        {
            "id": a.id,
            "action": a.action,
            "entity_type": a.entity_type,
            "entity_id": a.entity_id,
            "details": a.details,
            "timestamp": a.timestamp.isoformat() if a.timestamp else None,
        }
        for a in audit_res.scalars().all()
    ]

    return DemoStateResponse(
        demo_session_id=demo_sid,
        scenario_key=state.scenario_key,
        scenario_name=state.scenario_name,
        safety_lockout_active=bool(state.safety_lockout_active),
        supervisor_cleared=bool(state.supervisor_cleared),
        cleared_by=state.cleared_by,
        cleared_at=state.cleared_at,
        clearance_note=state.clearance_note,
        active_rainfall_mm_hr=float(state.active_rainfall_mm_hr or 0.0),
        forecast_peak_mm_hr=float(state.forecast_peak_mm_hr or 0.0),
        dry_days=float(state.dry_days or 0.0),
        forecast_lead_hours=float(state.forecast_lead_hours or 0.0),
        active_role=state.active_role or "admin",
        updated_at=state.updated_at or utc_now(),
        affected_requests=affected_requests,
        audit_logs=audit_logs,
        is_offline_ready=True,
        is_simulated=True,
    )


@router.post("/start", response_model=TokenResponse)
async def start_demo_session(payload: DemoStartRequest, response: Response):
    """
    Create an isolated per-session demonstration database seeded with the deterministic
    Mumbai Coastal Intelligence — First Flush Scenario. Never touches production records
    or exposes production credentials.
    """
    role = payload.role if payload.role in ROLE_TO_DEMO_USER_ID else "admin"
    demo_sid = uuid.uuid4().hex
    maker = await get_demo_session_maker(demo_sid, create_if_missing=True)

    async with maker() as demo_db:
        await seed_demo_database(demo_db, role=role)
        user = await demo_db.get(User, ROLE_TO_DEMO_USER_ID[role])
        if user is None:
            raise HTTPException(status_code=500, detail="Failed to provision isolated demo account.")
        setattr(user, "is_demo", True)
        setattr(user, "demo_session_id", demo_sid)
        user_resp = UserResponse.model_validate(user)

    token = _issue_demo_token(user_resp.id, user_resp.role, demo_sid)
    _set_demo_cookie(response, token)
    return TokenResponse(access_token=token, user=user_resp)


@router.get("/state", response_model=DemoStateResponse)
async def get_demo_state(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    demo_sid = _require_demo_user(current_user)
    return await _build_demo_state_response(db, demo_sid)


@router.post("/role", response_model=TokenResponse)
async def switch_demo_role(
    payload: DemoRoleSwitchRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    demo_sid = _require_demo_user(current_user)
    if payload.role not in ROLE_TO_DEMO_USER_ID:
        raise HTTPException(status_code=400, detail="Role must be 'admin', 'field_operator', or 'analyst'.")

    target_user = await db.get(User, ROLE_TO_DEMO_USER_ID[payload.role])
    if target_user is None:
        raise HTTPException(status_code=404, detail="Target demo role account not found.")

    state = await db.get(DemoSessionState, "active")
    if state:
        state.active_role = payload.role
        state.updated_at = utc_now()

    db.add(
        AuditLog(
            id=str(uuid.uuid4()),
            user_id=target_user.id,
            action="demo_role_switched",
            entity_type="demo_session",
            entity_id=demo_sid,
            details={"from_role": current_user.role, "to_role": payload.role},
        )
    )
    await db.commit()

    setattr(target_user, "is_demo", True)
    setattr(target_user, "demo_session_id", demo_sid)
    user_resp = UserResponse.model_validate(target_user)
    token = _issue_demo_token(target_user.id, target_user.role, demo_sid)
    _set_demo_cookie(response, token)
    return TokenResponse(access_token=token, user=user_resp)


@router.post("/scenario", response_model=DemoStateResponse)
async def switch_demo_scenario(
    payload: DemoScenarioRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    demo_sid = _require_demo_user(current_user)
    if payload.scenario not in SCENARIO_DEFINITIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unknown scenario '{payload.scenario}'. Expected one of {sorted(SCENARIO_DEFINITIONS.keys())}.",
        )
    async with operational_lock:
        state = await db.get(DemoSessionState, "active")
        if state and state.safety_lockout_active and payload.scenario != "unexpected":
            raise HTTPException(
                status_code=409,
                detail=(
                    "Active safety lockout (34 mm/hr unexpected coastal rainfall) cannot be bypassed via scenario switching. "
                    "Complete Supervisor Review & Safety Clearance (Administrator/Analyst) or use Reset Demo."
                ),
            )
        await apply_demo_scenario(db, payload.scenario, current_user)
    return await _build_demo_state_response(db, demo_sid)


@router.post("/unexpected-rainfall/trigger")
async def trigger_demo_unexpected_rainfall(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    demo_sid = _require_demo_user(current_user)
    async with operational_lock:
        await apply_demo_scenario(db, "unexpected", current_user)

    loc_res = await db.execute(
        select(MonitoringLocation)
        .where(MonitoringLocation.is_monitored == True)
        .order_by(MonitoringLocation.location_id)
    )
    monitored = loc_res.scalars().all()
    reassessed = []
    for loc in monitored:
        r_res = await db.execute(
            select(RiskAssessment)
            .where(RiskAssessment.location_id == loc.id)
            .order_by(desc(RiskAssessment.assessment_date))
            .limit(1)
        )
        r = r_res.scalar_one_or_none()
        score = r.total_risk_score if r else None
        reassessed.append({
            "location_id": loc.id,
            "code": loc.location_id,
            "name": loc.name,
            "risk_score": score,
            "risk_category": r.risk_category if r else "unassessed",
            "historically_vulnerable": (score or 0) >= 51 or loc.location_id in ("MUM-DR-004", "MUM-DR-001"),
            "active_drain_entry_blocked": True,
        })

    latest_ev = (
        await db.execute(select(RainEvent).where(RainEvent.event_type == "unexpected").order_by(desc(RainEvent.created_at)).limit(1))
    ).scalar_one_or_none()

    req_query = select(Request).where(Request.request_type == "post_rainfall_inspection")
    if latest_ev is not None:
        req_query = req_query.where(Request.source_event_id == latest_ev.id)
    req_res = await db.execute(req_query.order_by(desc(Request.created_at)).limit(10))
    loc_name_map = {l.id: l.name for l in monitored}
    generated_requests = [
        {
            "id": r.id,
            "request_number": r.request_number,
            "location_name": loc_name_map.get(r.location_id, r.location_id),
            "priority": r.priority,
        }
        for r in req_res.scalars().all()
    ]

    state_resp = await _build_demo_state_response(db, demo_sid)
    return {
        "state": state_resp.model_dump(),
        "event": {
            "id": latest_ev.id if latest_ev else "sim-unexpected",
            "event_type": "unexpected",
            "title": latest_ev.title if latest_ev else "Unexpected Coastal Rainfall (34 mm/hr)",
            "start_time": (latest_ev.start_time.isoformat() if latest_ev else utc_now().isoformat()),
            "intensity_mm_hr": 34.0,
            "total_mm": latest_ev.total_mm if latest_ev else 47.6,
            "was_forecast": False,
            "forecast_deviation_mm": 45.9,
            "affected_location_ids": list(latest_ev.affected_location_ids or []) if latest_ev else [],
            "is_simulated_trigger": True,
            "notes": latest_ev.notes if latest_ev else "Safety lockout engaged.",
            "created_at": (latest_ev.created_at.isoformat() if latest_ev and latest_ev.created_at else utc_now().isoformat()),
        },
        "safety_protocol": (
            "SAFETY_LOCKOUT_ACTIVE (34 mm/hr Unexpected Coastal Rainfall): Active-drain manual entry is suspended until "
            "supervisor verification & post-rain clearance."
        ),
        "reassessed_locations": reassessed,
        "generated_requests": generated_requests,
    }


@router.post("/unexpected-rainfall/clear", response_model=DemoStateResponse)
async def clear_demo_unexpected_rainfall(
    payload: DemoClearanceRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "analyst")),
):
    demo_sid = _require_demo_user(current_user)
    if not payload.verified_runoff_subsided:
        raise HTTPException(
            status_code=400,
            detail=(
                "Explicit confirmation that runoff has subsided and field conditions are safe is required. "
                "A timer expiring never authorizes drain entry."
            ),
        )
    if not (payload.clearance_note and payload.clearance_note.strip()):
        raise HTTPException(status_code=400, detail="Clearance note cannot be blank.")

    async with operational_lock:
        state = await db.get(DemoSessionState, "active")
        if state is None:
            raise HTTPException(status_code=404, detail="Demo session state not found.")
        if not state.safety_lockout_active:
            raise HTTPException(status_code=400, detail="No active unexpected rainfall safety lockout requires clearance.")

        now = utc_now()
        state = await apply_demo_scenario(db, "recovery", current_user, commit=False)
        state.cleared_by = current_user.full_name
        state.cleared_at = now
        state.clearance_note = payload.clearance_note.strip()
        state.updated_at = now

        held_or_active_reqs = (
            await db.execute(
                select(Request).where(Request.status.in_(["safety_hold", "submitted", "approved", "assigned", "in_progress"]))
            )
        ).scalars().all()
        for req in held_or_active_reqs:
            hist = list(req.activity_history or [])
            if req.status == "safety_hold":
                req.status = "approved"
            hist.append({
                "action": "supervisor_safety_clearance_granted",
                "by": current_user.full_name,
                "note": payload.clearance_note.strip(),
                "at": now.isoformat(),
            })
            req.activity_history = hist
            req.updated_at = now

        db.add(
            AuditLog(
                id=str(uuid.uuid4()),
                user_id=current_user.id,
                action="supervisor_safety_clearance_granted",
                entity_type="demo_session",
                entity_id=demo_sid,
                details={"clearance_note": payload.clearance_note.strip(), "cleared_by": current_user.full_name},
                timestamp=now,
            )
        )
        await db.commit()
    return await _build_demo_state_response(db, demo_sid)


@router.post("/reset", response_model=DemoStateResponse)
async def reset_demo_session(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Reset ONLY the caller's isolated demonstration database back to the exact initial
    Mumbai Coastal Intelligence — First Flush Scenario. Never touches production records.
    """
    demo_sid = _require_demo_user(current_user)
    active_role = current_user.role

    async with operational_lock:
        # Delete rows in FK-safe dependency order inside one atomic transaction before reseeding
        for model in (
            AuditLog,
            RecoveryRecord,
            Request,
            RainEvent,
            RiskAssessment,
            ForecastData,
            Observation,
            MonitoringLocation,
            DemoSessionState,
            User,
        ):
            await db.execute(delete(model))
        await db.flush()

        # Clean only this demo session's uploaded demonstration files
        upload_demo_dir = os.path.abspath(os.path.join(settings.UPLOAD_DIR, "demo", demo_sid))
        upload_root = os.path.abspath(settings.UPLOAD_DIR)
        if upload_demo_dir.startswith(upload_root + os.sep) and os.path.exists(upload_demo_dir):
            shutil.rmtree(upload_demo_dir, ignore_errors=True)

        await seed_demo_database(db, role=active_role)
        db.add(
            AuditLog(
                id=str(uuid.uuid4()),
                user_id=current_user.id,
                action="demo_sandbox_reset",
                entity_type="demo_session",
                entity_id=demo_sid,
                details={"reset_type": "explicit_sandbox_reset", "restored_role": active_role},
            )
        )
        await db.commit()
    return await _build_demo_state_response(db, demo_sid)
