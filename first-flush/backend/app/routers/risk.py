from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.database import get_db
from app.models import MonitoringLocation, Observation, RiskAssessment, User
from app.risk_engine import DRAINAGE_TYPE_BASELINE, calculate_risk
from app.schemas import RiskAssessmentResponse, RiskCalculationRequest

router = APIRouter(prefix="/api/risk", tags=["risk"])

PLASTIC_ACCUMULATION_SCORES = {
    "none": 0.0,
    "minimal": 0.15,
    "light": 0.30,
    "moderate": 0.52,
    "heavy": 0.78,
    "very_heavy": 0.95,
}

DRAINAGE_CONDITION_SCORES = {
    "clear": 0.12,
    "mostly_clear": 0.25,
    "partially_blocked": 0.55,
    "mostly_blocked": 0.80,
    "fully_blocked": 1.00,
}


@router.post("/calculate", response_model=RiskAssessmentResponse)
async def calculate_location_risk(
    data: RiskCalculationRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    loc_res = await db.execute(select(MonitoringLocation).where(MonitoringLocation.id == data.location_id))
    location = loc_res.scalar_one_or_none()
    if not location:
        raise HTTPException(status_code=404, detail="Monitoring location not found.")

    obs_res = await db.execute(
        select(Observation)
        .where(Observation.location_id == data.location_id)
        .where(Observation.status == "submitted")
        .order_by(desc(Observation.observation_date))
        .limit(1)
    )
    latest_obs = obs_res.scalar_one_or_none()

    # Keep missing inputs genuinely missing unless overridden or observed
    historical_plastic: Optional[float] = data.override_plastic_score
    if historical_plastic is None and latest_obs and latest_obs.plastic_accumulation:
        historical_plastic = PLASTIC_ACCUMULATION_SCORES.get(latest_obs.plastic_accumulation)

    drainage_score: Optional[float] = data.override_drainage_score
    if drainage_score is None:
        if latest_obs and latest_obs.drainage_condition:
            cond = DRAINAGE_CONDITION_SCORES.get(latest_obs.drainage_condition, 0.5)
            base = DRAINAGE_TYPE_BASELINE.get(location.drainage_type or "", 0.5)
            drainage_score = round(0.7 * cond + 0.3 * base, 3)
        elif location.drainage_type in DRAINAGE_TYPE_BASELINE:
            # Structural attribute exists even if recent inspection is missing, though we note missing inspection below
            drainage_score = DRAINAGE_TYPE_BASELINE[location.drainage_type]

    risk_result = calculate_risk(
        rainfall_intensity_mm_hr=data.rainfall_intensity_mm_hr,
        antecedent_dry_days=data.antecedent_dry_days,
        historical_plastic_score=historical_plastic,
        drainage_condition_score=drainage_score,
        land_use=location.land_use,
    )

    if not latest_obs and data.override_drainage_score is None:
        risk_result["missing_data_warnings"].append(
            "No submitted inspection exists for this site; drainage score uses structural channel type baseline only."
        )

    land_use_entry = risk_result["factor_contributions"].get("land_use", {})
    assessment = RiskAssessment(
        id=str(uuid.uuid4()),
        location_id=data.location_id,
        rainfall_intensity_mm_hr=data.rainfall_intensity_mm_hr,
        antecedent_dry_days=data.antecedent_dry_days,
        historical_plastic_score=historical_plastic,
        drainage_condition_score=drainage_score,
        land_use_score=land_use_entry.get("raw_value") if isinstance(land_use_entry, dict) else None,
        total_risk_score=risk_result["total_risk_score"],
        risk_category=risk_result["risk_category"],
        factor_contributions=risk_result["factor_contributions"],
        missing_data_warnings=risk_result["missing_data_warnings"],
        data_sources={
            "rainfall_source": "scenario_input" if data.rainfall_intensity_mm_hr is not None else "missing",
            "dry_days_source": "scenario_input" if data.antecedent_dry_days is not None else "missing",
            "observation_id": latest_obs.id if latest_obs else None,
            "is_calibrated_probability": False,
        },
        scenario_type=data.scenario_type,
        scoring_version=risk_result["scoring_version"],
    )
    db.add(assessment)
    await db.commit()
    await db.refresh(assessment)
    return RiskAssessmentResponse.model_validate(assessment)


@router.get("/assessments", response_model=List[RiskAssessmentResponse])
async def list_assessments(
    location_id: Optional[str] = None,
    limit: int = 25,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(RiskAssessment).order_by(desc(RiskAssessment.assessment_date))
    if location_id:
        query = query.where(RiskAssessment.location_id == location_id)
    res = await db.execute(query.limit(limit))
    return [RiskAssessmentResponse.model_validate(a) for a in res.scalars().all()]


@router.get("/assessments/latest", response_model=List[RiskAssessmentResponse])
async def get_latest_assessments(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    loc_res = await db.execute(select(MonitoringLocation).where(MonitoringLocation.is_monitored == True))
    locations = loc_res.scalars().all()

    latest: List[RiskAssessmentResponse] = []
    for loc in locations:
        res = await db.execute(
            select(RiskAssessment)
            .where(RiskAssessment.location_id == loc.id)
            .order_by(desc(RiskAssessment.assessment_date))
            .limit(1)
        )
        item = res.scalar_one_or_none()
        if item:
            latest.append(RiskAssessmentResponse.model_validate(item))
    return latest
