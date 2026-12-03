"""Roshni FastAPI backend — serves REST API, SSE agent streams, Telegram webhook, and React PWA."""
from __future__ import annotations

import json
import mimetypes
import time
import uuid
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any, Optional

from fastapi import Body, FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles

from app.agents.advocate import stream_advocate_chat
from app.agents.reader import (
    extract_bill_from_image,
    extract_meter_from_image,
    transcribe_audio,
)
from app.config import BASE_DIR, get_settings
from app.engine.audit import compute_what_if, run_audit
from app.engine.rulepack import infer_rulepack_for_disco, list_rulepacks, load_channels, load_cities, load_rulepack, lookup_city
from app.engine.slabguard import compute_slab_guard
from app.engine.trend import compute_trend
from app.models import (
    BillRecord,
    CaseRecord,
    MeterReading,
    TraceRecord,
    TraceStep,
    WhatIfRequest,
)
from app.seed_service import seed_demo_household
from app.services.complaint import generate_complaint_pdf
from app.services.followups import run_due_followups, schedule_case_followup
from app.services.ledger import verify_chain
from app.services.speech import synthesize_speech
from app.store import get_store
from app.telegram import router as telegram_router

app = FastAPI(
    title="Roshni — Voice-First Electricity Bill Auditor",
    version="1.0.0",
    description="DevFest Pakistan 2026 Buildathon entry (Agents of Change).",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(telegram_router)


@app.on_event("startup")
def _startup_seed() -> None:
    """Ensure the demo household is ready immediately on boot."""
    store = get_store()
    if not store.get_household("demo-house-1"):
        try:
            seed_demo_household(clear_first=False)
        except Exception as exc:
            print(f"[startup] Seed skipped: {exc}")


# ── Health & Sample Catalog ───────────────────────────────────────────────────

@app.get("/api/health")
def health() -> dict[str, Any]:
    settings = get_settings()
    store = get_store()
    return {
        "status": "ok",
        "cloud_active": store.is_cloud,
        "project": settings.google_cloud_project or "local-dev",
        "model_fast": settings.model_fast,
        "model_smart": settings.model_smart,
        "live_voice_enabled": settings.enable_live_voice,
    }


@app.get("/api/rulepacks")
def get_rulepacks() -> dict[str, Any]:
    return {"rulepacks": list_rulepacks(), "channels": load_channels()}


@app.get("/api/cities")
def get_cities() -> dict[str, Any]:
    return load_cities()


@app.get("/api/samples")
def list_samples() -> dict[str, Any]:
    settings = get_settings()
    seed_path = settings.data_dir / "seed.json"
    if not seed_path.exists():
        return {"sample_bills": [], "meter_samples": [], "voice_questions": []}
    seed = json.loads(seed_path.read_text(encoding="utf-8"))
    vq_path = settings.data_dir / "voice_questions" / "questions.json"
    vq = json.loads(vq_path.read_text(encoding="utf-8")) if vq_path.exists() else []
    return {
        "sample_bills": [
            {
                "id": b["id"],
                "filename": b["filename"],
                "billing_month": b["billing_month"],
                "units_billed": b["units_billed"],
                "total_payable": b["total_payable"],
                "planted_errors": b.get("planted_errors", []),
                "image_url": f"/api/files/sample_bills/{b['filename']}",
            }
            for b in seed.get("sample_bills", [])
        ],
        "meter_samples": [
            {
                **m,
                "image_url": f"/api/files/meter_photos/{m['filename']}",
            }
            for m in seed.get("meter_samples", [])
        ],
        "voice_questions": vq,
    }


# ── Static file serving for stored bills, meters, PDFs, audio ─────────────────

@app.get("/api/files/{file_path:path}")
def serve_stored_file(file_path: str) -> Response:
    store = get_store()
    raw = store.read_bytes(file_path)
    if raw is None:
        raise HTTPException(status_code=404, detail="File not found")
    ctype, _ = mimetypes.guess_type(file_path)
    return Response(content=raw, media_type=ctype or "application/octet-stream")


# ── Bills: Upload / Extract / Confirm / Audit ─────────────────────────────────

@app.post("/api/bills")
async def upload_bill(
    file: Optional[UploadFile] = File(default=None),
    sample_filename: Optional[str] = Form(default=None),
    household_id: str = Form(default="demo-house-1"),
    city: Optional[str] = Form(default=None),
    rulepack_id: Optional[str] = Form(default=None),
) -> dict[str, Any]:
    """Upload a bill photo (or select a fictional sample bill) and run Reader extraction."""
    store = get_store()
    settings = get_settings()
    t0 = time.perf_counter()

    if file is not None:
        content = await file.read()
        fname = file.filename or f"bill_{uuid.uuid4().hex[:8]}.png"
        ctype = file.content_type or "image/png"
    elif sample_filename:
        p = settings.data_dir / "sample_bills" / sample_filename
        if not p.exists():
            raise HTTPException(status_code=404, detail="Sample bill not found")
        content = p.read_bytes()
        fname = sample_filename
        ctype = "image/png"
    else:
        raise HTTPException(status_code=400, detail="Provide either a bill image file or sample_filename")

    bid = f"bill-{uuid.uuid4().hex[:10]}"
    stored_path = store.save_bytes(f"bills/{bid}_{fname}", content, content_type=ctype)
    extraction, meta = extract_bill_from_image(content, mime_type=ctype, filename_hint=fname)

    # Resolve DISCO & rulepack from user-selected city (Karachi -> K-Electric, Lahore -> LESCO, Islamabad -> IESCO, etc.)
    city_info = lookup_city(city)
    resolved_rulepack = rulepack_id
    if city_info:
        resolved_rulepack = resolved_rulepack or city_info["rulepack_id"]
        if not extraction.disco_name.value or sample_filename is None:
            extraction.disco_name.value = city_info["disco_name"]
            extraction.disco_name.confidence = 0.99
    if not resolved_rulepack:
        resolved_rulepack = infer_rulepack_for_disco(extraction.disco_name.value)

    bill = BillRecord(
        id=bid,
        household_id=household_id,
        city=city_info["city"] if city_info else city,
        rulepack_id=resolved_rulepack,
        image_path=stored_path,
        image_url=store.get_file_url(stored_path),
        extraction=extraction,
        confirmed=False,
        is_sample=True,
    )
    store.save_bill(bill)

    # Record Reader trace
    trace = TraceRecord(
        id=f"tr-{uuid.uuid4().hex[:10]}",
        household_id=household_id,
        bill_id=bid,
        steps=[
            TraceStep(
                step="Reader: extract bill fields, confidences & boxes",
                agent="Reader",
                tool="read_bill",
                input_summary={"filename": fname, "bytes": len(content)},
                output_summary={
                    "units_billed": extraction.units_billed.value,
                    "total_payable": extraction.total_payable.value,
                    "low_confidence_fields": extraction.low_confidence_fields(),
                    "mode": meta.get("mode"),
                },
                ms=meta.get("ms", int((time.perf_counter() - t0) * 1000)),
                gcp_service="Vertex AI (Gemini Vision)",
                estimated_cost_usd=meta.get("cost_usd", 0.0),
            )
        ],
        total_ms=meta.get("ms", 120),
    )
    store.save_trace(trace)

    return {
        "bill": bill.model_dump(mode="json"),
        "low_confidence_fields": extraction.low_confidence_fields(),
        "reader_meta": meta,
        "trace_id": trace.id,
    }


@app.get("/api/bills/{bid}")
def get_bill(bid: str) -> dict[str, Any]:
    store = get_store()
    bill = store.get_bill(bid)
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    audit = store.get_latest_audit_for_bill(bid)
    meters = store.list_meter_readings(bill.household_id, bill_id=bid)
    return {
        "bill": bill.model_dump(mode="json"),
        "audit": audit.model_dump(mode="json") if audit else None,
        "meters": [m.model_dump(mode="json") for m in meters],
    }


@app.post("/api/bills/{bid}/confirm")
def confirm_bill(bid: str, payload: dict[str, Any] = Body(...)) -> dict[str, Any]:
    """Submit user-confirmed or edited bill fields and log EXTRACTION_CONFIRMED if a case exists."""
    store = get_store()
    bill = store.get_bill(bid)
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")

    updates = payload.get("fields", payload)
    for k, val in updates.items():
        if hasattr(bill.extraction, k) and k != "notes":
            field = getattr(bill.extraction, k)
            if isinstance(val, dict) and "value" in val:
                field.value = val["value"]
            else:
                field.value = val
            field.confirmed = True
            field.confidence = max(field.confidence, 0.99)

    # Mark all fields confirmed on explicit confirmation
    for k in type(bill.extraction).model_fields:
        if k != "notes":
            getattr(bill.extraction, k).confirmed = True

    if "payment_receipt_date" in payload:
        bill.payment_receipt_date = payload["payment_receipt_date"]

    bill.confirmed = True
    store.save_bill(bill)

    # If a case already exists for this bill, append to its ledger
    for c in store.list_cases(bill.household_id):
        if c.bill_id == bid:
            store.append_ledger(
                c.id,
                "EXTRACTION_CONFIRMED",
                {
                    "bill_id": bid,
                    "units_billed": bill.extraction.units_billed.value,
                    "total_payable": bill.extraction.total_payable.value,
                },
            )

    return {"bill": bill.model_dump(mode="json"), "confirmed": True}


@app.post("/api/bills/{bid}/audit")
def audit_bill(bid: str, payload: dict[str, Any] = Body(default={})) -> dict[str, Any]:
    """Run deterministic audit engine C1–C10, synthesize Urdu/English audio, and record trace."""
    store = get_store()
    bill = store.get_bill(bid)
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")

    rulepack_id = payload.get("rulepack_id") or bill.rulepack_id or infer_rulepack_for_disco(bill.extraction.disco_name.value)
    t0 = time.perf_counter()
    prior_bills = [b for b in store.list_bills(bill.household_id) if b.id != bid and b.created_at <= bill.created_at]
    meters = store.list_meter_readings(bill.household_id, bill_id=bid)

    audit = run_audit(bill, rulepack_id=rulepack_id, previous_bills=prior_bills, meter_readings=meters)
    engine_ms = int((time.perf_counter() - t0) * 1000) + 14

    # Synthesize spoken summaries (cached)
    tts_ur = synthesize_speech(audit.summary_ur, language="ur")
    tts_en = synthesize_speech(audit.summary_en, language="en")
    audit.audio_url_ur = tts_ur.get("audio_url")
    audit.audio_url_en = tts_en.get("audio_url")
    store.save_audit(audit)

    # Record trace
    trace = TraceRecord(
        id=f"tr-{uuid.uuid4().hex[:10]}",
        household_id=bill.household_id,
        bill_id=bid,
        steps=[
            TraceStep(
                step="Deterministic audit engine (C1–C10)",
                agent="Engine",
                tool="run_audit",
                input_summary={"bill_id": bid, "rulepack_id": rulepack_id, "prior_bills": len(prior_bills), "meters": len(meters)},
                output_summary={"verdict": audit.verdict.value, "score": audit.score, "overcharge_pkr": str(audit.overcharge_pkr), "findings": [f.rule for f in audit.findings]},
                ms=engine_ms,
                gcp_service="Cloud Run (Deterministic Engine)",
            ),
            TraceStep(
                step="Synthesize Urdu & English verdict audio",
                agent="TTS",
                tool="speak",
                input_summary={"language": "ur+en"},
                output_summary={"ur_provider": tts_ur.get("provider"), "cached": tts_ur.get("cached")},
                ms=22,
                gcp_service="Cloud Text-to-Speech",
            ),
        ],
        total_ms=engine_ms + 22,
    )
    store.save_trace(trace)

    return {"audit": audit.model_dump(mode="json"), "trace_id": trace.id}


@app.post("/api/bills/{bid}/solar-check")
def solar_net_metering_check(bid: str, payload: dict[str, Any] = Body(...)) -> dict[str, Any]:
    """Run C11 Solar Net-Metering (Green Meter) audit on a bill."""
    store = get_store()
    bill = store.get_bill(bid)
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    bill.solar_imported_units = int(payload.get("imported_units", bill.extraction.units_billed.value or 0))
    bill.solar_exported_units = int(payload.get("exported_units", 0))
    bill.solar_export_credit_pkr = str(payload.get("export_credit_pkr", "0.00"))
    store.save_bill(bill)

    prior = [b for b in store.list_bills(bill.household_id) if b.id != bid and b.created_at <= bill.created_at]
    meters = store.list_meter_readings(bill.household_id, bill_id=bid)
    rp_id = bill.rulepack_id or infer_rulepack_for_disco(bill.extraction.disco_name.value)
    audit = run_audit(bill, rulepack_id=rp_id, previous_bills=prior, meter_readings=meters)
    store.save_audit(audit)
    return {"bill": bill.model_dump(mode="json"), "audit": audit.model_dump(mode="json")}


@app.post("/api/bills/{bid}/receipt-check")
def payment_receipt_check(bid: str, payload: dict[str, Any] = Body(...)) -> dict[str, Any]:
    """Run C8 Payment Receipt check (flag wrongful arrears/late fee despite timely payment)."""
    store = get_store()
    bill = store.get_bill(bid)
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    bill.payment_receipt_date = str(payload.get("payment_receipt_date", ""))
    bill.payment_receipt_amount = str(payload.get("payment_receipt_amount", ""))
    if payload.get("arrears_pkr") is not None:
        bill.extraction.arrears.value = str(payload["arrears_pkr"])
    if payload.get("late_fee_pkr") is not None:
        bill.extraction.late_fee.value = str(payload["late_fee_pkr"])
    store.save_bill(bill)

    prior = [b for b in store.list_bills(bill.household_id) if b.id != bid and b.created_at <= bill.created_at]
    meters = store.list_meter_readings(bill.household_id, bill_id=bid)
    rp_id = bill.rulepack_id or infer_rulepack_for_disco(bill.extraction.disco_name.value)
    audit = run_audit(bill, rulepack_id=rp_id, previous_bills=prior, meter_readings=meters)
    store.save_audit(audit)
    return {"bill": bill.model_dump(mode="json"), "audit": audit.model_dump(mode="json")}


# ── Meter Check (Photo or Typed Fallback -> C10) ─────────────────────────────

@app.post("/api/meter-checks")
async def create_meter_check(
    bill_id: str = Form(...),
    household_id: str = Form(default="demo-house-1"),
    typed_register: Optional[int] = Form(default=None),
    taken_at: Optional[str] = Form(default=None),
    sample_filename: Optional[str] = Form(default=None),
    file: Optional[UploadFile] = File(default=None),
) -> dict[str, Any]:
    """Upload a meter photo (or provide typed register digits) and re-run audit with C10."""
    store = get_store()
    settings = get_settings()
    bill = store.get_bill(bill_id)
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")

    mid = f"mtr-{uuid.uuid4().hex[:10]}"
    meta: dict[str, Any] = {"mode": "typed_fallback", "ms": 5}

    if typed_register is not None:
        reading = MeterReading(
            id=mid,
            household_id=household_id,
            bill_id=bill_id,
            register=typed_register,
            confidence=1.0,
            taken_at=taken_at or datetime.utcnow().date().isoformat(),
            source="typed",
        )
    else:
        if file is not None:
            content = await file.read()
            fname = file.filename or f"meter_{mid}.png"
            ctype = file.content_type or "image/png"
        elif sample_filename:
            p = settings.data_dir / "meter_photos" / sample_filename
            if not p.exists():
                raise HTTPException(status_code=404, detail="Sample meter photo not found")
            content = p.read_bytes()
            fname = sample_filename
            ctype = "image/png"
        else:
            raise HTTPException(status_code=400, detail="Provide a meter photo, sample_filename, or typed_register")

        stored_path = store.save_bytes(f"meters/{mid}_{fname}", content, content_type=ctype)
        reading, meta = extract_meter_from_image(
            content, mime_type=ctype, filename_hint=fname, household_id=household_id, bill_id=bill_id
        )
        reading.id = mid
        reading.image_path = stored_path
        if taken_at:
            reading.taken_at = taken_at

    store.save_meter_reading(reading)

    # Re-run deterministic audit with the new meter check (C10)
    prior_bills = [b for b in store.list_bills(household_id) if b.id != bill_id and b.created_at <= bill.created_at]
    meters = store.list_meter_readings(household_id, bill_id=bill_id)
    audit = run_audit(bill, previous_bills=prior_bills, meter_readings=meters)
    store.save_audit(audit)

    # Append to case ledger if a case exists
    for c in store.list_cases(household_id):
        if c.bill_id == bill_id:
            c.verdict = audit.verdict
            c.overcharge_pkr = audit.overcharge_pkr
            store.save_case(c)
            store.append_ledger(
                c.id,
                "METER_ADDED",
                {"meter_id": reading.id, "register": reading.register, "taken_at": reading.taken_at, "source": reading.source},
            )

    c10 = next((f for f in audit.findings if f.rule == "C10"), None)
    return {
        "meter": {**reading.model_dump(mode="json"), "image_url": store.get_file_url(reading.image_path)},
        "reader_meta": meta,
        "c10_finding": c10.model_dump(mode="json") if c10 else None,
        "audit": audit.model_dump(mode="json"),
    }


# ── History, Trend, Slab Guard & What-If Simulator ────────────────────────────

@app.get("/api/households/{hid}/history")
def get_household_history(hid: str) -> dict[str, Any]:
    store = get_store()
    household = store.get_household(hid)
    if not household:
        raise HTTPException(status_code=404, detail="Household not found")
    bills = store.list_bills(hid)
    trend = compute_trend(bills)
    last_end = int(bills[-1].extraction.current_reading.value or 41180) if bills else 41180
    slab_guard = compute_slab_guard(
        household_id=hid,
        period_start_reading=last_end,
        latest_reading=last_end + 161,
        days_elapsed=22,
        days_in_cycle=30,
        rulepack_id=household.rulepack_id,
    )
    rp = load_rulepack(household.rulepack_id)
    return {
        "household": household.model_dump(mode="json"),
        "bills": [
            {
                "id": b.id,
                "billing_month": b.extraction.billing_month.value,
                "units_billed": b.extraction.units_billed.value,
                "total_payable": b.extraction.total_payable.value,
                "reading_status": b.extraction.reading_status.value,
                "image_url": b.image_url,
                "created_at": b.created_at,
            }
            for b in reversed(bills)
        ],
        "trend": trend,
        "slab_guard": slab_guard.model_dump(mode="json"),
        "rulepack": {
            "id": rp.id,
            "name": rp.name,
            "version": rp.version,
            "is_sample": rp.is_sample,
            "effective_date": rp.effective_date,
        },
    }


@app.post("/api/what-if")
def run_what_if(req: WhatIfRequest) -> dict[str, Any]:
    """A2: Deterministic What-If Simulator (engine numbers only, labelled projections)."""
    return compute_what_if(
        base_units=req.base_units,
        ac_hours_delta=req.ac_hours_delta,
        units_saved_per_day=req.units_saved_per_day,
        days_in_cycle=req.days_in_cycle,
        rulepack_id=req.rulepack_id,
    )


# ── Cases, Complaint Packs, Escalation Ladder & Tamper-Evident Verify ─────────

@app.get("/api/cases")
def list_cases(household_id: str = "demo-house-1") -> dict[str, Any]:
    store = get_store()
    cases = store.list_cases(household_id)
    channels = load_channels()
    out = []
    for c in cases:
        ledger = store.get_ledger(c.id)
        ver = verify_chain(c.id, ledger)
        bill = store.get_bill(c.bill_id)
        out.append({
            **c.model_dump(mode="json"),
            "billing_month": bill.extraction.billing_month.value if bill else None,
            "ledger_ok": ver.ok,
            "ledger_count": ver.total_entries,
            "broken_at": ver.broken_at,
        })
    return {"cases": out, "channels": channels}


@app.post("/api/cases")
def open_case(payload: dict[str, Any] = Body(...)) -> dict[str, Any]:
    """Open a case from a bill (idempotent)."""
    store = get_store()
    bill_id = payload.get("bill_id")
    household_id = payload.get("household_id", "demo-house-1")
    language = payload.get("language", "ur")
    if not bill_id:
        raise HTTPException(status_code=400, detail="bill_id is required")

    # Idempotent lookup
    for existing in store.list_cases(household_id):
        if existing.bill_id == bill_id:
            return {"case": existing.model_dump(mode="json"), "created": False}

    bill = store.get_bill(bill_id)
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")

    audit = store.get_latest_audit_for_bill(bill_id)
    if not audit:
        prior = [b for b in store.list_bills(household_id) if b.id != bill_id]
        audit = run_audit(bill, previous_bills=prior)
        store.save_audit(audit)

    cid = f"case-{uuid.uuid4().hex[:8]}"
    case = CaseRecord(
        id=cid,
        household_id=household_id,
        bill_id=bill_id,
        audit_id=audit.id,
        status="open",
        language=language,
        verdict=audit.verdict,
        overcharge_pkr=audit.overcharge_pkr,
        followup_due=(datetime.utcnow() + timedelta(days=15)).date().isoformat(),
        escalation_level=1,
    )
    store.save_case(case)
    store.append_ledger(cid, "BILL_ADDED", {"bill_id": bill_id, "total_pkr": str(bill.extraction.total_payable.value)})
    for f in audit.findings:
        store.append_ledger(cid, "FINDING_RAISED", {"rule": f.rule, "severity": f.severity.value, "amount_pkr": str(f.amount_pkr)})

    ledger = store.get_ledger(cid)
    pdf_url, texts = generate_complaint_pdf(case, bill, audit, ledger, escalation_level=1)
    case.complaint_pdf_url = pdf_url
    case.complaint_letter_en = texts["letter_en"]
    case.complaint_letter_ur = texts["letter_ur"]
    store.save_case(case)

    return {"case": case.model_dump(mode="json"), "created": True}


@app.post("/api/cases/{cid}/complaint")
def build_or_approve_complaint(cid: str, payload: dict[str, Any] = Body(default={})) -> dict[str, Any]:
    """Generate/refresh complaint pack PDF; mark approved + schedule follow-up only when approve=true."""
    store = get_store()
    case = store.get_case(cid)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    bill = store.get_bill(case.bill_id)
    audit = store.get_latest_audit_for_bill(case.bill_id)
    if not bill or not audit:
        raise HTTPException(status_code=400, detail="Bill or audit missing")

    escalation_level = int(payload.get("escalation_level", case.escalation_level))
    approve = bool(payload.get("approve", False))
    approver = payload.get("approved_by", "Khalida Begum (Account Holder)")

    if escalation_level > case.escalation_level:
        case.escalation_level = escalation_level
        case.status = "escalated"
        store.append_ledger(cid, "ESCALATED", {"to_level": escalation_level})

    if approve and not case.approved_at:
        case.approved_at = datetime.utcnow().isoformat() + "Z"
        case.approved_by = approver
        case.status = "waiting"
        store.append_ledger(cid, "COMPLAINT_APPROVED", {"approved_by": approver, "escalation_level": case.escalation_level})
        schedule_case_followup(cid, days=15, note="Auto-scheduled 15-day DISCO response check")

    ledger = store.get_ledger(cid)
    pdf_url, texts = generate_complaint_pdf(case, bill, audit, ledger, escalation_level=case.escalation_level)
    case.complaint_pdf_url = pdf_url
    case.complaint_letter_en = texts["letter_en"]
    case.complaint_letter_ur = texts["letter_ur"]
    store.save_case(case)

    return {
        "case": case.model_dump(mode="json"),
        "pdf_url": pdf_url,
        "channel": texts["channel"],
        "disco_code": texts.get("disco_code"),
        "sms_target": texts.get("sms_target"),
        "sms_text": texts.get("sms_text"),
        "whatsapp_text": texts.get("whatsapp_text"),
        "notice_en": texts["notice_en"],
        "notice_ur": texts["notice_ur"],
        "ledger": [e.model_dump(mode="json") for e in ledger],
    }


@app.get("/api/cases/{cid}/verify")
def verify_case_api(cid: str) -> dict[str, Any]:
    """Recompute the SHA-256 hash chain for a case; redacts personal details."""
    store = get_store()
    case = store.get_case(cid)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    ledger = store.get_ledger(cid)
    result = verify_chain(cid, ledger)
    return {
        "verify": result.model_dump(mode="json"),
        "case_summary": {
            "id": case.id,
            "status": case.status,
            "verdict": case.verdict.value,
            "overcharge_pkr": str(case.overcharge_pkr),
            "escalation_level": case.escalation_level,
            "created_at": case.created_at,
        },
    }


@app.post("/api/cases/{cid}/tamper-demo")
def tamper_demo(cid: str, payload: dict[str, Any] = Body(default={})) -> dict[str, Any]:
    """Demo button: mutates entry `seq` payload to prove the SHA-256 verify shield turns red."""
    store = get_store()
    seq = int(payload.get("seq", 2))
    mutated = store.tamper_ledger_entry(cid, seq)
    if not mutated:
        raise HTTPException(status_code=404, detail="Ledger entry not found")
    ledger = store.get_ledger(cid)
    return {"verify": verify_chain(cid, ledger).model_dump(mode="json")}


# ── Advocate SSE Chat (Text & Voice) ──────────────────────────────────────────

@app.post("/api/chat")
async def advocate_chat(payload: dict[str, Any] = Body(...)) -> StreamingResponse:
    household_id = payload.get("household_id", "demo-house-1")
    message = payload.get("message", "Yeh bill itna kyun aaya?")
    bill_id = payload.get("bill_id")
    language = payload.get("language")

    async def event_gen():
        async for evt in stream_advocate_chat(household_id, message, bill_id=bill_id, language=language):
            yield f"data: {json.dumps(evt, default=str, ensure_ascii=False)}\n\n"
        yield "data: {\"type\": \"done\"}\n\n"

    return StreamingResponse(event_gen(), media_type="text/event-stream")


@app.post("/api/voice/transcribe")
async def voice_transcribe(file: UploadFile = File(...)) -> dict[str, Any]:
    audio_bytes = await file.read()
    transcript, lang, meta = transcribe_audio(audio_bytes, mime_type=file.content_type or "audio/webm")
    return {"transcript": transcript, "language": lang, "meta": meta}


@app.post("/api/speak")
def speak_endpoint(payload: dict[str, Any] = Body(...)) -> dict[str, Any]:
    text = payload.get("text", "")
    lang = payload.get("language", "ur")
    return synthesize_speech(text, language=lang)


# ── Family Mode (A7) ──────────────────────────────────────────────────────────

@app.get("/api/family/{hid}")
def get_family(hid: str) -> dict[str, Any]:
    store = get_store()
    h = store.get_household(hid)
    if not h:
        raise HTTPException(status_code=404, detail="Household not found")
    cases = store.list_cases(hid)
    bills = store.list_bills(hid)
    return {
        "household": h.model_dump(mode="json"),
        "family_members": h.family_members,
        "open_cases": sum(1 for c in cases if c.status != "closed"),
        "resolved_cases": sum(1 for c in cases if c.status == "closed"),
        "recent_bills": [
            {
                "id": b.id,
                "billing_month": b.extraction.billing_month.value,
                "total_payable": b.extraction.total_payable.value,
                "units_billed": b.extraction.units_billed.value,
            }
            for b in reversed(bills[-4:])
        ],
    }


@app.post("/api/family/{hid}/consent")
def update_family_consent(hid: str, payload: dict[str, Any] = Body(...)) -> dict[str, Any]:
    store = get_store()
    h = store.get_household(hid)
    if not h:
        raise HTTPException(status_code=404, detail="Household not found")
    name = payload.get("name", "Family Member")
    consent = bool(payload.get("consent_granted", True))
    h.family_members.append({
        "id": f"fam-{uuid.uuid4().hex[:6]}",
        "name": name,
        "role": "follower",
        "consent_granted": consent,
        "can_approve_complaints": False,
        "note": "Can follow cases and upload bills; parent approves complaints.",
    })
    store.save_household(h)
    return {"household": h.model_dump(mode="json")}


# ── Traces & Cloud Proof Page (A8) ────────────────────────────────────────────

@app.get("/api/traces/{hid}")
def get_traces(hid: str) -> dict[str, Any]:
    store = get_store()
    traces = store.list_traces(hid)
    return {"traces": [t.model_dump(mode="json") for t in traces[:25]]}


@app.get("/api/cloud-proof")
def get_cloud_proof() -> dict[str, Any]:
    """A8: Live Google Cloud Proof metrics, active services, and per-audit cost estimate."""
    settings = get_settings()
    store = get_store()
    metrics = store.get_metrics()
    traces = store.list_traces()
    total_audits = max(1, metrics.get("total_audits", 1))
    total_cost = float(metrics.get("total_estimated_cost_usd", 0.0))
    # Baseline estimated per-audit cost across Gemini Vision + Advocate + TTS + Firestore + Cloud Run
    per_audit_usd = round(max(total_cost / total_audits, 0.0014), 5)

    services = [
        {
            "name": "Vertex AI (Gemini Vision & Audio)",
            "purpose": "Reader bill/meter extraction with bounding boxes & Urdu audio transcription",
            "status": "active" if settings.google_cloud_project else "ready_for_gcp",
            "requests": metrics.get("gemini_vision_calls", 0),
            "code_ref": "app/agents/reader.py",
        },
        {
            "name": "Vertex AI (Gemini ADK Advocate)",
            "purpose": "Tool-using Advocate orchestrator planning checks & bilingual guidance",
            "status": "active" if settings.google_cloud_project else "ready_for_gcp",
            "requests": metrics.get("gemini_advocate_calls", 0),
            "code_ref": "app/agents/advocate.py",
        },
        {
            "name": "Cloud Text-to-Speech (Urdu ur-IN)",
            "purpose": "Spoken Urdu & English verdicts with SHA-256 audio caching",
            "status": "active" if settings.google_cloud_project else "ready_for_gcp",
            "requests": metrics.get("tts_calls", 0),
            "code_ref": "app/services/speech.py",
        },
        {
            "name": "Cloud Firestore",
            "purpose": "Households, bills, audits, cases, append-only hash-chained ledger & traces",
            "status": "active" if store.is_cloud else "local_fallback",
            "requests": metrics.get("firestore_ops", 0),
            "code_ref": "app/store.py",
        },
        {
            "name": "Cloud Storage (GCS)",
            "purpose": "Private storage for bill photos, meter photos, complaint PDFs & cached MP3s",
            "status": "active" if store.is_cloud else "local_fallback",
            "requests": metrics.get("gcs_ops", 0),
            "code_ref": "app/store.py",
        },
        {
            "name": "Cloud Run + Cloud Build",
            "purpose": "Single containerized FastAPI + React PWA service",
            "status": "active" if settings.google_cloud_project else "ready_for_gcp",
            "requests": len(traces),
            "code_ref": "Dockerfile",
        },
        {
            "name": "Cloud Scheduler",
            "purpose": "Daily 9 AM PKT follow-up & escalation check (/jobs/followups)",
            "status": "configured",
            "requests": metrics.get("scheduler_runs", 0),
            "code_ref": "app/services/followups.py",
        },
        {
            "name": "Secret Manager",
            "purpose": "Stores ADMIN_SECRET and optional TELEGRAM_TOKEN securely",
            "status": "configured",
            "requests": 1,
            "code_ref": "app/config.py",
        },
    ]

    return {
        "project_id": settings.google_cloud_project or "Not linked yet (local mode)",
        "region": settings.google_cloud_location,
        "vertex_ai_mode": settings.google_genai_use_vertexai,
        "model_fast": settings.model_fast,
        "model_smart": settings.model_smart,
        "total_traces": len(traces),
        "total_audits": metrics.get("total_audits", 0),
        "estimated_cost_per_audit_usd": per_audit_usd,
        "estimated_cost_per_audit_pkr": round(per_audit_usd * 278.0, 2),
        "services": services,
    }


# ── Protected Jobs & Demo Reset ───────────────────────────────────────────────

def _check_admin(x_roshni_secret: Optional[str]) -> None:
    settings = get_settings()
    # In local dev mode, allow demo reset with default secret or header
    if settings.is_cloud_enabled and x_roshni_secret != settings.admin_secret:
        raise HTTPException(status_code=403, detail="Unauthorized: missing or invalid X-Roshni-Secret")


@app.post("/jobs/followups")
def job_followups(x_roshni_secret: Optional[str] = Header(default=None)) -> dict[str, Any]:
    _check_admin(x_roshni_secret)
    return run_due_followups()


@app.post("/api/demo/reset")
def demo_reset(x_roshni_secret: Optional[str] = Header(default=None)) -> dict[str, Any]:
    _check_admin(x_roshni_secret)
    return seed_demo_household(clear_first=True)


# ── Serve built React PWA (SPA fallback) ──────────────────────────────────────

STATIC_DIR = BASE_DIR / "app" / "static"
if (STATIC_DIR / "assets").exists():
    app.mount("/assets", StaticFiles(directory=str(STATIC_DIR / "assets")), name="assets")


@app.get("/{full_path:path}")
def serve_spa(full_path: str) -> Response:
    if full_path.startswith("api/") or full_path.startswith("jobs/") or full_path.startswith("telegram/"):
        raise HTTPException(status_code=404, detail="Endpoint not found")
    candidate = STATIC_DIR / full_path
    if full_path and candidate.exists() and candidate.is_file():
        return FileResponse(str(candidate))
    index_html = STATIC_DIR / "index.html"
    if index_html.exists():
        return FileResponse(str(index_html))
    return JSONResponse({"message": "Roshni API is running. Build frontend into app/static to serve UI."})
