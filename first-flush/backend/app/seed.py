"""
Seed dataset for Predicting the First Flush.

Creates:
- 3 demo role accounts (Development/Demo only)
- 5 monitored locations (MUM-DR-001 to MUM-DR-005) + 1 supporting junction + 1 coastal outfall
  in a conceptual Mumbai-inspired catchment (coordinates are illustrative, NOT surveyed).
- Sample observations, risk assessments, requests, recovery records, and clearly labeled demo forecast.
"""

from datetime import datetime, timedelta
import json
import uuid

from app.auth import get_password_hash
from app.models import (
    ForecastData,
    MonitoringLocation,
    Observation,
    RainEvent,
    RecoveryRecord,
    Request,
    RiskAssessment,
    User,
)
from app.risk_engine import calculate_risk


def get_seed_users():
    return [
        User(
            id="user-admin-001",
            email="admin@firstflush.demo",
            hashed_password=get_password_hash("Admin@123456"),
            full_name="Aarav Deshmukh (Demo Admin)",
            role="admin",
        ),
        User(
            id="user-operator-001",
            email="operator@firstflush.demo",
            hashed_password=get_password_hash("Operator@123456"),
            full_name="Rohan Patil (Demo Operator)",
            role="field_operator",
        ),
        User(
            id="user-analyst-001",
            email="analyst@firstflush.demo",
            hashed_password=get_password_hash("Analyst@123456"),
            full_name="Meera Nair (Demo Analyst)",
            role="analyst",
        ),
    ]


def get_seed_locations():
    """
    5 conceptual monitored locations + 1 supporting junction + 1 outfall.
    Conceptual Mumbai-inspired coordinates for demonstration only.
    """
    return [
        MonitoringLocation(
            id="loc-001",
            location_id="MUM-DR-001",
            name="Bandra Bazaar Channel",
            description="Monitored Location 1 — Primary open commercial drain adjacent to street market stalls.",
            latitude=19.0596,
            longitude=72.8310,
            node_type="monitored",
            is_monitored=True,
            is_outfall=False,
            drainage_type="open_channel",
            drainage_width_m=1.8,
            drainage_depth_m=1.2,
            land_use="commercial",
            upstream_connections=[],
            downstream_connections=["junc-001"],
            catchment_area_km2=0.45,
            travel_time_from_depot_min=15,
            is_accessible=True,
        ),
        MonitoringLocation(
            id="loc-002",
            location_id="MUM-DR-002",
            name="Santacruz West Culvert",
            description="Monitored Location 2 — Covered stormwater channel draining high-density residential lanes.",
            latitude=19.0815,
            longitude=72.8345,
            node_type="monitored",
            is_monitored=True,
            is_outfall=False,
            drainage_type="covered_channel",
            drainage_width_m=1.3,
            drainage_depth_m=0.95,
            land_use="residential_dense",
            upstream_connections=[],
            downstream_connections=["junc-001"],
            catchment_area_km2=0.38,
            travel_time_from_depot_min=22,
            is_accessible=True,
        ),
        MonitoringLocation(
            id="loc-003",
            location_id="MUM-DR-003",
            name="Dharavi Link Collector",
            description="Monitored Location 3 — High-capacity mixed-use box culvert feeding main junction.",
            latitude=19.0445,
            longitude=72.8515,
            node_type="monitored",
            is_monitored=True,
            is_outfall=False,
            drainage_type="box_culvert",
            drainage_width_m=2.5,
            drainage_depth_m=1.8,
            land_use="mixed",
            upstream_connections=[],
            downstream_connections=["junc-001"],
            catchment_area_km2=0.92,
            travel_time_from_depot_min=28,
            is_accessible=True,
        ),
        MonitoringLocation(
            id="loc-004",
            location_id="MUM-DR-004",
            name="Worli Market Nala",
            description="Monitored Location 4 — Open market-adjacent nala with recurrent plastic film & bottle load.",
            latitude=19.0195,
            longitude=72.8195,
            node_type="monitored",
            is_monitored=True,
            is_outfall=False,
            drainage_type="open_nala",
            drainage_width_m=3.0,
            drainage_depth_m=2.0,
            land_use="market",
            upstream_connections=[],
            downstream_connections=["outfall-001"],
            catchment_area_km2=0.65,
            travel_time_from_depot_min=18,
            is_accessible=True,
        ),
        MonitoringLocation(
            id="loc-005",
            location_id="MUM-DR-005",
            name="Mahim Causeway Screen",
            description="Monitored Location 5 — Pre-outfall interception grate capturing floating packaging prior to bay discharge.",
            latitude=19.0385,
            longitude=72.8405,
            node_type="monitored",
            is_monitored=True,
            is_outfall=False,
            drainage_type="open_channel",
            drainage_width_m=2.8,
            drainage_depth_m=1.7,
            land_use="mixed",
            upstream_connections=["junc-001"],
            downstream_connections=["outfall-001"],
            catchment_area_km2=1.45,
            travel_time_from_depot_min=12,
            is_accessible=True,
        ),
        # Supporting network nodes (NOT part of the 5 monitored inspection locations)
        MonitoringLocation(
            id="junc-001",
            location_id="MUM-JUNC-A",
            name="Central Catchment Junction",
            description="Supporting hydraulic junction merging upstream monitored tributaries toward Mahim Causeway Screen.",
            latitude=19.0510,
            longitude=72.8410,
            node_type="junction",
            is_monitored=False,
            is_outfall=False,
            drainage_type="junction",
            drainage_width_m=3.4,
            drainage_depth_m=2.2,
            land_use="mixed",
            upstream_connections=["loc-001", "loc-002", "loc-003"],
            downstream_connections=["loc-005"],
            catchment_area_km2=1.75,
            travel_time_from_depot_min=16,
            is_accessible=False,
            accessibility_note="Sub-surface confluence chamber; not an active manual cleaning station.",
        ),
        MonitoringLocation(
            id="outfall-001",
            location_id="MUM-OUT-01",
            name="Conceptual Bay Outfall",
            description="Conceptual receiving-water coastal boundary outfall where catchment runoff meets the Arabian Sea.",
            latitude=19.0310,
            longitude=72.8300,
            node_type="outfall",
            is_monitored=False,
            is_outfall=True,
            drainage_type="outfall",
            drainage_width_m=4.5,
            drainage_depth_m=2.8,
            land_use="open",
            upstream_connections=["loc-004", "loc-005"],
            downstream_connections=[],
            catchment_area_km2=2.80,
            travel_time_from_depot_min=20,
            is_accessible=False,
            accessibility_note="Tidal coastal outfall — active entry restricted.",
        ),
    ]


