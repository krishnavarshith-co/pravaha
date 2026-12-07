from datetime import datetime
from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.database import get_db
from app.models import AuditLog, MonitoringLocation, Observation, User
from app.schemas import ObservationAIReview, ObservationCreate, ObservationResponse
from app.uploads import save_validated_image

router = APIRouter(prefix="/api/observations", tags=["observations"])


@router.get("", response_model=List[ObservationResponse])
async def list_observations(
    location_id: Optional[str] = None,
    status: Optional[str] = None,
    rain_event_id: Optional[str] = None,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Observation).order_by(desc(Observation.observation_date))
    if location_id:
        query = query.where(Observation.location_id == location_id)
    if status:
        query = query.where(Observation.status == status)
    if rain_event_id:
        query = query.where(Observation.rain_event_id == rain_event_id)
    result = await db.execute(query.limit(limit))
    return [ObservationResponse.model_validate(o) for o in result.scalars().all()]


@router.post("", response_model=ObservationResponse, status_code=201)
async def create_observation(
    data: ObservationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    loc_res = await db.execute(select(MonitoringLocation).where(MonitoringLocation.id == data.location_id))
    loc = loc_res.scalar_one_or_none()
    if not loc:
        raise HTTPException(status_code=404, detail="Monitoring location not found.")

    if data.status not in ("draft", "submitted"):
        raise HTTPException(status_code=400, detail="Status must be 'draft' or 'submitted'.")

    if data.measured_weight_kg is not None and data.measured_weight_kg < 0:
        raise HTTPException(status_code=400, detail="Measured weight cannot be negative.")
    if data.measured_weight_kg is not None and data.measured_weight_kg > 5000:
        raise HTTPException(status_code=400, detail="Measured weight exceeds realistic single-inspection range (5000 kg).")

    # Weight is "measured" ONLY when explicitly entered as an actual positive/zero measurement with confirmation
    payload = data.model_dump()
    if payload["measured_weight_kg"] is None:
        payload["weight_is_measured"] = False

    obs = Observation(
        id=str(uuid.uuid4()),
        observer_id=current_user.id,
        **payload,
    )
    db.add(obs)
    db.add(
        AuditLog(
            id=str(uuid.uuid4()),
            user_id=current_user.id,
            action="observation_created",
            entity_type="observation",
            entity_id=obs.id,
            details={"location_id": data.location_id, "status": data.status, "weight_is_measured": obs.weight_is_measured},
        )
    )
    await db.commit()
    await db.refresh(obs)
    return ObservationResponse.model_validate(obs)


@router.get("/{observation_id}", response_model=ObservationResponse)
async def get_observation(
    observation_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    res = await db.execute(select(Observation).where(Observation.id == observation_id))
    obs = res.scalar_one_or_none()
    if not obs:
        raise HTTPException(status_code=404, detail="Observation not found.")
    return ObservationResponse.model_validate(obs)


@router.put("/{observation_id}", response_model=ObservationResponse)
async def update_observation(
    observation_id: str,
    data: ObservationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    res = await db.execute(select(Observation).where(Observation.id == observation_id))
    obs = res.scalar_one_or_none()
    if not obs:
        raise HTTPException(status_code=404, detail="Observation not found.")

    if data.measured_weight_kg is not None and data.measured_weight_kg < 0:
        raise HTTPException(status_code=400, detail="Measured weight cannot be negative.")

    payload = data.model_dump()
    if payload["measured_weight_kg"] is None:
        payload["weight_is_measured"] = False

    for k, v in payload.items():
        setattr(obs, k, v)
    obs.updated_at = datetime.utcnow()

    db.add(
        AuditLog(
            id=str(uuid.uuid4()),
            user_id=current_user.id,
            action="observation_updated",
            entity_type="observation",
            entity_id=obs.id,
            details={"status": obs.status},
        )
    )
    await db.commit()
    await db.refresh(obs)
    return ObservationResponse.model_validate(obs)


@router.post("/{observation_id}/upload/{photo_type}")
async def upload_observation_photo(
    observation_id: str,
    photo_type: str,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if photo_type not in ("before", "after"):
        raise HTTPException(status_code=400, detail="photo_type must be 'before' or 'after'")

    res = await db.execute(select(Observation).where(Observation.id == observation_id))
    obs = res.scalar_one_or_none()
    if not obs:
        raise HTTPException(status_code=404, detail="Observation not found.")

    demo_sid = getattr(current_user, "demo_session_id", None) if getattr(current_user, "is_demo", False) else None
    subdir = f"demo/{demo_sid}/observations/{observation_id}" if demo_sid else f"observations/{observation_id}"
    url = await save_validated_image(file, subdir, photo_type)
    if photo_type == "before":
        obs.before_photo_url = url
    else:
        obs.after_photo_url = url
    obs.updated_at = datetime.utcnow()
    db.add(
        AuditLog(
            id=str(uuid.uuid4()),
            user_id=current_user.id,
            action="observation_photo_uploaded",
            entity_type="observation",
            entity_id=obs.id,
            details={"photo_type": photo_type, "url": url},
        )
    )
    await db.commit()
    return {"url": url, "photo_type": photo_type}


@router.put("/{observation_id}/ai-review", response_model=ObservationResponse)
async def save_operator_ai_review(
    observation_id: str,
    review: ObservationAIReview,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    res = await db.execute(select(Observation).where(Observation.id == observation_id))
    obs = res.scalar_one_or_none()
    if not obs:
        raise HTTPException(status_code=404, detail="Observation not found.")

    obs.ai_operator_corrections = {
        "reviewed_by": current_user.full_name,
        "reviewed_by_id": current_user.id,
        "reviewed_at": datetime.utcnow().isoformat(),
        "reviewed_categories": review.reviewed_categories,
        "corrected_count_estimate": review.corrected_count_estimate,
        "manual_review_notes": review.manual_review_notes,
        "approved": review.approved,
    }
    obs.ai_review_status = "operator_verified"
    if review.reviewed_categories:
        obs.litter_categories = review.reviewed_categories
    obs.updated_at = datetime.utcnow()

    db.add(
        AuditLog(
            id=str(uuid.uuid4()),
            user_id=current_user.id,
            action="observation_ai_reviewed",
            entity_type="observation",
            entity_id=obs.id,
            details={"approved": review.approved},
        )
    )
    await db.commit()
    await db.refresh(obs)
    return ObservationResponse.model_validate(obs)
