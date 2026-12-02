from datetime import datetime
from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.database import get_db
from app.models import AuditLog, MonitoringLocation, Request, User
from app.schemas import RequestCreate, RequestResponse, RequestUpdate

router = APIRouter(prefix="/api/requests", tags=["requests"])

VALID_TRANSITIONS = {
    "draft": ["submitted", "cancelled"],
    "submitted": ["under_review", "rejected", "cancelled"],
    "under_review": ["approved", "rejected"],
    "approved": ["assigned", "cancelled"],
    "assigned": ["in_progress", "cancelled"],
    "in_progress": ["evidence_pending", "closed"],
    "evidence_pending": ["verified", "in_progress"],
    "verified": ["closed"],
    "closed": [],
    "rejected": [],
    "cancelled": [],
}

VALID_TYPES = {
    "inspection",
    "preventive_cleaning",
    "post_rainfall_inspection",
    "evidence_verification",
    "material_handoff",
}


def generate_request_number() -> str:
    ts = datetime.utcnow().strftime("%y%m%d%H%M")
    return f"REQ-{ts}-{uuid.uuid4().hex[:4].upper()}"


@router.get("", response_model=List[RequestResponse])
async def list_requests(
    status: Optional[str] = None,
    request_type: Optional[str] = None,
    location_id: Optional[str] = None,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Request).order_by(desc(Request.created_at))
    if status:
        query = query.where(Request.status == status)
    if request_type:
        query = query.where(Request.request_type == request_type)
    if location_id:
        query = query.where(Request.location_id == location_id)
    res = await db.execute(query.limit(limit))
    return [RequestResponse.model_validate(r) for r in res.scalars().all()]


@router.post("", response_model=RequestResponse, status_code=201)
async def create_request(
    data: RequestCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if data.request_type not in VALID_TYPES:
        raise HTTPException(status_code=400, detail=f"Invalid request type. Allowed: {sorted(VALID_TYPES)}")

    loc_res = await db.execute(select(MonitoringLocation).where(MonitoringLocation.id == data.location_id))
    if not loc_res.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Location not found.")

    req = Request(
        id=str(uuid.uuid4()),
        request_number=generate_request_number(),
        location_id=data.location_id,
        request_type=data.request_type,
        title=data.title or f"{data.request_type.replace('_', ' ').title()}",
        description=data.description,
        priority=data.priority,
        source_event_id=data.source_event_id,
        created_by=current_user.id,
        status="draft",
        activity_history=[
            {
                "action": "created",
                "by": current_user.full_name,
                "role": current_user.role,
                "at": datetime.utcnow().isoformat(),
            }
        ],
    )
    db.add(req)
    db.add(
        AuditLog(
            id=str(uuid.uuid4()),
            user_id=current_user.id,
            action="request_created",
            entity_type="request",
            entity_id=req.id,
            details={"request_number": req.request_number, "type": req.request_type},
        )
    )
    await db.commit()
    await db.refresh(req)
    return RequestResponse.model_validate(req)


@router.put("/{request_id}", response_model=RequestResponse)
async def update_request(
    request_id: str,
    data: RequestUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    res = await db.execute(select(Request).where(Request.id == request_id))
    req = res.scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=404, detail="Request not found.")

    history = list(req.activity_history or [])

    if data.status and data.status != req.status:
        allowed = VALID_TRANSITIONS.get(req.status, [])
        if data.status not in allowed:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid transition from '{req.status}' to '{data.status}'. Allowed: {allowed}",
            )

        if data.status in ("approved", "rejected", "verified") and current_user.role not in ("admin", "analyst"):
            raise HTTPException(
                status_code=403,
                detail=f"Only Administrators or Analysts may set status to '{data.status}'.",
            )

        req.status = data.status
        history.append(
            {
                "action": f"status_changed_to_{data.status}",
                "by": current_user.full_name,
                "role": current_user.role,
                "comment": data.comment,
                "at": datetime.utcnow().isoformat(),
            }
        )

    if data.assigned_to is not None:
        assignee_res = await db.execute(select(User).where(User.id == data.assigned_to))
        assignee = assignee_res.scalar_one_or_none()
        if not assignee:
            raise HTTPException(status_code=404, detail="Assigned user not found.")
        req.assigned_to = data.assigned_to
        history.append(
            {
                "action": "assigned",
                "by": current_user.full_name,
                "assigned_to_name": assignee.full_name,
                "at": datetime.utcnow().isoformat(),
            }
        )

    if data.title is not None:
        req.title = data.title
    if data.description is not None:
        req.description = data.description
    if data.priority is not None:
        req.priority = data.priority

    req.activity_history = history
    req.updated_at = datetime.utcnow()

    db.add(
        AuditLog(
            id=str(uuid.uuid4()),
            user_id=current_user.id,
            action="request_updated",
            entity_type="request",
            entity_id=req.id,
            details={"status": req.status, "assigned_to": req.assigned_to},
        )
    )
    await db.commit()
    await db.refresh(req)
    return RequestResponse.model_validate(req)


@router.get("/{request_id}", response_model=RequestResponse)
async def get_request(
    request_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    res = await db.execute(select(Request).where(Request.id == request_id))
    req = res.scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=404, detail="Request not found.")
    return RequestResponse.model_validate(req)
