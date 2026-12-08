from datetime import datetime, timedelta
import os
import tempfile

import pytest
from httpx import ASGITransport, AsyncClient

os.environ["ENVIRONMENT"] = "test"
TEST_DB = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{TEST_DB.name}"
os.environ["UPLOAD_DIR"] = tempfile.mkdtemp(prefix="ff_uploads_")

from app.database import init_db  # noqa: E402
from app.rainclock import schedule_interventions  # noqa: E402
from app.risk_engine import calculate_risk, get_risk_category  # noqa: E402
from app.time_utils import utc_now  # noqa: E402
from main import app, seed_initial_data  # noqa: E402


# ---------- UNIT TESTS: RISK SCORING ----------

def test_risk_weighted_calculation_exact():
    # 50 mm/hr -> 1.0 (30%), 30 dry days -> 1.0 (20%), 1.0 plastic (20%), 1.0 drain (15%), market -> 0.90 (15%)
    res = calculate_risk(50.0, 30.0, 1.0, 1.0, "market")
    # 100 * (0.30*1 + 0.20*1 + 0.20*1 + 0.15*1 + 0.15*0.9) = 98.5
    assert res["total_risk_score"] == 98.5
    assert res["risk_category"] == "critical"
    assert res["is_calibrated_probability"] is False
    assert res["missing_data_warnings"] == []


def test_risk_category_thresholds():
    assert get_risk_category(0) == "low"
    assert get_risk_category(25) == "low"
    assert get_risk_category(26) == "moderate"
    assert get_risk_category(50) == "moderate"
    assert get_risk_category(51) == "high"
    assert get_risk_category(75) == "high"
    assert get_risk_category(76) == "critical"
    assert get_risk_category(100) == "critical"


def test_risk_missing_inputs_not_silently_zeroed():
    res = calculate_risk(
        rainfall_intensity_mm_hr=None,
        antecedent_dry_days=None,
        historical_plastic_score=None,
        drainage_condition_score=None,
        land_use="market",
    )
    # Only land_use (0.90) is available -> should NOT average in zeros for missing inputs!
    assert res["total_risk_score"] == 90.0
    assert len(res["missing_data_warnings"]) == 4
    assert res["factor_contributions"]["rainfall_intensity"]["status"] == "missing"
    assert res["completeness_pct"] == 15.0


def test_risk_all_missing_returns_none():
    res = calculate_risk(None, None, None, None, None)
    assert res["total_risk_score"] is None
    assert res["risk_category"] is None
    assert len(res["missing_data_warnings"]) >= 5


# ---------- UNIT TESTS: RAINCLOCK SCHEDULER ----------

def test_rainclock_respects_arrival_and_team_count():
    now = datetime(2026, 11, 26, 10, 0, 0)
    locs = [
        {"id": "1", "location_id": "MUM-DR-001", "name": "Site 1", "risk_score": 88, "risk_category": "critical", "is_accessible": True, "travel_time_from_depot_min": 15},
        {"id": "2", "location_id": "MUM-DR-002", "name": "Site 2", "risk_score": 72, "risk_category": "high", "is_accessible": True, "travel_time_from_depot_min": 15},
        {"id": "3", "location_id": "MUM-DR-003", "name": "Site 3", "risk_score": 45, "risk_category": "moderate", "is_accessible": True, "travel_time_from_depot_min": 15},
    ]
    # 110 min window - 15 min buffer = 95 min usable. Each task takes 15 + 20 + 50 = 85 min.
    plan_1_team = schedule_interventions(
        locs, rainfall_start=now + timedelta(minutes=110),
        num_teams=1, inspection_duration_min=20, cleaning_duration_min=50, travel_time_min=15, current_time=now,
    )
    plan_2_teams = schedule_interventions(
        locs, rainfall_start=now + timedelta(minutes=110),
        num_teams=2, inspection_duration_min=20, cleaning_duration_min=50, travel_time_min=15, current_time=now,
    )
    assert sum(len(t["tasks"]) for t in plan_1_team["assignments"]) == 1
    assert sum(len(t["tasks"]) for t in plan_2_teams["assignments"]) == 2

    # Shorter arrival window makes schedule impossible
    plan_tight = schedule_interventions(
        locs, rainfall_start=now + timedelta(minutes=30),
        num_teams=2, inspection_duration_min=20, cleaning_duration_min=50, travel_time_min=15, current_time=now,
    )
    assert len(plan_tight["assignments"]) == 0
    assert len(plan_tight["unassigned"]) == 3