def get_seed_observations(operator_id: str):
    now = datetime.utcnow()
    return [
        Observation(
            id="obs-seed-001",
            location_id="loc-004",
            observer_id=operator_id,
            observation_date=now - timedelta(hours=8),
            drainage_condition="mostly_blocked",
            blockage_percentage=62.0,
            water_level="moderate",
            surrounding_cleanliness="poor",
            plastic_accumulation="very_heavy",
            litter_categories=["PET bottles", "HDPE bags", "Packaging film", "Food wrappers"],
            cleaning_performed=True,
            cleaning_method="manual_with_net",
            cleaning_duration_min=75,
            measured_weight_kg=14.6,
            weight_is_measured=True,
            ai_review_status="not_analyzed",
            notes="Sample observation: dense packaging accumulation cleared before forecast rain onset; weighed on portable hanging scale.",
            status="submitted",
        ),
        Observation(
            id="obs-seed-002",
            location_id="loc-001",
            observer_id=operator_id,
            observation_date=now - timedelta(hours=18),
            drainage_condition="partially_blocked",
            blockage_percentage=40.0,
            water_level="low",
            surrounding_cleanliness="poor",
            plastic_accumulation="heavy",
            litter_categories=["PET bottles", "Food containers", "Sachets"],
            cleaning_performed=True,
            cleaning_method="manual_removal",
            cleaning_duration_min=45,
            measured_weight_kg=6.4,
            weight_is_measured=True,
            ai_review_status="not_analyzed",
            notes="Sample observation: commercial lane debris sweep completed.",
            status="submitted",
        ),
        Observation(
            id="obs-seed-003",
            location_id="loc-005",
            observer_id=operator_id,
            observation_date=now - timedelta(days=1),
            drainage_condition="partially_blocked",
            blockage_percentage=32.0,
            water_level="moderate",
            surrounding_cleanliness="moderate",
            plastic_accumulation="moderate",
            litter_categories=["Packaging film", "PET bottles"],
            cleaning_performed=False,
            weight_is_measured=False,
            ai_review_status="not_analyzed",
            notes="Sample observation: inspection only — moderate floating film accumulating against grate.",
            status="submitted",
        ),
        Observation(
            id="obs-seed-004",
            location_id="loc-002",
            observer_id=operator_id,
            observation_date=now - timedelta(days=2),
            drainage_condition="mostly_clear",
            blockage_percentage=14.0,
            water_level="low",
            surrounding_cleanliness="good",
            plastic_accumulation="light",
            litter_categories=["Sachets", "Food wrappers"],
            cleaning_performed=False,
            weight_is_measured=False,
            ai_review_status="not_analyzed",
            notes="Sample observation: residential culvert mostly clear.",
            status="submitted",
        ),
    ]


