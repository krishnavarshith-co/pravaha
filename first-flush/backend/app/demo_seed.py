"""
Deterministic, repeatable seeding & scenario orchestration for isolated PRAVAHA demo sessions.

Every record seeded here belongs strictly to an isolated per-session SQLite database
and is explicitly marked as simulated demonstration data. Real production records in
firstflush.db are never touched.
"""

from datetime import timedelta
import json
import secrets
import uuid

from sqlalchemy import delete, desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_password_hash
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
from app.risk_engine import DRAINAGE_TYPE_BASELINE, calculate_risk
from app.time_utils import utc_now
from app.routers.risk import DRAINAGE_CONDITION_SCORES, PLASTIC_ACCUMULATION_SCORES

SCENARIO_TITLE = "Mumbai Coastal Intelligence — First Flush Scenario"

SCENARIO_DEFINITIONS = {
    "normal": {
        "label": "Normal Conditions",
        "observed_mm_hr": 0.0,
        "forecast_peak_mm_hr": 4.5,
        "dry_days": 14.0,
        "lead_hours": 6.0,
        "lockout": False,
        "cleared": True,
    },
    "forecast": {
        "label": "Forecast Rainfall",
        "observed_mm_hr": 0.8,
        "forecast_peak_mm_hr": 26.0,
        "dry_days": 12.0,
        "lead_hours": 3.5,
        "lockout": False,
        "cleared": True,
    },
    "unexpected": {
        "label": "Unexpected Rainfall",
        "observed_mm_hr": 34.0,
        "forecast_peak_mm_hr": 34.0,
        "dry_days": 12.0,
        "lead_hours": 0.0,
        "lockout": True,
        "cleared": False,
    },
    "recovery": {
        "label": "Post-Rain Recovery",
        "observed_mm_hr": 0.4,
        "forecast_peak_mm_hr": 2.0,
        "dry_days": 0.0,
        "lead_hours": 6.0,
        "lockout": False,
        "cleared": True,
    },
}


def get_demo_users():
    # Isolated demo credentials cannot be used on production endpoints and are never returned to clients.
    ephemeral_secret = secrets.token_urlsafe(24)
    dummy_hash = get_password_hash(ephemeral_secret)
    return [
        User(
            id="demo-admin-001",
            email="demo.admin@pravaha.demo",
            hashed_password=dummy_hash,
            full_name="Aarav Deshmukh (Demo Admin)",
            role="admin",
        ),
        User(
            id="demo-operator-001",
            email="demo.operator@pravaha.demo",
            hashed_password=dummy_hash,
            full_name="Rohan Patil (Demo Operator)",
            role="field_operator",
        ),
        User(
            id="demo-analyst-001",
            email="demo.analyst@pravaha.demo",
            hashed_password=dummy_hash,
            full_name="Meera Nair (Demo Analyst)",
            role="analyst",
        ),
    ]


