"""Demo household seeder (recreates Khalida's 12-month household in < 2 seconds)."""
from __future__ import annotations

import json
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

from app.config import get_settings
from app.engine.audit import run_audit
from app.models import (
    BillExtraction,
    BillRecord,
    CaseRecord,
    ExtractedField,
    Household,
    MeterReading,
    TraceRecord,
    TraceStep,
)
from app.services.complaint import generate_complaint_pdf
from app.store import get_store


def _build_extraction(spec: dict[str, Any], confirmed: bool = True) -> BillExtraction:
    boxes = spec.get("boxes", {})
    low_set = set(spec.get("low_confidence_fields", []))
    fields: dict[str, Any] = {}
    keys = [
        "consumer_number", "consumer_name", "disco_name", "billing_month",
        "previous_reading_date", "current_reading_date", "due_date",
        "previous_reading", "current_reading", "multiplier", "units_billed",
        "reading_status", "energy_charge", "fca_charge", "qta_charge",
        "fixed_charge", "electricity_duty", "gst", "tv_fee", "arrears",
        "late_fee", "total_payable",
    ]
    for k in keys:
        conf = 0.62 if (k in low_set and not confirmed) else 0.96
        fields[k] = ExtractedField(
            value=spec.get(k),
            confidence=conf,
            box=boxes.get(k),
            confirmed=confirmed,
        )
    return BillExtraction(**fields)