def get_seed_risk_assessments():
    now = datetime.utcnow()
    configs = [
        ("loc-004", 24.0, 12.0, 0.90, 0.80, "market"),
        ("loc-001", 24.0, 12.0, 0.75, 0.58, "commercial"),
        ("loc-003", 24.0, 12.0, None, None, "mixed"),  # Deliberately missing recent field observation!
        ("loc-005", 24.0, 12.0, 0.55, 0.52, "mixed"),
        ("loc-002", 24.0, 12.0, 0.25, 0.22, "residential_dense"),
    ]
    assessments = []
    for loc_id, rain, dry, plastic, drain, land_use in configs:
        res = calculate_risk(rain, dry, plastic, drain, land_use)
        assessments.append(
            RiskAssessment(
                id=str(uuid.uuid4()),
                location_id=loc_id,
                assessment_date=now - timedelta(minutes=30),
                rainfall_intensity_mm_hr=rain,
                antecedent_dry_days=dry,
                historical_plastic_score=plastic,
                drainage_condition_score=drain,
                land_use_score=res["factor_contributions"]["land_use"]["raw_value"],
                total_risk_score=res["total_risk_score"],
                risk_category=res["risk_category"],
                factor_contributions=res["factor_contributions"],
                missing_data_warnings=res["missing_data_warnings"],
                data_sources={"rainfall": "demo-scenario", "field_obs": "seeded-sample" if plastic is not None else "missing"},
                scenario_type="simulated",
                scoring_version=res["scoring_version"],
            )
        )
    return assessments


def get_seed_forecasts():
    now = datetime.utcnow().replace(minute=0, second=0, microsecond=0)
    entries = []
    for offset in range(-12, 36):
        t = now + timedelta(hours=offset)
        is_past = offset < 0
        if is_past:
            precip = 0.0 if offset < -3 else round(0.4 + (offset + 3) * 0.2, 1)
            prob = 15.0
        else:
            if offset < 4:
                precip = 0.5
                prob = 30.0
            elif offset < 10:
                precip = round(6.5 + (offset - 4) * 3.8, 1)
                prob = 85.0
            elif offset < 16:
                precip = round(26.0 - (offset - 10) * 2.5, 1)
                prob = 75.0
            else:
                precip = max(0.0, round(8.0 - (offset - 16) * 0.6, 1))
                prob = 40.0

        entries.append(
            ForecastData(
                id=str(uuid.uuid4()),
                source="demo-scenario",
                retrieval_timestamp=now,
                forecast_time=t,
                latitude=19.0760,
                longitude=72.8777,
                precipitation_mm=precip,
                precipitation_probability=prob,
                temperature_c=round(28.4 - min(precip * 0.08, 2.5), 1),
                wind_speed_kmh=round(14.0 + precip * 0.4, 1),
                humidity_pct=round(min(96.0, 74.0 + precip * 0.7), 1),
                weather_code=63 if precip > 10 else (51 if precip > 0.5 else 2),
                data_kind="observed" if is_past else "forecast",
                is_demo_data=True,
            )
        )
    return entries