def get_demo_locations():
    return [
        MonitoringLocation(
            id="loc-001",
            location_id="MUM-DR-001",
            name="Bandra Bazaar Channel",
            description="Monitored Location 1 — Primary open commercial drain adjacent to street market stalls (Conceptual Demo).",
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
            travel_time_from_depot_min=20,
            is_accessible=True,
        ),
        MonitoringLocation(
            id="loc-002",
            location_id="MUM-DR-002",
            name="Santacruz West Culvert",
            description="Monitored Location 2 — Covered stormwater channel draining high-density residential lanes (Conceptual Demo).",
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
            travel_time_from_depot_min=20,
            is_accessible=True,
        ),
        MonitoringLocation(
            id="loc-003",
            location_id="MUM-DR-003",
            name="Dharavi Link Collector",
            description="Monitored Location 3 — High-capacity mixed-use box culvert feeding main junction (Conceptual Demo).",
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
            travel_time_from_depot_min=24,
            is_accessible=True,
        ),
        MonitoringLocation(
            id="loc-004",
            location_id="MUM-DR-004",
            name="Worli Market Nala",
            description="Monitored Location 4 — Open market-adjacent nala with recurrent plastic film & bottle load (Conceptual Demo).",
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
            description="Monitored Location 5 — Pre-outfall interception grate capturing floating packaging prior to bay discharge (Conceptual Demo).",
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
            travel_time_from_depot_min=15,
            is_accessible=True,
        ),
        MonitoringLocation(
            id="junc-001",
            location_id="MUM-JUNC-A",
            name="Drainage Junction",
            description="Supporting hydraulic junction merging upstream monitored tributaries toward Mahim Causeway Screen (Conceptual Demo).",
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
            name="Coastal Outfall",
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


def get_demo_observations(operator_id: str):
    now = utc_now()
    # 8 deterministic field observations totaling exactly 21.0 kg measured sample collection.
    return [
        Observation(
            id="obs-demo-001",
            location_id="loc-004",
            observer_id=operator_id,
            observation_date=now - timedelta(hours=3),
            drainage_condition="mostly_blocked",
            blockage_percentage=68.0,
            water_level="moderate",
            surrounding_cleanliness="poor",
            plastic_accumulation="very_heavy",
            litter_categories=["PET bottles", "HDPE bags", "Packaging film", "Food wrappers"],
            before_photo_url="/assets/demo/worli-before.png",
            after_photo_url="/assets/demo/worli-after.png",
            cleaning_performed=True,
            cleaning_method="manual_with_net",
            cleaning_duration_min=55,
            measured_weight_kg=14.6,
            weight_is_measured=True,
            ai_review_status="not_analyzed",
            notes=(
                "[Simulated Demo Record · 12-day antecedent dry period] Dense market-adjacent packaging film and PET accumulation "
                "cleared from Worli Market Nala prior to forecast rain onset; weighed on portable hanging scale. Sample photos are "
                "demonstration evidence, not actual project field evidence."
            ),
            status="submitted",
        ),
        Observation(
            id="obs-demo-002",
            location_id="loc-001",
            observer_id=operator_id,
            observation_date=now - timedelta(hours=6),
            drainage_condition="partially_blocked",
            blockage_percentage=42.0,
            water_level="low",
            surrounding_cleanliness="poor",
            plastic_accumulation="heavy",
            litter_categories=["PET bottles", "Food containers", "Sachets"],
            before_photo_url="/assets/demo/bandra-before.png",
            after_photo_url="/assets/demo/bandra-after.png",
            cleaning_performed=True,
            cleaning_method="manual_removal",
            cleaning_duration_min=45,
            measured_weight_kg=6.4,
            weight_is_measured=True,
            ai_review_status="not_analyzed",
            notes=(
                "[Simulated Demo Record] Bandra Bazaar Channel commercial lane debris sweep completed; sample photos are "
                "demonstration evidence, not actual project field evidence."
            ),
            status="submitted",
        ),
        Observation(
            id="obs-demo-003",
            location_id="loc-005",
            observer_id=operator_id,
            observation_date=now - timedelta(hours=14),
            drainage_condition="partially_blocked",
            blockage_percentage=36.0,
            water_level="moderate",
            surrounding_cleanliness="moderate",
            plastic_accumulation="moderate",
            litter_categories=["Packaging film", "PET bottles"],
            before_photo_url="/assets/demo/bandra-before.png",
            cleaning_performed=False,
            weight_is_measured=False,
            ai_review_status="not_analyzed",
            notes="[Simulated Demo Record] Pre-outfall grate inspection at Mahim Causeway Screen — cleanup queued before storm.",
            status="submitted",
        ),
        Observation(
            id="obs-demo-004",
            location_id="loc-002",
            observer_id=operator_id,
            observation_date=now - timedelta(days=1, hours=2),
            drainage_condition="mostly_clear",
            blockage_percentage=14.0,
            water_level="low",
            surrounding_cleanliness="good",
            plastic_accumulation="light",
            litter_categories=["Sachets", "Food wrappers"],
            cleaning_performed=False,
            weight_is_measured=False,
            ai_review_status="not_analyzed",
            notes="[Simulated Demo Record] Santacruz West Covered Culvert flow check — low plastic retention.",
            status="submitted",
        ),
        Observation(
            id="obs-demo-005",
            location_id="loc-004",
            observer_id=operator_id,
            observation_date=now - timedelta(days=2),
            drainage_condition="mostly_blocked",
            blockage_percentage=58.0,
            water_level="low",
            surrounding_cleanliness="poor",
            plastic_accumulation="heavy",
            litter_categories=["PET bottles", "Packaging film"],
            before_photo_url="/assets/demo/worli-before.png",
            cleaning_performed=False,
            weight_is_measured=False,
            ai_review_status="not_analyzed",
            notes="[Simulated Demo Record] Dry-period baseline walkover confirming recurring Worli market litter hotspot.",
            status="submitted",
        ),
        Observation(
            id="obs-demo-006",
            location_id="loc-001",
            observer_id=operator_id,
            observation_date=now - timedelta(days=3),
            drainage_condition="partially_blocked",
            blockage_percentage=34.0,
            water_level="low",
            surrounding_cleanliness="moderate",
            plastic_accumulation="moderate",
            litter_categories=["Food wrappers", "Sachets"],
            cleaning_performed=False,
            weight_is_measured=False,
            ai_review_status="not_analyzed",
            notes="[Simulated Demo Record] Bandra Bazaar curb inlet routine observation.",
            status="submitted",
        ),
        Observation(
            id="obs-demo-007",
            location_id="loc-005",
            observer_id=operator_id,
            observation_date=now - timedelta(days=4),
            drainage_condition="partially_blocked",
            blockage_percentage=28.0,
            water_level="moderate",
            surrounding_cleanliness="good",
            plastic_accumulation="moderate",
            litter_categories=["HDPE bags", "PET bottles"],
            cleaning_performed=False,
            weight_is_measured=False,
            ai_review_status="not_analyzed",
            notes="[Simulated Demo Record] Mahim screen routine check prior to dry-spell buildup.",
            status="submitted",
        ),
        Observation(
            id="obs-demo-008",
            location_id="loc-003",
            observer_id=operator_id,
            observation_date=now - timedelta(hours=1),
            drainage_condition="partially_blocked",
            blockage_percentage=46.0,
            water_level="moderate",
            surrounding_cleanliness="moderate",
            plastic_accumulation="heavy",
            litter_categories=["Packaging film", "Food wrappers"],
            cleaning_performed=False,
            weight_is_measured=False,
            ai_review_status="not_analyzed",
            notes="[Simulated Demo Record · Draft] Initial walkover logged for Dharavi Link Collector; awaiting final submission.",
            status="draft",
        ),
    ]


def build_demo_forecast_series(scenario_key: str):
    now = utc_now().replace(minute=0, second=0, microsecond=0)
    cfg = SCENARIO_DEFINITIONS.get(scenario_key, SCENARIO_DEFINITIONS["forecast"])
    entries = []
    for offset in range(-8, 28):
        t = now + timedelta(hours=offset)
        is_past = offset <= 0
        if scenario_key == "normal":
            precip = 0.0 if is_past else round(max(0.0, 1.5 + 3.0 * (1.0 - abs(offset - 10) / 14.0)), 1)
            prob = 15.0 if is_past else 28.0
        elif scenario_key == "unexpected":
            if offset < -1:
                precip = 0.6
                prob = 20.0
            elif offset <= 1:
                precip = 34.0
                prob = 95.0
            elif offset <= 4:
                precip = round(max(4.0, 34.0 - (offset - 1) * 7.5), 1)
                prob = 85.0
            else:
                precip = round(max(0.0, 6.0 - (offset - 4) * 0.5), 1)
                prob = 35.0
        elif scenario_key == "recovery":
            if offset < -4:
                precip = 18.0
            elif offset < -1:
                precip = 6.5
            elif offset <= 0:
                precip = 0.4
            else:
                precip = round(max(0.0, 2.0 - offset * 0.15), 1)
            prob = 25.0 if is_past else 20.0
        else:
            # Default "forecast" First Flush Scenario: 0.8 mm/hr observed now, 26 mm/hr peak after +3.5h
            if offset < -2:
                precip = 0.0
                prob = 10.0
            elif offset <= 0:
                precip = 0.8
                prob = 22.0
            elif offset < 3:
                precip = round(0.8 + offset * 0.4, 1)
                prob = 40.0
            elif offset == 3:
                precip = 4.2
                prob = 68.0
            elif offset == 4:
                precip = 14.5
                prob = 86.0
            elif offset in (5, 6):
                precip = 26.0
                prob = 92.0
            elif offset < 11:
                precip = round(max(2.0, 26.0 - (offset - 6) * 4.5), 1)
                prob = 74.0
            else:
                precip = round(max(0.0, 5.5 - (offset - 11) * 0.45), 1)
                prob = 32.0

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
                temperature_c=round(28.6 - min(precip * 0.07, 2.8), 1),
                wind_speed_kmh=round(13.0 + precip * 0.45, 1),
                humidity_pct=round(min(97.0, 72.0 + precip * 0.7), 1),
                weather_code=65 if precip >= 25 else (63 if precip > 10 else (51 if precip > 0.5 else 2)),
                data_kind="observed" if is_past else "forecast",
                is_demo_data=True,
            )
        )
    return entries


