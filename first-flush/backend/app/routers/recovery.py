import json
from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user, require_role
from app.database import get_db
from app.models import AuditLog, MonitoringLocation, RecoveryRecord, User
from app.schemas import PartnerAcceptInput, RecoveryCreate, RecoveryResponse
from app.time_utils import utc_now
from app.uploads import save_validated_image

router = APIRouter(prefix="/api/recovery", tags=["recovery"])


def generate_recovery_number() -> str:
    ts = utc_now().strftime("%y%m%d%H%M")
    return f"REC-{ts}-{uuid.uuid4().hex[:4].upper()}"


@router.get("", response_model=List[RecoveryResponse])
async def list_records(
    location_id: Optional[str] = None,
    verification_status: Optional[str] = None,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(RecoveryRecord).order_by(desc(RecoveryRecord.collection_date))
    if location_id:
        query = query.where(RecoveryRecord.location_id == location_id)
    if verification_status:
        query = query.where(RecoveryRecord.verification_status == verification_status)
    res = await db.execute(query.limit(limit))
    return [RecoveryResponse.model_validate(r) for r in res.scalars().all()]


@router.post("", response_model=RecoveryResponse, status_code=201)
async def create_record(
    data: RecoveryCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    loc_res = await db.execute(select(MonitoringLocation).where(MonitoringLocation.id == data.location_id))
    loc = loc_res.scalar_one_or_none()
    if not loc:
        raise HTTPException(status_code=404, detail="Location not found.")

    if data.measured_weight_kg is not None and data.measured_weight_kg < 0:
        raise HTTPException(status_code=400, detail="Measured weight cannot be negative.")

    rec_num = generate_recovery_number()
    rec_id = str(uuid.uuid4())
    record = RecoveryRecord(
        id=rec_id,
        recovery_number=rec_num,
        collector_id=current_user.id,
        weight_is_verified=False,
        verification_status="pending",
        partner_accepted=False,
        qr_code_data=json.dumps({
            "recovery_id": rec_id,
            "recovery_number": rec_num,
            "location_id": loc.location_id,
            "measured_weight_kg": data.measured_weight_kg,
        }),
        **data.model_dump(),
    )
    db.add(record)
    db.add(
        AuditLog(
            id=str(uuid.uuid4()),
            user_id=current_user.id,
            action="recovery_created",
            entity_type="recovery",
            entity_id=record.id,
            details={"recovery_number": rec_num, "measured_weight_kg": data.measured_weight_kg},
        )
    )
    await db.commit()
    await db.refresh(record)
    return RecoveryResponse.model_validate(record)


@router.post("/{record_id}/upload-evidence")
async def upload_evidence(
    record_id: str,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    res = await db.execute(select(RecoveryRecord).where(RecoveryRecord.id == record_id))
    record = res.scalar_one_or_none()
    if not record:
        raise HTTPException(status_code=404, detail="Recovery record not found.")

    demo_sid = getattr(current_user, "demo_session_id", None) if getattr(current_user, "is_demo", False) else None
    subdir = f"demo/{demo_sid}/recovery/{record_id}" if demo_sid else f"recovery/{record_id}"
    url = await save_validated_image(file, subdir, "evidence")
    urls = list(record.photo_evidence_urls or [])
    urls.append(url)
    record.photo_evidence_urls = urls
    record.updated_at = utc_now()
    db.add(
        AuditLog(
            id=str(uuid.uuid4()),
            user_id=current_user.id,
            action="recovery_evidence_uploaded",
            entity_type="recovery",
            entity_id=record.id,
            details={"recovery_number": record.recovery_number, "url": url},
        )
    )
    await db.commit()
    return {"url": url, "total_evidence_files": len(urls)}


@router.put("/{record_id}/verify", response_model=RecoveryResponse)
async def verify_record(
    record_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "analyst")),
):
    res = await db.execute(select(RecoveryRecord).where(RecoveryRecord.id == record_id))
    record = res.scalar_one_or_none()
    if not record:
        raise HTTPException(status_code=404, detail="Recovery record not found.")

    if record.verification_status == "verified" or record.weight_is_verified:
        raise HTTPException(
            status_code=409,
            detail="Recovery batch is already verified; duplicate verification is blocked to prevent weight double counting.",
        )

    if not record.photo_evidence_urls or len(record.photo_evidence_urls) == 0:
        raise HTTPException(
            status_code=400,
            detail="Cannot mark record verified without at least one uploaded photographic evidence file.",
        )

    if record.measured_weight_kg is None or record.measured_weight_kg <= 0:
        raise HTTPException(
            status_code=400,
            detail="Cannot verify record without a positive measured weight entry.",
        )

    now = utc_now()
    record.verification_status = "verified"
    record.weight_is_verified = True
    record.verified_by = current_user.id
    record.verified_at = now
    record.updated_at = now

    db.add(
        AuditLog(
            id=str(uuid.uuid4()),
            user_id=current_user.id,
            action="recovery_verified",
            entity_type="recovery",
            entity_id=record.id,
            details={"measured_weight_kg": record.measured_weight_kg},
        )
    )
    await db.commit()
    await db.refresh(record)
    return RecoveryResponse.model_validate(record)


@router.put("/{record_id}/partner-accept", response_model=RecoveryResponse)
async def partner_accept(
    record_id: str,
    payload: PartnerAcceptInput,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "analyst")),
):
    res = await db.execute(select(RecoveryRecord).where(RecoveryRecord.id == record_id))
    record = res.scalar_one_or_none()
    if not record:
        raise HTTPException(status_code=404, detail="Recovery record not found.")

    if record.verification_status != "verified":
        raise HTTPException(
            status_code=400,
            detail="Recovery record must be verified with photo evidence before partner acceptance.",
        )

    has_receipt = bool(payload.receipt_reference and payload.receipt_reference.strip())
    has_evidence = bool(payload.evidence_url and payload.evidence_url.strip()) or bool(record.photo_evidence_urls)
    if not (has_receipt and has_evidence):
        raise HTTPException(
            status_code=400,
            detail="Partner acceptance requires both verified evidence and a valid receipt/handoff reference.",
        )

    if record.partner_accepted:
        raise HTTPException(
            status_code=409,
            detail="Partner acceptance has already been recorded for this recovery batch.",
        )

    if payload.transfer_destination:
        record.transfer_destination = payload.transfer_destination.strip()
    record.partner_accepted = True
    record.partner_acceptance_evidence = payload.evidence_url or (record.photo_evidence_urls[0] if record.photo_evidence_urls else None)
    record.receipt_reference = payload.receipt_reference.strip()
    record.updated_at = utc_now()

    db.add(
        AuditLog(
            id=str(uuid.uuid4()),
            user_id=current_user.id,
            action="recovery_partner_accepted",
            entity_type="recovery",
            entity_id=record.id,
            details={"receipt_reference": record.receipt_reference, "destination": record.transfer_destination},
        )
    )
    await db.commit()
    await db.refresh(record)
    return RecoveryResponse.model_validate(record)


@router.get("/{record_id}", response_model=RecoveryResponse)
async def get_record(
    record_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    res = await db.execute(select(RecoveryRecord).where(RecoveryRecord.id == record_id))
    record = res.scalar_one_or_none()
    if not record:
        raise HTTPException(status_code=404, detail="Recovery record not found.")
    return RecoveryResponse.model_validate(record)