def get_seed_requests(admin_id: str, operator_id: str, analyst_id: str):
    now = datetime.utcnow()
    return [
        Request(
            id="req-seed-001",
            request_number="REQ-261126-W01",
            location_id="loc-004",
            request_type="preventive_cleaning",
            title="Pre-monsoon grate & channel clearance at Worli Market Nala",
            description="High accumulated packaging load identified prior to forecasted evening rainfall pulse.",
            priority="critical",
            created_by=analyst_id,
            assigned_to=operator_id,
            status="assigned",
            activity_history=[
                {"action": "created", "by": "Meera Nair (Demo Analyst)", "at": (now - timedelta(hours=5)).isoformat()},
                {"action": "status_changed_to_submitted", "by": "Meera Nair (Demo Analyst)", "at": (now - timedelta(hours=4, minutes=45)).isoformat()},
                {"action": "status_changed_to_under_review", "by": "Aarav Deshmukh (Demo Admin)", "at": (now - timedelta(hours=4, minutes=20)).isoformat()},
                {"action": "status_changed_to_approved", "by": "Aarav Deshmukh (Demo Admin)", "at": (now - timedelta(hours=4)).isoformat()},
                {"action": "assigned", "by": "Aarav Deshmukh (Demo Admin)", "assigned_to": operator_id, "at": (now - timedelta(hours=3, minutes=50)).isoformat()},
            ],
        ),
        Request(
            id="req-seed-002",
            request_number="REQ-261126-D03",
            location_id="loc-003",
            request_type="inspection",
            title="Missing baseline field inspection at Dharavi Link Collector",
            description="Risk assessment flagged missing recent plastic & drainage observation data.",
            priority="high",
            created_by=operator_id,
            status="submitted",
            activity_history=[
                {"action": "created", "by": "Rohan Patil (Demo Operator)", "at": (now - timedelta(hours=2)).isoformat()},
                {"action": "status_changed_to_submitted", "by": "Rohan Patil (Demo Operator)", "at": (now - timedelta(hours=1, minutes=55)).isoformat()},
            ],
        ),
    ]


def get_seed_recovery(operator_id: str, analyst_id: str):
    now = datetime.utcnow()
    return [
        RecoveryRecord(
            id="rec-seed-001",
            recovery_number="REC-261126-001",
            observation_id="obs-seed-001",
            location_id="loc-004",
            collection_date=now - timedelta(hours=7),
            collector_id=operator_id,
            material_categories=["PET bottles", "HDPE bags", "Packaging film"],
            measured_weight_kg=14.6,
            weight_is_verified=False,
            photo_evidence_urls=[],
            verification_status="pending",
            transfer_destination="Pending Partner Assignment",
            partner_accepted=False,
            qr_code_data=json.dumps({"recovery_number": "REC-261126-001", "location": "MUM-DR-004", "weight_kg": 14.6}),
            notes="Awaiting scale ticket photo upload before analyst verification.",
        ),
        RecoveryRecord(
            id="rec-seed-002",
            recovery_number="REC-261126-002",
            observation_id="obs-seed-002",
            location_id="loc-001",
            collection_date=now - timedelta(hours=16),
            collector_id=operator_id,
            material_categories=["PET bottles", "Food containers"],
            measured_weight_kg=6.4,
            weight_is_verified=False,
            photo_evidence_urls=[],
            verification_status="pending",
            transfer_destination="Local Municipal MRF (Illustrative)",
            partner_accepted=False,
            qr_code_data=json.dumps({"recovery_number": "REC-261126-002", "location": "MUM-DR-001", "weight_kg": 6.4}),
            notes="Weighed on field scale; requires photographic evidence before verified or partner-accepted status.",
        ),
    ]


def get_seed_rain_events(analyst_id: str):
    now = datetime.utcnow()
    return [
        RainEvent(
            id="rain-seed-001",
            event_type="forecast",
            title="Evening Monsoon Surge Scenario (Demo)",
            start_time=now + timedelta(hours=4),
            end_time=now + timedelta(hours=12),
            intensity_mm_hr=24.0,
            total_mm=112.0,
            was_forecast=True,
            forecast_deviation_mm=0.0,
            affected_location_ids=["loc-001", "loc-004", "loc-005"],
            is_simulated_trigger=True,
            notes="Illustrative forecast event used for RainClock planning demonstration.",
            created_by=analyst_id,
        )
    ]