async def recompute_demo_risks(
    db: AsyncSession,
    rainfall_mm_hr: float,
    dry_days: float,
    scenario_type: str,
):
    loc_res = await db.execute(
        select(MonitoringLocation)
        .where(MonitoringLocation.is_monitored == True)
        .order_by(MonitoringLocation.location_id)
    )
    monitored_locations = loc_res.scalars().all()
    now = utc_now()

    for idx, loc in enumerate(monitored_locations):
        obs_res = await db.execute(
            select(Observation)
            .where(Observation.location_id == loc.id)
            .where(Observation.status == "submitted")
            .order_by(desc(Observation.observation_date))
            .limit(1)
        )
        latest_obs = obs_res.scalar_one_or_none()
        plastic_score = (
            PLASTIC_ACCUMULATION_SCORES.get(latest_obs.plastic_accumulation)
            if latest_obs and latest_obs.plastic_accumulation
            else None
        )
        if latest_obs and latest_obs.drainage_condition:
            cond = DRAINAGE_CONDITION_SCORES.get(latest_obs.drainage_condition, 0.5)
            base = DRAINAGE_TYPE_BASELINE.get(loc.drainage_type or "", 0.5)
            drain_score = round(0.7 * cond + 0.3 * base, 3)
        else:
            drain_score = None

        res = calculate_risk(
            rainfall_intensity_mm_hr=rainfall_mm_hr,
            antecedent_dry_days=dry_days,
            historical_plastic_score=plastic_score,
            drainage_condition_score=drain_score,
            land_use=loc.land_use,
        )
        db.add(
            RiskAssessment(
                id=str(uuid.uuid4()),
                location_id=loc.id,
                assessment_date=now + timedelta(seconds=idx),
                rainfall_intensity_mm_hr=rainfall_mm_hr,
                antecedent_dry_days=dry_days,
                historical_plastic_score=plastic_score,
                drainage_condition_score=drain_score,
                land_use_score=res["factor_contributions"]["land_use"]["raw_value"],
                total_risk_score=res["total_risk_score"],
                risk_category=res["risk_category"],
                factor_contributions=res["factor_contributions"],
                missing_data_warnings=res["missing_data_warnings"],
                data_sources={"rainfall": "demo-scenario", "scenario": scenario_type},
                scenario_type=scenario_type,
                scoring_version=res["scoring_version"],
            )
        )


