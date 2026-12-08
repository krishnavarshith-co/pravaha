from datetime import datetime
from typing import Optional, List, Any
from pydantic import BaseModel, ConfigDict, Field, field_validator


class UserCreate(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)
    role: str = "field_operator"

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        v = v.strip().lower()
        if "@" not in v or "." not in v.split("@")[-1]:
            raise ValueError("Please enter a valid email address")
        return v


class UserLogin(BaseModel):
    email: str
    password: str

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        return v.strip().lower()


class UserResponse(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    is_active: bool
    created_at: datetime
    is_demo: bool = False
    demo_session_id: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class UserSummary(BaseModel):
    id: str
    full_name: str
    role: str

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class LocationResponse(BaseModel):
    id: str
    location_id: str
    name: str
    description: Optional[str]
    latitude: float
    longitude: float
    node_type: str
    is_monitored: bool
    is_outfall: bool
    drainage_type: Optional[str]
    drainage_width_m: Optional[float]
    drainage_depth_m: Optional[float]
    land_use: Optional[str]
    upstream_connections: List[str]
    downstream_connections: List[str]
    catchment_area_km2: Optional[float]
    travel_time_from_depot_min: Optional[int]
    is_accessible: bool
    accessibility_note: Optional[str]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ObservationCreate(BaseModel):
    location_id: str
    rain_event_id: Optional[str] = None
    observation_date: datetime
    drainage_condition: Optional[str] = None
    blockage_percentage: Optional[float] = Field(default=None, ge=0, le=100)
    water_level: Optional[str] = None
    surrounding_cleanliness: Optional[str] = None
    plastic_accumulation: Optional[str] = None
    litter_categories: List[str] = []
    cleaning_performed: bool = False
    cleaning_method: Optional[str] = None
    cleaning_duration_min: Optional[int] = Field(default=None, ge=0)
    measured_weight_kg: Optional[float] = None
    weight_is_measured: bool = False
    notes: Optional[str] = None
    status: str = "draft"


class ObservationAIReview(BaseModel):
    reviewed_categories: List[str] = []
    corrected_count_estimate: Optional[int] = Field(default=None, ge=0)
    manual_review_notes: Optional[str] = None
    approved: bool = True


class ObservationResponse(BaseModel):
    id: str
    location_id: str
    observer_id: str
    rain_event_id: Optional[str]
    observation_date: datetime
    drainage_condition: Optional[str]
    blockage_percentage: Optional[float]
    water_level: Optional[str]
    surrounding_cleanliness: Optional[str]
    plastic_accumulation: Optional[str]
    litter_categories: List[str]
    before_photo_url: Optional[str]
    after_photo_url: Optional[str]
    cleaning_performed: bool
    cleaning_method: Optional[str]
    cleaning_duration_min: Optional[int]
    measured_weight_kg: Optional[float]
    weight_is_measured: bool
    ai_analysis: Optional[Any]
    ai_model_version: Optional[str]
    ai_inference_timestamp: Optional[datetime]
    ai_review_status: Optional[str]
    ai_operator_corrections: Optional[Any]
    notes: Optional[str]
    status: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class RiskCalculationRequest(BaseModel):
    location_id: str
    rainfall_intensity_mm_hr: Optional[float] = Field(default=None, ge=0, le=200)
    antecedent_dry_days: Optional[float] = Field(default=None, ge=0, le=180)
    override_plastic_score: Optional[float] = Field(default=None, ge=0, le=1)
    override_drainage_score: Optional[float] = Field(default=None, ge=0, le=1)
    scenario_type: str = "simulated"


class RiskAssessmentResponse(BaseModel):
    id: str
    location_id: str
    assessment_date: datetime
    rainfall_intensity_mm_hr: Optional[float]
    antecedent_dry_days: Optional[float]
    historical_plastic_score: Optional[float]
    drainage_condition_score: Optional[float]
    land_use_score: Optional[float]
    total_risk_score: Optional[float]
    risk_category: Optional[str]
    factor_contributions: Optional[Any]
    missing_data_warnings: List[str]
    data_sources: Optional[Any]
    scenario_type: str
    scoring_version: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class RainClockInput(BaseModel):
    rainfall_start_time: datetime
    num_teams: int = Field(default=2, ge=1, le=8)
    inspection_duration_min: int = Field(default=25, ge=5, le=180)
    cleaning_duration_min: int = Field(default=55, ge=10, le=240)
    travel_time_min: int = Field(default=20, ge=0, le=180)
    rainfall_active: bool = False
    location_overrides: Optional[List[dict]] = None


class RainClockDispatchInput(BaseModel):
    assignments: List[dict]
    plan_token: Optional[str] = None
    human_approved: bool = False
    approval_note: Optional[str] = None


class RequestCreate(BaseModel):
    location_id: str
    request_type: str
    title: Optional[str] = None
    description: Optional[str] = None
    priority: str = "medium"
    source_event_id: Optional[str] = None


class RequestUpdate(BaseModel):
    status: Optional[str] = None
    assigned_to: Optional[str] = None
    title: Optional[str] = None
    description: Optional[str] = None
    priority: Optional[str] = None
    comment: Optional[str] = None


class RequestResponse(BaseModel):
    id: str
    request_number: Optional[str]
    location_id: str
    request_type: str
    title: Optional[str]
    description: Optional[str]
    priority: str
    source_event_id: Optional[str]
    created_by: str
    assigned_to: Optional[str]
    status: str
    attachments: List[Any]
    activity_history: List[Any]
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class RecoveryCreate(BaseModel):
    observation_id: Optional[str] = None
    request_id: Optional[str] = None
    rain_event_id: Optional[str] = None
    location_id: str
    collection_date: datetime
    material_categories: List[str] = []
    measured_weight_kg: Optional[float] = None
    transfer_destination: Optional[str] = None
    notes: Optional[str] = None


class PartnerAcceptInput(BaseModel):
    transfer_destination: Optional[str] = None
    receipt_reference: Optional[str] = None
    evidence_url: Optional[str] = None


class RecoveryResponse(BaseModel):
    id: str
    recovery_number: Optional[str]
    observation_id: Optional[str]
    request_id: Optional[str]
    rain_event_id: Optional[str]
    location_id: str
    collection_date: datetime
    collector_id: str
    material_categories: List[str]
    measured_weight_kg: Optional[float]
    weight_is_verified: bool
    photo_evidence_urls: List[str]
    verification_status: str
    verified_by: Optional[str]
    verified_at: Optional[datetime]
    transfer_destination: Optional[str]
    partner_accepted: bool
    partner_acceptance_evidence: Optional[str]
    receipt_reference: Optional[str]
    qr_code_data: Optional[str]
    notes: Optional[str]
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ForecastResponse(BaseModel):
    id: str
    source: str
    retrieval_timestamp: datetime
    forecast_time: datetime
    precipitation_mm: Optional[float]
    precipitation_probability: Optional[float]
    temperature_c: Optional[float]
    wind_speed_kmh: Optional[float]
    humidity_pct: Optional[float]
    weather_code: Optional[int]
    data_kind: str
    is_demo_data: bool

    model_config = ConfigDict(from_attributes=True)


class RainEventCreate(BaseModel):
    event_type: str = "unexpected"
    title: Optional[str] = None
    start_time: datetime
    end_time: Optional[datetime] = None
    intensity_mm_hr: Optional[float] = Field(default=None, ge=0)
    total_mm: Optional[float] = Field(default=None, ge=0)
    was_forecast: bool = False
    forecast_deviation_mm: Optional[float] = None
    affected_location_ids: List[str] = []
    is_simulated_trigger: bool = True
    notes: Optional[str] = None


class RainEventResponse(BaseModel):
    id: str
    event_type: str
    title: Optional[str]
    start_time: datetime
    end_time: Optional[datetime]
    intensity_mm_hr: Optional[float]
    total_mm: Optional[float]
    was_forecast: bool
    forecast_deviation_mm: Optional[float]
    affected_location_ids: List[str]
    is_simulated_trigger: bool
    notes: Optional[str]
    created_by: Optional[str]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DemoStartRequest(BaseModel):
    role: str = "admin"
    presentation_mode: bool = False


class DemoRoleSwitchRequest(BaseModel):
    role: str


class DemoScenarioRequest(BaseModel):
    scenario: str


class DemoClearanceRequest(BaseModel):
    verified_runoff_subsided: bool = False
    clearance_note: str = Field(min_length=5, max_length=500)


class DemoStateResponse(BaseModel):
    demo_session_id: str
    scenario_key: str
    scenario_name: str
    safety_lockout_active: bool
    supervisor_cleared: bool
    cleared_by: Optional[str] = None
    cleared_at: Optional[datetime] = None
    clearance_note: Optional[str] = None
    active_rainfall_mm_hr: float
    forecast_peak_mm_hr: float
    dry_days: float
    forecast_lead_hours: float
    active_role: str
    updated_at: datetime
    affected_requests: List[dict] = []
    audit_logs: List[dict] = []
    is_offline_ready: bool = True
    is_simulated: bool = True
