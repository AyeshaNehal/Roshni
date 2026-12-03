"""End-to-end API integration test covering the complete Roshni golden path."""
from __future__ import annotations

from fastapi.testclient import TestClient
from app.main import app


client = TestClient(app)


def test_full_golden_path_api():
    # 1. Demo reset
    r = client.post("/api/demo/reset")
    assert r.status_code == 200
    assert r.json()["ok"] is True

    # 2. Upload hero sample bill (LESCO continuity gap + tariff error)
    r = client.post("/api/bills", data={"sample_filename": "bill_01_lesco_continuity_tariff.png", "household_id": "demo-house-1"})
    assert r.status_code == 200
    bill_id = r.json()["bill"]["id"]
    assert "total_payable" in r.json()["low_confidence_fields"]

    # 3. Confirm fields
    r = client.post(f"/api/bills/{bill_id}/confirm", json={"fields": {"total_payable": r.json()["bill"]["extraction"]["total_payable"]["value"]}})
    assert r.status_code == 200
    assert r.json()["confirmed"] is True

    # 4. Run deterministic audit against verified NEPRA LESCO tariff
    r = client.post(f"/api/bills/{bill_id}/audit", json={"rulepack_id": "lesco_nepra_2026"})
    assert r.status_code == 200
    audit = r.json()["audit"]
    assert audit["verdict"] == "Ghalat"
    assert float(audit["overcharge_pkr"]) > 0
    assert any(f["rule"] == "C3" and f["box"] is not None for f in audit["findings"])
    assert len(audit["rupee_flow"]) >= 3

    # 5. Meter Check with impossible reading photo (41512 < 41584)
    r = client.post(
        "/api/meter-checks",
        data={
            "bill_id": bill_id,
            "household_id": "demo-house-1",
            "sample_filename": "meter_01_impossible.png",
        },
    )
    assert r.status_code == 200
    assert r.json()["c10_finding"]["rule"] == "C10"
    assert r.json()["c10_finding"]["severity"] == "Critical"

    # 6. Open case & approve complaint PDF
    r = client.post("/api/cases", json={"bill_id": bill_id, "household_id": "demo-house-1"})
    assert r.status_code == 200
    cid = r.json()["case"]["id"]

    r = client.post(f"/api/cases/{cid}/complaint", json={"approve": True})
    assert r.status_code == 200
    pdf_url = r.json()["pdf_url"]
    assert pdf_url.endswith(".pdf")

    # Fetch generated PDF bytes
    pdf_resp = client.get(pdf_url)
    assert pdf_resp.status_code == 200
    assert pdf_resp.content[:4] == b"%PDF"

    # 7. Verify hash chain (OK), then tamper entry 2, then verify turns RED
    r = client.get(f"/api/cases/{cid}/verify")
    assert r.status_code == 200
    assert r.json()["verify"]["ok"] is True

    r = client.post(f"/api/cases/{cid}/tamper-demo", json={"seq": 2})
    assert r.status_code == 200
    assert r.json()["verify"]["ok"] is False
    assert r.json()["verify"]["broken_at"] == 2

    # 8. History, Slab Guard, What-If, Cloud Proof, Traces
    r = client.get("/api/households/demo-house-1/history")
    assert r.status_code == 200
    assert len(r.json()["trend"]["series"]) >= 11
    assert r.json()["slab_guard"]["is_projection"] is True

    r = client.post("/api/what-if", json={"base_units": 348, "ac_hours_delta": -2})
    assert r.status_code == 200
    assert r.json()["is_projection"] is True

    r = client.get("/api/cloud-proof")
    assert r.status_code == 200
    assert len(r.json()["services"]) >= 7

    # 9. SSE Chat
    r = client.post("/api/chat", json={"household_id": "demo-house-1", "message": "Yeh bill itna kyun aaya?", "bill_id": bill_id})
    assert r.status_code == 200
    assert "data:" in r.text