def get_demo_requests(admin_id: str, operator_id: str, analyst_id: str):
    now = utc_now()
    return [
        Request(
            id="req-demo-001",
            request_number="REQ-DEMO-001",
            location_id="loc-004",
            request_type="preventive_cleaning",
            title="Pre-rain grate & channel clearance at Worli Market Nala",
            description="[Simulated Demo] High accumulated packaging load identified prior to forecasted rainfall pulse.",
            priority="critical",
            created_by=analyst_id,
            assigned_to=operator_id,
            status="assigned",
            activity_history=[
                {"action": "created", "by": "Meera Nair (Demo Analyst)", "at": (now - timedelta(hours=5)).isoformat()},
                {"action": "status_changed_to_submitted", "by": "Meera Nair (Demo Analyst)", "at": (now - timedelta(hours=4, minutes=45)).isoformat()},
                {"action": "status_changed_to_under_review", "by": "Aarav Deshmukh (Demo Admin)", "at": (now - timedelta(hours=4, minutes=20)).isoformat()},
                {"action": "status_changed_to_approved", "by": "Aarav Deshmukh (Demo Admin)", "at": (now - timedelta(hours=4)).isoformat()},
                {"action": "assigned", "by": "Aarav Deshmukh (Demo Admin)", "assigned_to_name": "Rohan Patil (Demo Operator)", "at": (now - timedelta(hours=3, minutes=50)).isoformat()},
            ],
        ),
        Request(
            id="req-demo-002",
            request_number="REQ-DEMO-002",
            location_id="loc-001",
            request_type="preventive_cleaning",
            title="Commercial channel pre-storm debris sweep at Bandra Bazaar",
            description="[Simulated Demo] Priority sweep queued along market inlets before evening peak.",
            priority="high",
            created_by=analyst_id,
            assigned_to=operator_id,
            status="in_progress",
            activity_history=[
                {"action": "created", "by": "Meera Nair (Demo Analyst)", "at": (now - timedelta(hours=4)).isoformat()},
                {"action": "assigned", "by": "Aarav Deshmukh (Demo Admin)", "assigned_to_name": "Rohan Patil (Demo Operator)", "at": (now - timedelta(hours=3)).isoformat()},
            ],
        ),
        Request(
            id="req-demo-003",
            request_number="REQ-DEMO-003",
            location_id="loc-005",
            request_type="inspection",
            title="Pre-outfall screen clearance verification at Mahim Causeway",
            description="[Simulated Demo] Scheduled check ahead of forecasted runoff surge.",
            priority="medium",
            created_by=admin_id,
            status="approved",
            activity_history=[
                {"action": "created", "by": "Aarav Deshmukh (Demo Admin)", "at": (now - timedelta(hours=6)).isoformat()},
                {"action": "status_changed_to_approved", "by": "Aarav Deshmukh (Demo Admin)", "at": (now - timedelta(hours=5, minutes=30)).isoformat()},
            ],
        ),
        Request(
            id="req-demo-004",
            request_number="REQ-DEMO-004",
            location_id="loc-003",
            request_type="inspection",
            title="Baseline observation submission for Dharavi Link Collector",
            description="[Simulated Demo] Risk engine flagged missing submitted field plastic & drainage inputs.",
            priority="high",
            created_by=operator_id,
            status="submitted",
            activity_history=[
                {"action": "created", "by": "Rohan Patil (Demo Operator)", "at": (now - timedelta(hours=2)).isoformat()},
                {"action": "status_changed_to_submitted", "by": "Rohan Patil (Demo Operator)", "at": (now - timedelta(hours=1, minutes=50)).isoformat()},
            ],
        ),
        Request(
            id="req-demo-005",
            request_number="REQ-DEMO-005",
            location_id="loc-002",
            request_type="inspection",
            title="Santacruz West Culvert dry-spell readiness check",
            description="[Simulated Demo] Completed routine dry-weather culvert verification.",
            priority="low",
            created_by=operator_id,
            assigned_to=operator_id,
            status="closed",
            activity_history=[
                {"action": "created", "by": "Rohan Patil (Demo Operator)", "at": (now - timedelta(days=1)).isoformat()},
                {"action": "status_changed_to_closed", "by": "Meera Nair (Demo Analyst)", "at": (now - timedelta(hours=20)).isoformat()},
            ],
        ),
    ]