def seed_demo_household(clear_first: bool = True) -> dict[str, Any]:
    """Seed Khalida's fictional household with 12-month history, 1 red bill, 1 clean bill, meters & verified case."""
    settings = get_settings()
    store = get_store()
    seed_path = settings.data_dir / "seed.json"
    if not seed_path.exists():
        raise FileNotFoundError("data/seed.json not found. Run scripts/generate_samples.py first.")

    if clear_first:
        store.clear_local()

    seed = json.loads(seed_path.read_text(encoding="utf-8"))

    # Copy sample bill and meter images into storage so /api/files/... always serves them
    for sb in seed.get("sample_bills", []):
        p = settings.data_dir / "sample_bills" / sb["filename"]
        if p.exists():
            store.save_bytes(f"sample_bills/{sb['filename']}", p.read_bytes(), content_type="image/png")

    for ms in seed.get("meter_samples", []):
        p = settings.data_dir / "meter_photos" / ms["filename"]
        if p.exists():
            store.save_bytes(f"meter_photos/{ms['filename']}", p.read_bytes(), content_type="image/png")

    # Save household
    household = Household.model_validate(seed["household"])
    store.save_household(household)

    # Save 11 historical clean bills (Dec 2025 – Oct 2026)
    base_ts = datetime(2025, 12, 5, 10, 0, 0)
    saved_history: list[BillRecord] = []
    for idx, hb in enumerate(seed["history_bills"]):
        img_rel = f"sample_bills/{hb['filename']}" if hb.get("filename") else "sample_bills/bill_02_lesco_clean.png"
        bill = BillRecord(
            id=hb["id"],
            household_id=household.id,
            image_path=img_rel,
            extraction=_build_extraction(hb, confirmed=True),
            confirmed=True,
            is_sample=True,
            created_at=(base_ts + timedelta(days=30 * idx)).isoformat() + "Z",
        )
        store.save_bill(bill)
        saved_history.append(bill)

    # Audit clean October bill using verified LESCO NEPRA tariff
    oct_bill = saved_history[-1]
    oct_audit = run_audit(oct_bill, rulepack_id="lesco_nepra_2026", previous_bills=saved_history[:-1])
    store.save_audit(oct_audit)

    # Save November Hero Red Bill (bill-demo-nov-red)
    nov_spec = next(b for b in seed["sample_bills"] if b["id"] == "bill-demo-nov-red")
    nov_bill = BillRecord(
        id=nov_spec["id"],
        household_id=household.id,
        image_path=f"sample_bills/{nov_spec['filename']}",
        extraction=_build_extraction(nov_spec, confirmed=True),
        confirmed=True,
        is_sample=True,
        sample_variant="continuity_and_tariff",
        created_at="2026-11-05T10:00:00Z",
    )
    store.save_bill(nov_bill)

    # Save October clean meter photo
    oct_meter = MeterReading(
        id="meter-oct-clean",
        household_id=household.id,
        bill_id=oct_bill.id,
        image_path="meter_photos/meter_04_oct_match.png",
        register=41180,
        confidence=0.98,
        taken_at="2026-10-03",
        source="photo",
    )
    store.save_meter_reading(oct_meter)

    # Run deterministic audit on Nov Red Bill using verified LESCO NEPRA tariff
    nov_audit = run_audit(nov_bill, rulepack_id="lesco_nepra_2026", previous_bills=saved_history)
    store.save_audit(nov_audit)

    # Create pre-seeded case with hash-chained ledger entries
    case_id = "case-demo-nov-01"
    case = CaseRecord(
        id=case_id,
        household_id=household.id,
        bill_id=nov_bill.id,
        audit_id=nov_audit.id,
        status="open",
        language="ur",
        verdict=nov_audit.verdict,
        overcharge_pkr=nov_audit.overcharge_pkr,
        followup_due=(datetime.utcnow() + timedelta(days=15)).date().isoformat(),
        escalation_level=1,
    )
    store.save_case(case)

    if not store.get_ledger(case_id):
        store.append_ledger(case_id, "BILL_ADDED", {"bill_id": nov_bill.id, "month": "Nov 2026", "total_pkr": str(nov_bill.extraction.total_payable.value)})
        store.append_ledger(case_id, "EXTRACTION_CONFIRMED", {"units_billed": 348, "previous_reading": 41236, "current_reading": 41584})
        for f in nov_audit.findings[:2]:
            store.append_ledger(case_id, "FINDING_RAISED", {"rule": f.rule, "severity": f.severity.value, "amount_pkr": str(f.amount_pkr)})

    ledger = store.get_ledger(case_id)
    pdf_url, texts = generate_complaint_pdf(case, nov_bill, nov_audit, ledger, escalation_level=1)
    case.complaint_pdf_url = pdf_url
    case.complaint_letter_en = texts["letter_en"]
    case.complaint_letter_ur = texts["letter_ur"]
    store.save_case(case)

    # Seed an initial trace record so the Trace Panel looks alive immediately
    seed_trace = TraceRecord(
        id="tr-demo-seed-01",
        household_id=household.id,
        bill_id=nov_bill.id,
        steps=[
            TraceStep(
                step="Extract bill fields & bounding boxes",
                agent="Reader",
                tool="read_bill",
                input_summary={"image": nov_spec["filename"]},
                output_summary={"units_billed": 348, "previous_reading": 41236, "current_reading": 41584},
                ms=640,
                gcp_service="Vertex AI (Gemini Vision)",
                estimated_cost_usd=0.00045,
            ),
            TraceStep(
                step="Run deterministic audit C1–C10",
                agent="Advocate",
                tool="run_audit",
                input_summary={"bill_id": nov_bill.id, "rulepack_id": "sample_disco_v1"},
                output_summary={"verdict": nov_audit.verdict.value, "overcharge_pkr": str(nov_audit.overcharge_pkr), "findings": len(nov_audit.findings)},
                ms=19,
                gcp_service="Cloud Run (Deterministic Engine)",
            ),
            TraceStep(
                step="Verify reading continuity vs Oct 2026",
                agent="Advocate",
                tool="continuity_check",
                input_summary={"this_prev": 41236, "last_curr": 41180},
                output_summary={"matches": False, "gap_units": 56},
                ms=11,
                gcp_service="Firestore + Engine",
            ),
            TraceStep(
                step="Append findings to SHA-256 case ledger",
                agent="Advocate",
                tool="record_case_event",
                input_summary={"case_id": case_id},
                output_summary={"entries": len(ledger), "verified": True},
                ms=14,
                gcp_service="Firestore",
            ),
        ],
        total_ms=684,
    )
    store.save_trace(seed_trace)

    return {
        "ok": True,
        "household_id": household.id,
        "history_bills": len(saved_history),
        "red_bill_id": nov_bill.id,
        "clean_bill_id": oct_bill.id,
        "case_id": case_id,
        "ledger_entries": len(ledger),
    }
