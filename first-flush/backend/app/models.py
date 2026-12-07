import enum
import uuid
from datetime import datetime
from sqlalchemy import Column, String, Float, Integer, DateTime, Text, ForeignKey, Boolean, JSON
from sqlalchemy.orm import relationship
from app.database import Base


class UserRole(str, enum.Enum):
    ADMIN = "admin"
    FIELD_OPERATOR = "field_operator"
    ANALYST = "analyst"


class RequestStatus(str, enum.Enum):
    DRAFT = "draft"
    SUBMITTED = "submitted"
    UNDER_REVIEW = "under_review"
    APPROVED = "approved"
    ASSIGNED = "assigned"
    IN_PROGRESS = "in_progress"
    EVIDENCE_PENDING = "evidence_pending"
    VERIFIED = "verified"
    CLOSED = "closed"
    REJECTED = "rejected"
    CANCELLED = "cancelled"


class RequestType(str, enum.Enum):
    INSPECTION = "inspection"
    PREVENTIVE_CLEANING = "preventive_cleaning"
    POST_RAINFALL_INSPECTION = "post_rainfall_inspection"
    EVIDENCE_VERIFICATION = "evidence_verification"
    MATERIAL_HANDOFF = "material_handoff"


def generate_uuid() -> str:
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"
    id = Column(String, primary_key=True, default=generate_uuid)
    email = Column(String, unique=True, nullable=False, index=True)
    hashed_password = Column(String, nullable=False)
    full_name = Column(String, nullable=False)
    role = Column(String, default=UserRole.FIELD_OPERATOR.value, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class MonitoringLocation(Base):
    __tablename__ = "monitoring_locations"
    id = Column(String, primary_key=True, default=generate_uuid)
    location_id = Column(String, unique=True, nullable=False)
    name = Column(String, nullable=False)
    description = Column(Text)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    node_type = Column(String, default="monitored", nullable=False)  # monitored, junction, outfall
    is_monitored = Column(Boolean, default=True, nullable=False)
    is_outfall = Column(Boolean, default=False, nullable=False)
    drainage_type = Column(String)
    drainage_width_m = Column(Float)
    drainage_depth_m = Column(Float)
    land_use = Column(String)
    upstream_connections = Column(JSON, default=list)
    downstream_connections = Column(JSON, default=list)
    catchment_area_km2 = Column(Float)
    travel_time_from_depot_min = Column(Integer, default=20)
    is_accessible = Column(Boolean, default=True)
    accessibility_note = Column(String)
    created_at = Column(DateTime, default=datetime.utcnow)


class Observation(Base):
    __tablename__ = "observations"
    id = Column(String, primary_key=True, default=generate_uuid)
    location_id = Column(String, ForeignKey("monitoring_locations.id"), nullable=False)
    observer_id = Column(String, ForeignKey("users.id"), nullable=False)
    rain_event_id = Column(String, ForeignKey("rain_events.id"), nullable=True)
    observation_date = Column(DateTime, nullable=False)
    drainage_condition = Column(String)
    blockage_percentage = Column(Float)
    water_level = Column(String)
    surrounding_cleanliness = Column(String)
    plastic_accumulation = Column(String)
    litter_categories = Column(JSON, default=list)
    before_photo_url = Column(String)
    after_photo_url = Column(String)
    cleaning_performed = Column(Boolean, default=False)
    cleaning_method = Column(String)
    cleaning_duration_min = Column(Integer)
    measured_weight_kg = Column(Float)
    weight_is_measured = Column(Boolean, default=False)
    ai_analysis = Column(JSON)
    ai_model_version = Column(String)
    ai_inference_timestamp = Column(DateTime)
    ai_review_status = Column(String, default="not_analyzed")
    ai_operator_corrections = Column(JSON)
    notes = Column(Text)
    status = Column(String, default="draft")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    location = relationship("MonitoringLocation")
    observer = relationship("User")


class RiskAssessment(Base):
    __tablename__ = "risk_assessments"
    id = Column(String, primary_key=True, default=generate_uuid)
    location_id = Column(String, ForeignKey("monitoring_locations.id"), nullable=False)
    assessment_date = Column(DateTime, default=datetime.utcnow)
    rainfall_intensity_mm_hr = Column(Float)
    antecedent_dry_days = Column(Float)
    historical_plastic_score = Column(Float)
    drainage_condition_score = Column(Float)
    land_use_score = Column(Float)
    total_risk_score = Column(Float)
    risk_category = Column(String)
    factor_contributions = Column(JSON)
    missing_data_warnings = Column(JSON, default=list)
    data_sources = Column(JSON)
    scenario_type = Column(String, default="baseline")  # baseline, forecast, simulated, unexpected_rain
    scoring_version = Column(String, default="v1.0-illustrative")
    created_at = Column(DateTime, default=datetime.utcnow)

    location = relationship("MonitoringLocation")


class ForecastData(Base):
    __tablename__ = "forecast_data"
    id = Column(String, primary_key=True, default=generate_uuid)
    source = Column(String, default="demo-scenario")
    retrieval_timestamp = Column(DateTime, default=datetime.utcnow)
    forecast_time = Column(DateTime, nullable=False)
    latitude = Column(Float)
    longitude = Column(Float)
    precipitation_mm = Column(Float)
    precipitation_probability = Column(Float)
    temperature_c = Column(Float)
    wind_speed_kmh = Column(Float)
    humidity_pct = Column(Float)
    weather_code = Column(Integer)
    data_kind = Column(String, default="forecast")  # forecast, observed
    is_demo_data = Column(Boolean, default=True)


class RainEvent(Base):
    __tablename__ = "rain_events"
    id = Column(String, primary_key=True, default=generate_uuid)
    event_type = Column(String, nullable=False)  # forecast, unexpected, observed
    title = Column(String)
    start_time = Column(DateTime, nullable=False)
    end_time = Column(DateTime)
    intensity_mm_hr = Column(Float)
    total_mm = Column(Float)
    was_forecast = Column(Boolean, default=True)
    forecast_deviation_mm = Column(Float)
    affected_location_ids = Column(JSON, default=list)
    is_simulated_trigger = Column(Boolean, default=False)
    notes = Column(Text)
    created_by = Column(String, ForeignKey("users.id"))
    created_at = Column(DateTime, default=datetime.utcnow)


class Request(Base):
    __tablename__ = "requests"
    id = Column(String, primary_key=True, default=generate_uuid)
    request_number = Column(String, unique=True)
    location_id = Column(String, ForeignKey("monitoring_locations.id"), nullable=False)
    request_type = Column(String, nullable=False)
    title = Column(String)
    description = Column(Text)
    priority = Column(String, default="medium")
    source_event_id = Column(String)
    created_by = Column(String, ForeignKey("users.id"), nullable=False)
    assigned_to = Column(String, ForeignKey("users.id"))
    status = Column(String, default=RequestStatus.DRAFT.value)
    attachments = Column(JSON, default=list)
    activity_history = Column(JSON, default=list)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    location = relationship("MonitoringLocation")
    creator = relationship("User", foreign_keys=[created_by])
    assignee = relationship("User", foreign_keys=[assigned_to])


class RecoveryRecord(Base):
    __tablename__ = "recovery_records"
    id = Column(String, primary_key=True, default=generate_uuid)
    recovery_number = Column(String, unique=True)
    observation_id = Column(String, ForeignKey("observations.id"))
    request_id = Column(String, ForeignKey("requests.id"))
    rain_event_id = Column(String, ForeignKey("rain_events.id"), nullable=True)
    location_id = Column(String, ForeignKey("monitoring_locations.id"), nullable=False)
    collection_date = Column(DateTime, nullable=False)
    collector_id = Column(String, ForeignKey("users.id"), nullable=False)
    material_categories = Column(JSON, default=list)
    measured_weight_kg = Column(Float)
    weight_is_verified = Column(Boolean, default=False)
    photo_evidence_urls = Column(JSON, default=list)
    verification_status = Column(String, default="pending")  # pending, verified, rejected
    verified_by = Column(String, ForeignKey("users.id"), nullable=True)
    verified_at = Column(DateTime, nullable=True)
    transfer_destination = Column(String)
    partner_accepted = Column(Boolean, default=False)
    partner_acceptance_evidence = Column(String)
    receipt_reference = Column(String)
    qr_code_data = Column(String)
    notes = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    observation = relationship("Observation")
    request = relationship("Request")
    location = relationship("MonitoringLocation")
    collector = relationship("User", foreign_keys=[collector_id])


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(String, primary_key=True, default=generate_uuid)
    user_id = Column(String, ForeignKey("users.id"))
    action = Column(String, nullable=False)
    entity_type = Column(String)
    entity_id = Column(String)
    details = Column(JSON)
    timestamp = Column(DateTime, default=datetime.utcnow)

    user = relationship("User")


class DemoSessionState(Base):
    __tablename__ = "demo_session_state"
    id = Column(String, primary_key=True, default="active")
    scenario_key = Column(String, nullable=False, default="forecast")
    scenario_name = Column(String, nullable=False, default="Mumbai Coastal Intelligence — First Flush Scenario")
    safety_lockout_active = Column(Boolean, default=False)
    supervisor_cleared = Column(Boolean, default=True)
    cleared_by = Column(String, nullable=True)
    cleared_at = Column(DateTime, nullable=True)
    clearance_note = Column(Text, nullable=True)
    active_rainfall_mm_hr = Column(Float, default=0.8)
    forecast_peak_mm_hr = Column(Float, default=26.0)
    dry_days = Column(Float, default=12.0)
    forecast_lead_hours = Column(Float, default=3.5)
    active_role = Column(String, default="admin")
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