def get_demo_recovery(operator_id: str):
    now = utc_now()
    return [
        RecoveryRecord(
            id="rec-demo-001",
            recovery_number="REC-DEMO-001",
            observation_id="obs-demo-001",
            location_id="loc-004",
            collection_date=now - timedelta(hours=2),
            collector_id=operator_id,
            material_categories=["PET bottles", "HDPE bags", "Packaging film"],
            measured_weight_kg=14.6,
            weight_is_verified=False,
            photo_evidence_urls=[],
            verification_status="pending",
            transfer_destination="Pending Partner Assignment",
            partner_accepted=False,
            qr_code_data=json.dumps({
                "recovery_number": "REC-DEMO-001",
                "location": "MUM-DR-004",
                "location_name": "Worli Market Nala",
                "weight_kg": 14.6,
                "simulated_demo": True,
            }),
            notes="[Simulated Demo Batch] Sample collected from Worli Market Nala; attach demonstration evidence photo and complete analyst verification.",
        ),
        RecoveryRecord(
            id="rec-demo-002",
            recovery_number="REC-DEMO-002",
            observation_id="obs-demo-002",
            location_id="loc-001",
            collection_date=now - timedelta(hours=5),
            collector_id=operator_id,
            material_categories=["PET bottles", "Food containers"],
            measured_weight_kg=6.4,
            weight_is_verified=False,
            photo_evidence_urls=[],
            verification_status="pending",
            transfer_destination="Coastal MRF Partner (Simulated)",
            partner_accepted=False,
            qr_code_data=json.dumps({
                "recovery_number": "REC-DEMO-002",
                "location": "MUM-DR-001",
                "location_name": "Bandra Bazaar Channel",
                "weight_kg": 6.4,
                "simulated_demo": True,
            }),
            notes="[Simulated Demo Batch] Sample collected from Bandra Bazaar Channel; pending photo evidence & analyst verification.",
        ),
    ]