def test_rainclock_blocks_unsafe_active_rain():
    now = datetime(2026, 11, 26, 10, 0, 0)
    locs = [{"id": "1", "location_id": "MUM-DR-001", "name": "Site 1", "risk_score": 90, "risk_category": "critical", "is_accessible": True}]
    plan = schedule_interventions(locs, rainfall_start=now + timedelta(hours=3), rainfall_active=True, current_time=now)
    assert plan["assignments"] == []
    assert plan["unassigned"][0]["safety_blocked"] is True


# ---------- API INTEGRATION TESTS ----------

@pytest.mark.asyncio
async def test_end_to_end_api_workflows():
    await init_db()
    await seed_initial_data()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Protected routes reject unauthenticated access
        res = await client.get("/api/locations")
        assert res.status_code == 401

        # 2. Register new field operator
        reg_res = await client.post("/api/auth/register", json={
            "email": "tester@firstflush.demo",
            "password": "Tester123!",
            "full_name": "QA Tester",
            "role": "field_operator",
        })
        assert reg_res.status_code == 201
        op_token = reg_res.json()["access_token"]
        op_headers = {"Authorization": f"Bearer {op_token}"}

        # 3. Sign in seeded admin
        adm_res = await client.post("/api/auth/login", json={
            "email": "admin@firstflush.demo",
            "password": "Admin@123456",
        })
        assert adm_res.status_code == 200
        adm_token = adm_res.json()["access_token"]
        adm_headers = {"Authorization": f"Bearer {adm_token}"}

        # 4. Five monitored locations + supporting nodes
        locs_res = await client.get("/api/locations", headers=op_headers)
        assert locs_res.status_code == 200
        all_locs = locs_res.json()
        monitored = [l for l in all_locs if l["is_monitored"]]
        assert len(monitored) == 5

        # 5. Reject negative weight on observation
        bad_obs = await client.post("/api/observations", headers=op_headers, json={
            "location_id": "loc-001",
            "observation_date": utc_now().isoformat(),
            "measured_weight_kg": -4.5,
            "weight_is_measured": True,
            "status": "submitted",
        })
        assert bad_obs.status_code == 400

        # 6. Create valid observation + upload valid PNG image + check vision unavailable state
        good_obs = await client.post("/api/observations", headers=op_headers, json={
            "location_id": "loc-003",
            "observation_date": utc_now().isoformat(),
            "drainage_condition": "partially_blocked",
            "blockage_percentage": 45.0,
            "plastic_accumulation": "heavy",
            "litter_categories": ["PET bottles"],
            "cleaning_performed": True,
            "measured_weight_kg": 9.25,
            "weight_is_measured": True,
            "status": "submitted",
        })
        assert good_obs.status_code == 201
        obs_id = good_obs.json()["id"]

        minimal_png = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc`\x00\x00\x00\x02\x00\x01H\xaf\xa4q\x00\x00\x00\x00IEND\xaeB`\x82"
        up_res = await client.post(
            f"/api/observations/{obs_id}/upload/before",
            headers=op_headers,
            files={"file": ("test.png", minimal_png, "image/png")},
        )
        assert up_res.status_code == 200

        vis_res = await client.post(f"/api/vision/analyze/{obs_id}?photo_type=before", headers=op_headers)
        assert vis_res.status_code == 200
        assert vis_res.json()["status"] == "unavailable"

        # 7. Request workflow & RBAC enforcement
        req_res = await client.post("/api/requests", headers=op_headers, json={
            "location_id": "loc-001",
            "request_type": "preventive_cleaning",
            "title": "QA Cleanup Request",
            "priority": "high",
        })
        assert req_res.status_code == 201
        req_id = req_res.json()["id"]

        # Submit -> Under review
        assert (await client.put(f"/api/requests/{req_id}", headers=op_headers, json={"status": "submitted"})).status_code == 200
        assert (await client.put(f"/api/requests/{req_id}", headers=op_headers, json={"status": "under_review"})).status_code == 200
        # Field operator CANNOT approve
        assert (await client.put(f"/api/requests/{req_id}", headers=op_headers, json={"status": "approved"})).status_code == 403
        # Admin CAN approve
        assert (await client.put(f"/api/requests/{req_id}", headers=adm_headers, json={"status": "approved"})).status_code == 200
        # Invalid transition rejected
        assert (await client.put(f"/api/requests/{req_id}", headers=adm_headers, json={"status": "draft"})).status_code == 400

        # 8. Recovery verification requires photo evidence
        rec_res = await client.post("/api/recovery", headers=op_headers, json={
            "location_id": "loc-001",
            "collection_date": utc_now().isoformat(),
            "material_categories": ["PET bottles"],
            "measured_weight_kg": 9.25,
        })
        assert rec_res.status_code == 201
        rec_id = rec_res.json()["id"]

        # Cannot verify without photo evidence
        assert (await client.put(f"/api/recovery/{rec_id}/verify", headers=adm_headers)).status_code == 400

        # Upload evidence then verify + partner accept
        ev_res = await client.post(
            f"/api/recovery/{rec_id}/upload-evidence",
            headers=op_headers,
            files={"file": ("receipt.png", minimal_png, "image/png")},
        )
        assert ev_res.status_code == 200
        ver_res = await client.put(f"/api/recovery/{rec_id}/verify", headers=adm_headers)
        assert ver_res.status_code == 200
        assert ver_res.json()["verification_status"] == "verified"

        pa_res = await client.put(f"/api/recovery/{rec_id}/partner-accept", headers=adm_headers, json={
            "transfer_destination": "Coastal MRF Test",
            "receipt_reference": "RCPT-2026-009",
        })
        assert pa_res.status_code == 200
        assert pa_res.json()["partner_accepted"] is True

        # 9. Unexpected rainfall endpoint creates post-rain inspection requests & places active cleaning on safety_hold
        unexp_res = await client.post("/api/forecast/unexpected-rainfall", headers=adm_headers, json={
            "event_type": "unexpected",
            "title": "QA Sudden Squall",
            "start_time": utc_now().isoformat(),
            "intensity_mm_hr": 32.0,
            "total_mm": 40.0,
            "is_simulated_trigger": True,
        })
        assert unexp_res.status_code == 200
        assert "ACTIVE_DRAIN_ENTRY_SUSPENDED" in unexp_res.json()["safety_protocol"]
        assert len(unexp_res.json()["generated_requests"]) >= 1
        assert (await client.get(f"/api/requests/{req_id}", headers=adm_headers)).json()["status"] == "safety_hold"

