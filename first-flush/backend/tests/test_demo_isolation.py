import asyncio
from datetime import timedelta
import os
import tempfile

import pytest
from httpx import ASGITransport, AsyncClient

os.environ["ENVIRONMENT"] = "test"
if "DATABASE_URL" not in os.environ:
    DEMO_TEST_DB = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
    os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{DEMO_TEST_DB.name}"
if "UPLOAD_DIR" not in os.environ:
    os.environ["UPLOAD_DIR"] = tempfile.mkdtemp(prefix="ff_demo_uploads_")

from app.auth import create_access_token  # noqa: E402
from app.database import cleanup_expired_demo_files, dispose_demo_session, get_demo_db_file, init_db  # noqa: E402
from app.routers.vision import _resolve_observation_photo_path  # noqa: E402
from app.time_utils import utc_now  # noqa: E402
from main import app, seed_initial_data  # noqa: E402


@pytest.mark.asyncio
async def test_demo_isolation_scenarios_safety_lockout_and_reset():
    await init_db()
    await seed_initial_data()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Check real baseline before demo actions
        real_login = await client.post("/api/auth/login", json={
            "email": "admin@firstflush.demo",
            "password": "Admin@123456",
        })
        assert real_login.status_code == 200
        real_headers = {"Authorization": f"Bearer {real_login.json()['access_token']}"}
        real_before = (await client.get("/api/analytics/summary", headers=real_headers)).json()

        # 1. Start isolated demo session as admin without supplying passwords
        demo_start = await client.post("/api/demo/start", json={"role": "admin", "presentation_mode": True})
        assert demo_start.status_code == 200
        demo_payload = demo_start.json()
        assert demo_payload["user"]["is_demo"] is True
        assert demo_payload["user"]["demo_session_id"]
        assert demo_payload["user"]["role"] == "admin"
        demo_headers = {"Authorization": f"Bearer {demo_payload['access_token']}"}

        # 2. Verify canonical initial deterministic Mumbai scenario conditions
        demo_summary = (await client.get("/api/analytics/summary", headers=demo_headers)).json()
        assert demo_summary["active_locations"] == 5
        assert demo_summary["supporting_nodes"] == 2
        assert demo_summary["total_observations"] == 8
        assert demo_summary["submitted_observations"] == 7
        assert demo_summary["total_weight_kg"] == 21.0
        assert demo_summary["verified_weight_kg"] == 0.0
        assert demo_summary["verified_recoveries"] == 0
        assert demo_summary["unverified_recoveries"] == 2
        assert demo_summary["rainclock_feasibility"]["usable_window_minutes"] == 195.0
        assert demo_summary["rainclock_feasibility"]["feasible_count"] == 2
        assert demo_summary["is_demo_session"] is True
        assert len(demo_summary["recovery_traceability"]) == 2
        nums = {r["recovery_number"] for r in demo_summary["recovery_traceability"]}
        assert nums == {"REC-DEMO-001", "REC-DEMO-002"}

        initial_state = (await client.get("/api/demo/state", headers=demo_headers)).json()
        assert initial_state["forecast_peak_mm_hr"] == 26.0
        assert initial_state["dry_days"] == 12.0
        assert initial_state["forecast_lead_hours"] == 3.5

        # 3. Switch to Field Operator inside same isolated session and confirm server RBAC enforcement
        op_switch = await client.post("/api/demo/role", headers=demo_headers, json={"role": "field_operator"})
        assert op_switch.status_code == 200
        op_payload = op_switch.json()
        assert op_payload["user"]["role"] == "field_operator"
        assert op_payload["user"]["demo_session_id"] == demo_payload["user"]["demo_session_id"]
        op_headers = {"Authorization": f"Bearer {op_payload['access_token']}"}

        # Field Operator cannot verify recovery or clear safety lockout
        assert (await client.put("/api/recovery/rec-demo-001/verify", headers=op_headers)).status_code == 403
        assert (
            await client.post(
                "/api/demo/unexpected-rainfall/clear",
                headers=op_headers,
                json={"verified_runoff_subsided": True, "clearance_note": "Attempt by operator"},
            )
        ).status_code == 403

        # 4. Trigger Unexpected Rainfall (34 mm/hr) safety lockout & test idempotency
        trig = await client.post("/api/demo/unexpected-rainfall/trigger", headers=op_headers)
        assert trig.status_code == 200
        trig_data = trig.json()
        assert trig_data["state"]["safety_lockout_active"] is True
        assert trig_data["state"]["active_rainfall_mm_hr"] == 34.0
        assert len(trig_data["generated_requests"]) == 3
        assert all(isinstance(loc_id, str) for loc_id in trig_data["event"]["affected_location_ids"])
        event_id_1 = trig_data["event"]["id"]

        # Triggering again + scenario switching to unexpected is idempotent (no duplicate requests/events)
        trig_2 = await client.post("/api/demo/unexpected-rainfall/trigger", headers=op_headers)
        assert trig_2.status_code == 200
        assert trig_2.json()["event"]["id"] == event_id_1
        assert len(trig_2.json()["generated_requests"]) == 3

        reqs_under_lock = (await client.get("/api/requests", headers=op_headers)).json()
        post_rain_reqs = [r for r in reqs_under_lock if r["request_type"] == "post_rainfall_inspection"]
        assert len(post_rain_reqs) == 3
        assert all(r["source_event_id"] == event_id_1 for r in post_rain_reqs)
        held_reqs = [r for r in reqs_under_lock if r["status"] == "safety_hold"]
        assert {r["request_number"] for r in held_reqs} >= {"REQ-DEMO-001", "REQ-DEMO-002"}

        # Scenario switching CANNOT bypass safety lockout (409 Conflict)
        for bypass_sc in ("normal", "forecast", "recovery"):
            bypass_res = await client.post("/api/demo/scenario", headers=op_headers, json={"scenario": bypass_sc})
            assert bypass_res.status_code == 409

        # Backend blocks resuming safety_hold or advancing preventive_cleaning under active lockout
        assert (
            await client.put("/api/requests/req-demo-001", headers=op_headers, json={"status": "approved"})
        ).status_code == 403

        # Switch to Analyst role to verify RBAC + safety lock behavior on RainClock & requests
        an_switch = await client.post("/api/demo/role", headers=op_headers, json={"role": "analyst"})
        assert an_switch.status_code == 200
        an_headers = {"Authorization": f"Bearer {an_switch.json()['access_token']}"}
        assert (
            await client.put("/api/requests/req-demo-001", headers=an_headers, json={"status": "approved"})
        ).status_code == 409

        new_clean = (
            await client.post(
                "/api/requests",
                headers=an_headers,
                json={"location_id": "loc-005", "request_type": "preventive_cleaning", "title": "Locked clean test"},
            )
        ).json()
        assert (
            await client.put(f"/api/requests/{new_clean['id']}", headers=an_headers, json={"status": "submitted"})
        ).status_code == 200
        assert (
            await client.put(f"/api/requests/{new_clean['id']}", headers=an_headers, json={"status": "under_review"})
        ).status_code == 200
        assert (
            await client.put(f"/api/requests/{new_clean['id']}", headers=an_headers, json={"status": "approved"})
        ).status_code == 409

        rc_locked = (
            await client.post(
                "/api/rainclock/plan",
                headers=an_headers,
                json={"rainfall_start_time": (utc_now() + timedelta(hours=3.5)).isoformat(), "num_teams": 2},
            )
        ).json()
        assert rc_locked["assignments"] == []
        assert rc_locked.get("safety_lockout_active") is True

        # Dispatch strictly blocked under safety lockout
        assert (
            await client.post(
                "/api/rainclock/dispatch",
                headers=an_headers,
                json={"assignments": [], "plan_token": rc_locked["plan_token"], "human_approved": True},
            )
        ).status_code == 409

        # Clearance requires explicit confirmation
        assert (
            await client.post(
                "/api/demo/unexpected-rainfall/clear",
                headers=an_headers,
                json={"verified_runoff_subsided": False, "clearance_note": "Not verified yet"},
            )
        ).status_code == 400

        # Valid Analyst clearance lifts lockout and restores safety_hold requests + forecast to recovery
        cleared = await client.post(
            "/api/demo/unexpected-rainfall/clear",
            headers=an_headers,
            json={"verified_runoff_subsided": True, "clearance_note": "Visual runoff subsided below weir threshold."},
        )
        assert cleared.status_code == 200
        assert cleared.json()["safety_lockout_active"] is False
        assert cleared.json()["supervisor_cleared"] is True
        assert cleared.json()["forecast_lead_hours"] == 6.0
        assert cleared.json()["forecast_peak_mm_hr"] == 2.0
        assert (await client.get("/api/requests/req-demo-001", headers=an_headers)).json()["status"] == "approved"
        # Clearing again when no lockout is active fails cleanly
        assert (
            await client.post(
                "/api/demo/unexpected-rainfall/clear",
                headers=an_headers,
                json={"verified_runoff_subsided": True, "clearance_note": "Redundant clear"},
            )
        ).status_code == 400

        # 5. Recovery verification requires photo evidence first
        assert (await client.put("/api/recovery/rec-demo-001/verify", headers=an_headers)).status_code == 400
        minimal_png = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc`\x00\x00\x00\x02\x00\x01H\xaf\xa4q\x00\x00\x00\x00IEND\xaeB`\x82"
        assert (
            await client.post(
                "/api/recovery/rec-demo-001/upload-evidence",
                headers=op_headers,
                files={"file": ("scale.png", minimal_png, "image/png")},
            )
        ).status_code == 200
        ver = await client.put("/api/recovery/rec-demo-001/verify", headers=an_headers)
        assert ver.status_code == 200
        assert ver.json()["verification_status"] == "verified"

        # Repeated verification must be blocked cleanly (409)
        assert (await client.put("/api/recovery/rec-demo-001/verify", headers=an_headers)).status_code == 409

        # Partner accept without verified receipt or before verify rejected
        assert (
            await client.put(
                "/api/recovery/rec-demo-002/partner-accept",
                headers=an_headers,
                json={"transfer_destination": "Mumbai MRF", "receipt_reference": "MRF-002"},
            )
        ).status_code == 400

        pa = await client.put(
            "/api/recovery/rec-demo-001/partner-accept",
            headers=an_headers,
            json={"transfer_destination": "Mumbai Coastal MRF (Sim)", "receipt_reference": "MRF-DEMO-146"},
        )
        assert pa.status_code == 200
        assert pa.json()["partner_accepted"] is True

        # Duplicate partner acceptance blocked (409)
        assert (
            await client.put(
                "/api/recovery/rec-demo-001/partner-accept",
                headers=an_headers,
                json={"transfer_destination": "Mumbai Coastal MRF (Sim)", "receipt_reference": "MRF-DUPE"},
            )
        ).status_code == 409

        after_verify = (await client.get("/api/analytics/summary", headers=an_headers)).json()
        assert after_verify["verified_weight_kg"] == 14.6

        # Verify second batch REC-DEMO-002 (6.4 kg) -> cumulative verified rises cleanly to 21.0 kg (no duplicate count)
        assert (
            await client.post(
                "/api/recovery/rec-demo-002/upload-evidence",
                headers=op_headers,
                files={"file": ("scale2.png", minimal_png, "image/png")},
            )
        ).status_code == 200
        assert (await client.put("/api/recovery/rec-demo-002/verify", headers=an_headers)).status_code == 200
        assert (
            await client.put(
                "/api/recovery/rec-demo-002/partner-accept",
                headers=an_headers,
                json={"transfer_destination": "Mumbai Coastal MRF (Sim)", "receipt_reference": "MRF-DEMO-064"},
            )
        ).status_code == 200
        after_both = (await client.get("/api/analytics/summary", headers=an_headers)).json()
        assert after_both["verified_weight_kg"] == 21.0
        assert after_both["partner_accepted_kg"] == 21.0

        # 5b. Concurrent isolated Session B remains completely unaffected by Session A mutations
        session_b = (await client.post("/api/demo/start", json={"role": "admin"})).json()
        sid_b = session_b["user"]["demo_session_id"]
        assert sid_b != demo_payload["user"]["demo_session_id"]
        headers_b = {"Authorization": f"Bearer {session_b['access_token']}"}
        summary_b = (await client.get("/api/analytics/summary", headers=headers_b)).json()
        assert summary_b["verified_weight_kg"] == 0.0
        assert summary_b["safety_lockout_active"] is False
        assert summary_b["total_requests"] == 5

        # 6. Scenario switching works deterministically when unlocked;
        # entering "unexpected" engages safety lockout which blocks direct bypass until cleared or sandbox reset.
        for sc in ("normal", "forecast", "recovery", "unexpected"):
            sc_res = await client.post("/api/demo/scenario", headers=an_headers, json={"scenario": sc})
            assert sc_res.status_code == 200
            assert sc_res.json()["scenario_key"] == sc
        assert (await client.post("/api/demo/scenario", headers=an_headers, json={"scenario": "recovery"})).status_code == 409

        # 7. Reset Demo restores initial Mumbai state (distinct from operational safety clearance)
        reset_res = await client.post("/api/demo/reset", headers=an_headers)
        assert reset_res.status_code == 200
        assert reset_res.json()["scenario_key"] == "forecast"
        assert reset_res.json()["safety_lockout_active"] is False

        demo_state_after_reset = (await client.get("/api/demo/state", headers=an_headers)).json()
        assert any(a["action"] == "demo_sandbox_reset" for a in demo_state_after_reset["audit_logs"])

        demo_after_reset = (await client.get("/api/analytics/summary", headers=an_headers)).json()
        assert demo_after_reset["total_observations"] == 8
        assert demo_after_reset["total_weight_kg"] == 21.0
        assert demo_after_reset["verified_weight_kg"] == 0.0
        assert demo_after_reset["unverified_recoveries"] == 2

        # 8. Real production database must remain completely untouched
        real_after = (await client.get("/api/analytics/summary", headers=real_headers)).json()
        assert real_after["total_observations"] == real_before["total_observations"]
        assert real_after["total_weight_kg"] == real_before["total_weight_kg"]
        assert real_after["verified_weight_kg"] == real_before["verified_weight_kg"]
        assert real_after["total_requests"] == real_before["total_requests"]

        # 9. Verify non-demo user cannot access demo role/scenario/reset controls,
        # seeded sample images resolve cleanly in Vision screening,
        # simultaneous dispatch + storm trigger enforces safety holds safely,
        # and expired/forged/deleted demo tokens return 401 without orphan DB creation.
        for ep, body in (
            ("/api/demo/role", {"role": "analyst"}),
            ("/api/demo/scenario", {"scenario": "normal"}),
            ("/api/demo/reset", {}),
        ):
            assert (await client.post(ep, headers=real_headers, json=body)).status_code == 403

        vision_seeded = await client.post("/api/vision/analyze/obs-demo-001?photo_type=before", headers=an_headers)
        assert vision_seeded.status_code == 200
        assert vision_seeded.json()["status"] == "unavailable"
        assert os.path.isfile(_resolve_observation_photo_path("/assets/demo/worli-before.png"))

        plan_before_race = (
            await client.post(
                "/api/rainclock/plan",
                headers=an_headers,
                json={"rainfall_start_time": (utc_now() + timedelta(hours=5)).isoformat(), "num_teams": 2},
            )
        ).json()
        tasks_before_race = [t for team in plan_before_race["assignments"] for t in team["tasks"]]
        dispatch_res, storm_res = await asyncio.gather(
            client.post(
                "/api/rainclock/dispatch",
                headers=an_headers,
                json={"assignments": tasks_before_race, "plan_token": plan_before_race["plan_token"], "human_approved": True},
            ),
            client.post("/api/demo/unexpected-rainfall/trigger", headers=an_headers),
        )
        assert storm_res.status_code == 200
        assert dispatch_res.status_code in (200, 409)
        post_race_reqs = (await client.get("/api/requests", headers=an_headers)).json()
        active_cleaning = [
            r for r in post_race_reqs
            if r["request_type"] == "preventive_cleaning" and r["status"] in ("approved", "assigned", "in_progress")
        ]
        assert active_cleaning == []

        expired_demo_tok = create_access_token(
            {"sub": "demo-admin-001", "role": "admin", "is_demo": True, "demo_sid": demo_payload["user"]["demo_session_id"]},
            expires_delta=timedelta(seconds=-30),
        )
        assert (await client.get("/api/demo/state", headers={"Authorization": f"Bearer {expired_demo_tok}"})).status_code == 401

        tampered_sid_tok = create_access_token(
            {"sub": "demo-admin-001", "role": "admin", "is_demo": True, "demo_sid": "../escape"}
        )
        assert (await client.get("/api/locations", headers={"Authorization": f"Bearer {tampered_sid_tok}"})).status_code == 401

        summary_b_after_reset = (await client.get("/api/analytics/summary", headers=headers_b)).json()
        assert summary_b_after_reset["verified_weight_kg"] == 0.0
        sid_a = demo_payload["user"]["demo_session_id"]
        await dispose_demo_session(sid_a, remove_files=True)
        await dispose_demo_session(sid_b, remove_files=True)
        assert not os.path.exists(get_demo_db_file(sid_a))
        assert not os.path.exists(get_demo_db_file(sid_b))

        # Deleted/evicted session must reject cleanly (401) and NEVER recreate orphan DB file
        assert (await client.get("/api/demo/state", headers=an_headers)).status_code == 401
        assert not os.path.exists(get_demo_db_file(sid_a))
        cleanup_expired_demo_files()