async def seed_demo_database(db: AsyncSession, role: str = "admin"):
    existing = (await db.execute(select(User))).scalars().first()
    if existing:
        return

    users = get_demo_users()
    for u in users:
        db.add(u)
    await db.flush()

    for loc in get_demo_locations():
        db.add(loc)
    await db.flush()

    admin = next(u for u in users if u.role == "admin")
    operator = next(u for u in users if u.role == "field_operator")
    analyst = next(u for u in users if u.role == "analyst")

    for obs in get_demo_observations(operator.id):
        db.add(obs)
    await db.flush()

    for f in build_demo_forecast_series("forecast"):
        db.add(f)

    now = utc_now()
    db.add(
        RainEvent(
            id="rain-demo-001",
            event_type="forecast",
            title="Forecast Coastal Rainfall Pulse (26 mm/hr peak)",
            start_time=now + timedelta(hours=3, minutes=30),
            end_time=now + timedelta(hours=10),
            intensity_mm_hr=26.0,
            total_mm=98.0,
            was_forecast=True,
            forecast_deviation_mm=0.0,
            affected_location_ids=["loc-004", "loc-001", "loc-005"],
            is_simulated_trigger=True,
            notes="Simulated forecast pulse arriving in 3 hours 30 minutes used for RainClock planning demonstration.",
            created_by=analyst.id,
        )
    )

    for req in get_demo_requests(admin.id, operator.id, analyst.id):
        db.add(req)
    for rec in get_demo_recovery(operator.id):
        db.add(rec)

    await db.flush()
    await recompute_demo_risks(db, rainfall_mm_hr=26.0, dry_days=12.0, scenario_type="simulated")

    db.add(
        DemoSessionState(
            id="active",
            scenario_key="forecast",
            scenario_name=SCENARIO_TITLE,
            safety_lockout_active=False,
            supervisor_cleared=True,
            active_rainfall_mm_hr=0.8,
            forecast_peak_mm_hr=26.0,
            dry_days=12.0,
            forecast_lead_hours=3.5,
            active_role=role,
            updated_at=now,
        )
    )

    for entry in [
        AuditLog(
            id=str(uuid.uuid4()),
            user_id=admin.id,
            action="demo_session_initialized",
            entity_type="demo_session",
            entity_id="active",
            details={"scenario": SCENARIO_TITLE, "initial_mode": "forecast", "simulated": True},
            timestamp=now - timedelta(minutes=15),
        ),
        AuditLog(
            id=str(uuid.uuid4()),
            user_id=operator.id,
            action="observation_created",
            entity_type="observation",
            entity_id="obs-demo-001",
            details={"location": "MUM-DR-004", "measured_weight_kg": 14.6, "dry_days": 12, "simulated": True},
            timestamp=now - timedelta(hours=3),
        ),
        AuditLog(
            id=str(uuid.uuid4()),
            user_id=operator.id,
            action="recovery_created",
            entity_type="recovery",
            entity_id="rec-demo-001",
            details={"recovery_number": "REC-DEMO-001", "measured_weight_kg": 14.6, "verification_status": "pending"},
            timestamp=now - timedelta(hours=2),
        ),
    ]:
        db.add(entry)

    await db.commit()