@pytest.mark.asyncio
async def test_rainclock_signed_dispatch_rejects_tampering_replay_and_overlap():
    await init_db()
    await seed_initial_data()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        login = await client.post("/api/auth/login", json={"email": "admin@firstflush.demo", "password": "Admin@123456"})
        headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
        inputs = {"rainfall_start_time": (utc_now() + timedelta(hours=5)).isoformat(), "num_teams": 2}
        plan = (await client.post("/api/rainclock/plan", json=inputs, headers=headers)).json()
        assert (await client.get("/api/auth/me", headers={"Authorization": f"Bearer {plan['plan_token']}"})).status_code == 401
        tasks = [task for crew in plan["assignments"] for task in crew["tasks"]]
        payload = {"assignments": tasks, "plan_token": plan["plan_token"], "human_approved": True}
        altered = [dict(task) for task in tasks]
        altered[0]["team_id"] = "tampered"
        assert (await client.post("/api/rainclock/dispatch", json={**payload, "assignments": altered}, headers=headers)).status_code == 400
        assert (await client.post("/api/rainclock/dispatch", json={**payload, "human_approved": False}, headers=headers)).status_code == 400
        assert (await client.post("/api/rainclock/dispatch", json=payload, headers=headers)).status_code == 200
        assert (await client.post("/api/rainclock/dispatch", json=payload, headers=headers)).status_code == 409
        second = (await client.post("/api/rainclock/plan", json=inputs, headers=headers)).json()
        second_payload = {"assignments": [t for crew in second["assignments"] for t in crew["tasks"]], "plan_token": second["plan_token"], "human_approved": True}
        assert (await client.post("/api/rainclock/dispatch", json=second_payload, headers=headers)).status_code == 409
        locked = (await client.post("/api/rainclock/plan", json={**inputs, "rainfall_active": True}, headers=headers)).json()
        assert (await client.post("/api/rainclock/dispatch", json={"assignments": [], "plan_token": locked["plan_token"], "human_approved": True}, headers=headers)).status_code == 400


