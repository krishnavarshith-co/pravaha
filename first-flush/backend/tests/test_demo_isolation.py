from datetime import datetime, timedelta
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

from app.database import init_db  # noqa: E402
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

        # 2. Verify initial deterministic Mumbai scenario conditions
        demo_summary = (await client.get("/api/analytics/summary", headers=demo_headers)).json()
        assert demo_summary["total_observations"] == 8
        assert demo_summary["total_weight_kg"] == 21.0
        assert demo_summary["verified_weight_kg"] == 0.0
        assert demo_summary["verified_recoveries"] == 0
        assert demo_summary["unverified_recoveries"] == 2
        assert demo_summary["is_demo_session"] is True
        assert len(demo_summary["recovery_traceability"]) == 2
        nums = {r["recovery_number"] for r in demo_summary["recovery_traceability"]}
        assert nums == {"REC-DEMO-001", "REC-DEMO-002"}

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

        # 4. Trigger Unexpected Rainfall (34 mm/hr) safety lockout
        trig = await client.post("/api/demo/unexpected-rainfall/trigger", headers=op_headers)
        assert trig.status_code == 200
        trig_data = trig.json()
        assert trig_data["state"]["safety_lockout_active"] is True
        assert trig_data["state"]["active_rainfall_mm_hr"] == 34.0
        assert len(trig_data["generated_requests"]) >= 1

        # Switch to Analyst role to verify RBAC + safety lock behavior on RainClock
        an_switch = await client.post("/api/demo/role", headers=op_headers, json={"role": "analyst"})
        assert an_switch.status_code == 200
        an_headers = {"Authorization": f"Bearer {an_switch.json()['access_token']}"}

        rc_locked = (
            await client.post(
                "/api/rainclock/plan",
                headers=an_headers,
                json={"rainfall_start_time": (datetime.utcnow() + timedelta(hours=3.5)).isoformat(), "num_teams": 2},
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

        # Valid Analyst clearance lifts lockout
        cleared = await client.post(
            "/api/demo/unexpected-rainfall/clear",
            headers=an_headers,
            json={"verified_runoff_subsided": True, "clearance_note": "Visual runoff subsided below weir threshold."},
        )
        assert cleared.status_code == 200
        assert cleared.json()["safety_lockout_active"] is False
        assert cleared.json()["supervisor_cleared"] is True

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

        pa = await client.put(
            "/api/recovery/rec-demo-001/partner-accept",
            headers=an_headers,
            json={"transfer_destination": "Mumbai Coastal MRF (Sim)", "receipt_reference": "MRF-DEMO-146"},
        )
        assert pa.status_code == 200
        assert pa.json()["partner_accepted"] is True

        after_verify = (await client.get("/api/analytics/summary", headers=an_headers)).json()
        assert after_verify["verified_weight_kg"] == 14.6

        # 6. Scenario switching works deterministically across all 4 modes
        for sc in ("normal", "forecast", "unexpected", "recovery"):
            sc_res = await client.post("/api/demo/scenario", headers=an_headers, json={"scenario": sc})
            assert sc_res.status_code == 200
            assert sc_res.json()["scenario_key"] == sc

        # 7. Reset Demo restores initial Mumbai state
        reset_res = await client.post("/api/demo/reset", headers=an_headers)
        assert reset_res.status_code == 200
        assert reset_res.json()["scenario_key"] == "forecast"
        assert reset_res.json()["safety_lockout_active"] is False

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