async def apply_demo_scenario(
    db: AsyncSession, scenario_key: str, actor: User, commit: bool = True
):
    if scenario_key not in SCENARIO_DEFINITIONS:
        raise ValueError(f"Unknown scenario '{scenario_key}'. Expected one of {list(SCENARIO_DEFINITIONS.keys())}.")

    cfg = SCENARIO_DEFINITIONS[scenario_key]
    now = utc_now()

    state = await db.get(DemoSessionState, "active")
    if state is None:
        state = DemoSessionState(id="active")
        db.add(state)

    state.scenario_key = scenario_key
    state.scenario_name = SCENARIO_TITLE
    state.safety_lockout_active = cfg["lockout"]
    state.supervisor_cleared = cfg["cleared"]
    state.active_rainfall_mm_hr = cfg["observed_mm_hr"]
    state.forecast_peak_mm_hr = cfg["forecast_peak_mm_hr"]
    state.dry_days = cfg["dry_days"]
    state.forecast_lead_hours = cfg["lead_hours"]
    state.active_role = actor.role
    if cfg["lockout"]:
        state.cleared_by = None
        state.cleared_at = None
        state.clearance_note = None
    state.updated_at = now

    # Refresh hourly simulated forecast data for the active scenario
    await db.execute(delete(ForecastData))
    for entry in build_demo_forecast_series(scenario_key):
        db.add(entry)

    risk_rain = cfg["observed_mm_hr"] if scenario_key == "unexpected" else cfg["forecast_peak_mm_hr"]
    await recompute_demo_risks(db, rainfall_mm_hr=risk_rain, dry_days=cfg["dry_days"], scenario_type=scenario_key)

    if scenario_key == "unexpected":
        await _trigger_unexpected_effects(db, actor, intensity=34.0, now=now)
    elif scenario_key == "recovery":
        # Re-open requests only after post-rain clearance state is active; highlight pending recovery batches
        db.add(
            RainEvent(
                id=str(uuid.uuid4()),
                event_type="forecast",
                title="Post-Rain Receding Flow Observation (0.4 mm/hr)",
                start_time=now - timedelta(hours=3),
                end_time=now,
                intensity_mm_hr=0.4,
                total_mm=18.5,
                was_forecast=True,
                forecast_deviation_mm=0.0,
                affected_location_ids=["loc-004", "loc-001"],
                is_simulated_trigger=True,
                notes="Runoff receded; operational focus shifted to post-rain inspection & recovery batch verification.",
                created_by=actor.id,
            )
        )

    db.add(
        AuditLog(
            id=str(uuid.uuid4()),
            user_id=actor.id,
            action="demo_scenario_switched",
            entity_type="demo_session",
            entity_id=scenario_key,
            details={"scenario": cfg["label"], "rainfall_mm_hr": cfg["observed_mm_hr"], "safety_lockout": cfg["lockout"]},
            timestamp=now,
        )
    )
    if commit:
        await db.commit()
    return state