@pytest.mark.asyncio
async def test_rainclock_dispatch_accepts_js_integer_elided_floats():
    import asyncio
    from app.routers.rainclock import _task_hash

    # Whole-valued floats and ints normalize identically; fractional values, booleans & tampered values stay distinct
    assert _task_hash([{"buffer_before_rain_min": 112.0, "risk_score": 60.0}]) == _task_hash(
        [{"buffer_before_rain_min": 112, "risk_score": 60}]
    )
    assert _task_hash([{"buffer_before_rain_min": 112.5}]) != _task_hash([{"buffer_before_rain_min": 112.0}])
    assert _task_hash([{"buffer_before_rain_min": 112.01}]) != _task_hash([{"buffer_before_rain_min": 112.0}])
    assert _task_hash([{"feasible": True}]) != _task_hash([{"feasible": 1}])

    await init_db()
    await seed_initial_data()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        demo = await client.post("/api/demo/start", json={"role": "admin"})
        assert demo.status_code == 200
        demo_headers = {"Authorization": f"Bearer {demo.json()['access_token']}"}
        plan_inputs = {"rainfall_start_time": (utc_now() + timedelta(hours=3, minutes=30)).isoformat(), "num_teams": 2}
        plan = (await client.post("/api/rainclock/plan", json=plan_inputs, headers=demo_headers)).json()
        tasks = [task for crew in plan["assignments"] for task in crew["tasks"]]
        js_roundtrip_tasks = [
            {k: (int(v) if isinstance(v, float) and v.is_integer() else v) for k, v in t.items()}
            for t in tasks
        ]

        # Field operator role must still be rejected with 403
        op_demo = await client.post("/api/demo/role", json={"role": "field_operator"}, headers=demo_headers)
        assert op_demo.status_code == 200
        op_headers = {"Authorization": f"Bearer {op_demo.json()['access_token']}"}
        assert (
            await client.post(
                "/api/rainclock/dispatch",
                json={"assignments": js_roundtrip_tasks, "plan_token": plan["plan_token"], "human_approved": True},
                headers=op_headers,
            )
        ).status_code == 403

        # Switch back to admin; fractional modification still fails hash verification (400)
        adm_demo = await client.post("/api/demo/role", json={"role": "admin"}, headers=op_headers)
        assert adm_demo.status_code == 200
        demo_headers = {"Authorization": f"Bearer {adm_demo.json()['access_token']}"}
        frac_tampered = [dict(t) for t in js_roundtrip_tasks]
        frac_tampered[0]["buffer_before_rain_min"] = float(frac_tampered[0]["buffer_before_rain_min"]) + 0.5
        assert (
            await client.post(
                "/api/rainclock/dispatch",
                json={"assignments": frac_tampered, "plan_token": plan["plan_token"], "human_approved": True},
                headers=demo_headers,
            )
        ).status_code == 400

        # Exact JS-roundtripped assignments succeed (200), then replay fails (409)
        res = await client.post(
            "/api/rainclock/dispatch",
            json={"assignments": js_roundtrip_tasks, "plan_token": plan["plan_token"], "human_approved": True},
            headers=demo_headers,
        )
        assert res.status_code == 200
        assert res.json()["dispatched_count"] == 2
        assert (
            await client.post(
                "/api/rainclock/dispatch",
                json={"assignments": js_roundtrip_tasks, "plan_token": plan["plan_token"], "human_approved": True},
                headers=demo_headers,
            )
        ).status_code == 409

        # Concurrent demo reset + simultaneous authenticated navigation API reads never hit 401 or partial state
        reset_task = client.post("/api/demo/reset", json={}, headers=demo_headers)
        read_tasks = [
            client.get("/api/demo/state", headers=demo_headers),
            client.get("/api/locations?monitored_only=true", headers=demo_headers),
            client.get("/api/analytics/summary", headers=demo_headers),
            client.get("/api/requests?limit=20", headers=demo_headers),
            client.get("/api/recovery", headers=demo_headers),
        ]
        results = await asyncio.gather(reset_task, *read_tasks)
        assert results[0].status_code == 200
        for r in results[1:]:
            assert r.status_code == 200
        assert len((await client.get("/api/requests", headers=demo_headers)).json()) == 5
        assert len((await client.get("/api/recovery", headers=demo_headers)).json()) == 2