async def _trigger_unexpected_effects(db: AsyncSession, actor: User, intensity: float, now: datetime):
    state = await db.get(DemoSessionState, "active")
    existing_ev = (
        await db.execute(
            select(RainEvent)
            .where(RainEvent.event_type == "unexpected")
            .order_by(desc(RainEvent.created_at))
            .limit(1)
        )
    ).scalar_one_or_none()

    # Reuse the latest active unexpected event if safety lockout is already active (idempotent trigger)
    if state and state.safety_lockout_active and existing_ev and (now - existing_ev.created_at) < timedelta(hours=2):
        event_id = existing_ev.id
        event_created = False
    else:
        event_id = str(uuid.uuid4())
        event_created = True

    loc_res = await db.execute(
        select(MonitoringLocation)
        .where(MonitoringLocation.is_monitored == True)
        .order_by(MonitoringLocation.location_id)
    )
    monitored_locations = loc_res.scalars().all()
    vulnerable_ids = [l.id for l in monitored_locations if l.location_id in ("MUM-DR-004", "MUM-DR-001", "MUM-DR-003")]

    # Place active preventive cleaning requests into enforceable safety_hold state
    active_reqs = (
        await db.execute(
            select(Request)
            .where(Request.request_type == "preventive_cleaning")
            .where(Request.status.in_(["approved", "assigned", "in_progress"]))
        )
    ).scalars().all()
    for req in active_reqs:
        prev_status = req.status
        req.status = "safety_hold"
        req.source_event_id = event_id
        hist = list(req.activity_history or [])
        hist.append({
            "action": "safety_lockout_suspended_active_drain",
            "previous_status": prev_status,
            "by": actor.full_name,
            "note": f"Moved from '{prev_status}' to 'safety_hold' under {intensity:.0f} mm/hr unexpected rainfall until supervisor clearance.",
            "at": now.isoformat(),
        })
        req.activity_history = hist
        req.updated_at = now

    # Create post-rainfall inspection recommendations without duplicating open requests per station
    existing_post_locs = set(
        (
            await db.execute(
                select(Request.location_id)
                .where(Request.request_type == "post_rainfall_inspection")
                .where(Request.status.notin_(["closed", "cancelled", "rejected"]))
            )
        ).scalars().all()
    )
    created_post_count = 0
    for loc in monitored_locations:
        if loc.id in vulnerable_ids and loc.id not in existing_post_locs:
            req = Request(
                id=str(uuid.uuid4()),
                request_number=f"REQ-POST-{loc.location_id[-3:]}-{uuid.uuid4().hex[:3].upper()}",
                location_id=loc.id,
                request_type="post_rainfall_inspection",
                title=f"Post-Rain Safety Inspection: {loc.name}",
                description=(
                    f"[Simulated Unexpected Rainfall · {intensity:.0f} mm/hr] Safety lockout active. "
                    "Do not enter drains during active flow; inspect grate blockage & recovery weight once supervisor clears post-rain entry."
                ),
                priority="critical" if loc.location_id == "MUM-DR-004" else "high",
                source_event_id=event_id,
                created_by=actor.id,
                status="submitted",
                activity_history=[
                    {
                        "action": "auto_generated_unexpected_rain",
                        "by": actor.full_name,
                        "rain_event_id": event_id,
                        "at": now.isoformat(),
                    }
                ],
            )
            db.add(req)
            created_post_count += 1

    if event_created:
        db.add(
            RainEvent(
                id=event_id,
                event_type="unexpected",
                title=f"Unexpected Coastal Rainfall Event ({intensity:.0f} mm/hr)",
                start_time=now,
                end_time=now + timedelta(hours=2),
                intensity_mm_hr=intensity,
                total_mm=round(intensity * 1.4, 1),
                was_forecast=False,
                forecast_deviation_mm=round(intensity * 1.35, 1),
                affected_location_ids=vulnerable_ids,
                is_simulated_trigger=True,
                notes="Simulated sudden coastal storm trigger — active-drain entry locked out pending supervisor clearance.",
                created_by=actor.id,
            )
        )
        db.add(
            AuditLog(
                id=str(uuid.uuid4()),
                user_id=actor.id,
                action="unexpected_rainfall_safety_lockout",
                entity_type="rain_event",
                entity_id=event_id,
                details={
                    "intensity_mm_hr": intensity,
                    "safety_lockout": True,
                    "affected_requests_count": len(active_reqs),
                    "post_rain_inspections_queued": created_post_count,
                },
                timestamp=now,
            )
        )
    return event_id
