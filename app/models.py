"""Pydantic domain models for Roshni.

All monetary values use Python Decimal (serialized as strings/numbers cleanly)
so floating-point rounding never enters the audit engine or complaint letters.
"""
from __future__ import annotations

from datetime import datetime, date
from decimal import Decimal
from enum import Enum
from typing import Any, Optional
from pydantic import BaseModel, Field


class Severity(str, Enum):
    CRITICAL = "Critical"
    MAJOR = "Major"
    MINOR = "Minor"
    INFO = "Info"
    PASS = "Pass"


class VerdictStatus(str, Enum):
    SAHI = "Sahi"
    CHECK_KAREIN = "Check karein"
    GHALAT = "Ghalat"


class ReadingStatus(str, Enum):
    ACTUAL = "actual"
    ESTIMATED = "estimated"
    AVERAGE = "average"
    DEFECTIVE = "defective"


class ExtractedField(BaseModel):
    """Single field extracted by the Reader agent with confidence and normalized box."""
    value: Optional[Any] = None
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    box: Optional[list[float]] = Field(
        default=None,
        description="Normalized bounding box [x0, y0, x1, y1] in 0..1 coordinates",
    )
    confirmed: bool = False


class BillExtraction(BaseModel):
    """Structured output from the Reader agent for an electricity bill image."""
    consumer_number: ExtractedField = Field(default_factory=ExtractedField)
    consumer_name: ExtractedField = Field(default_factory=ExtractedField)
    disco_name: ExtractedField = Field(default_factory=ExtractedField)
    billing_month: ExtractedField = Field(default_factory=ExtractedField)
    previous_reading_date: ExtractedField = Field(default_factory=ExtractedField)
    current_reading_date: ExtractedField = Field(default_factory=ExtractedField)
    due_date: ExtractedField = Field(default_factory=ExtractedField)
    previous_reading: ExtractedField = Field(default_factory=ExtractedField)
    current_reading: ExtractedField = Field(default_factory=ExtractedField)
    multiplier: ExtractedField = Field(default_factory=lambda: ExtractedField(value=1, confidence=1.0))
    units_billed: ExtractedField = Field(default_factory=ExtractedField)
    reading_status: ExtractedField = Field(default_factory=lambda: ExtractedField(value="actual", confidence=0.95))
    energy_charge: ExtractedField = Field(default_factory=ExtractedField)
    fca_charge: ExtractedField = Field(default_factory=lambda: ExtractedField(value="0", confidence=0.95))
    qta_charge: ExtractedField = Field(default_factory=lambda: ExtractedField(value="0", confidence=0.95))
    fixed_charge: ExtractedField = Field(default_factory=lambda: ExtractedField(value="0", confidence=0.95))
    electricity_duty: ExtractedField = Field(default_factory=lambda: ExtractedField(value="0", confidence=0.95))
    gst: ExtractedField = Field(default_factory=lambda: ExtractedField(value="0", confidence=0.95))
    tv_fee: ExtractedField = Field(default_factory=lambda: ExtractedField(value="35", confidence=0.95))
    arrears: ExtractedField = Field(default_factory=lambda: ExtractedField(value="0", confidence=0.95))
    late_fee: ExtractedField = Field(default_factory=lambda: ExtractedField(value="0", confidence=0.95))
    total_payable: ExtractedField = Field(default_factory=ExtractedField)
    notes: Optional[str] = None

    def low_confidence_fields(self, threshold: float = 0.80) -> list[str]:
        low: list[str] = []
        for name in self.model_fields:
            if name == "notes":
                continue
            f = getattr(self, name)
            if isinstance(f, ExtractedField) and f.value is not None and not f.confirmed and f.confidence < threshold:
                low.append(name)
        return low


class MeterReading(BaseModel):
    """Structured output from the Reader agent for a meter photo (or typed entry)."""
    id: Optional[str] = None
    household_id: str = "demo-house-1"
    bill_id: Optional[str] = None
    image_path: Optional[str] = None
    register: Optional[int] = None
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    box: Optional[list[float]] = None
    taken_at: str = Field(default_factory=lambda: datetime.utcnow().isoformat() + "Z")
    source: str = "photo"  # "photo" | "typed"


class BillRecord(BaseModel):
    """Persisted bill document in a household's vault."""
    id: str
    household_id: str
    city: Optional[str] = None
    rulepack_id: Optional[str] = None
    image_path: Optional[str] = None
    image_url: Optional[str] = None
    extraction: BillExtraction
    confirmed: bool = False
    is_sample: bool = True
    sample_variant: Optional[str] = None
    payment_receipt_date: Optional[str] = None
    payment_receipt_amount: Optional[str] = None
    solar_imported_units: Optional[int] = None
    solar_exported_units: Optional[int] = None
    solar_export_credit_pkr: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.utcnow().isoformat() + "Z")


class Finding(BaseModel):
    """Single deterministic audit finding produced by checks C1-C10."""
    id: str
    rule: str  # C1 .. C10
    title_en: str
    title_ur: str
    title_roman: str
    severity: Severity
    explanation_en: str
    explanation_ur: str
    explanation_roman: str
    working: dict[str, Any] = Field(default_factory=dict)
    field_name: Optional[str] = None
    box: Optional[list[float]] = None
    amount_pkr: Decimal = Decimal("0.00")
    uncertain: bool = False


class RupeeFlowSegment(BaseModel):
    """Segment for the Rupee Flow breakdown visualization (A1)."""
    id: str
    label_en: str
    label_ur: str
    label_roman: str
    amount_pkr: Decimal
    expected_pkr: Optional[Decimal] = None
    percent: float
    rule_ref: str
    working_summary: str
    has_issue: bool = False


class AuditResult(BaseModel):
    """Complete deterministic audit result for a bill."""
    id: str
    bill_id: str
    household_id: str
    rulepack_id: str
    rulepack_name: str
    rulepack_version: str
    rulepack_effective_date: str
    rulepack_source_url: str
    rulepack_is_sample: bool = True
    verdict: VerdictStatus
    score: int = Field(ge=0, le=100, description="Trust/correctness dial score 0-100")
    overcharge_pkr: Decimal = Decimal("0.00")
    overcharge_range_pkr: Optional[list[Decimal]] = None
    findings: list[Finding] = Field(default_factory=list)
    passed_checks: list[str] = Field(default_factory=list)
    rupee_flow: list[RupeeFlowSegment] = Field(default_factory=list)
    working_lines: list[dict[str, Any]] = Field(default_factory=list)
    summary_en: str = ""
    summary_ur: str = ""
    summary_roman: str = ""
    audio_url_ur: Optional[str] = None
    audio_url_en: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.utcnow().isoformat() + "Z")


class LedgerEntry(BaseModel):
    """Append-only SHA-256 hash-chained case ledger entry."""
    seq: int
    case_id: str
    type: str  # BILL_ADDED, EXTRACTION_CONFIRMED, FINDING_RAISED, METER_ADDED, COMPLAINT_APPROVED, FOLLOWUP_SCHEDULED, ESCALATED, CLOSED
    payload: dict[str, Any]
    ts: str
    prev_hash: str
    hash: str


class VerifyResult(BaseModel):
    case_id: str
    ok: bool
    total_entries: int
    broken_at: Optional[int] = None
    expected_hash: Optional[str] = None
    actual_hash: Optional[str] = None
    entries: list[LedgerEntry] = Field(default_factory=list)


class CaseRecord(BaseModel):
    id: str
    household_id: str
    bill_id: str
    audit_id: Optional[str] = None
    status: str = "open"  # open | approved | waiting | escalated | closed
    language: str = "ur"
    verdict: VerdictStatus = VerdictStatus.CHECK_KAREIN
    overcharge_pkr: Decimal = Decimal("0.00")
    followup_due: Optional[str] = None
    escalation_level: int = 1
    complaint_pdf_url: Optional[str] = None
    complaint_letter_en: Optional[str] = None
    complaint_letter_ur: Optional[str] = None
    approved_at: Optional[str] = None
    approved_by: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.utcnow().isoformat() + "Z")


class Household(BaseModel):
    id: str
    name: str
    language: str = "ur"
    owner_id: str = "owner-khalida"
    masked_consumer_no: str = "••••-••84-2109"
    rulepack_id: str = "sample_disco_v1"
    family_members: list[dict[str, Any]] = Field(default_factory=list)
    created_at: str = Field(default_factory=lambda: datetime.utcnow().isoformat() + "Z")


class TraceStep(BaseModel):
    step: str
    agent: str  # "Reader" | "Advocate" | "Engine" | "TTS"
    tool: str
    input_summary: Any
    output_summary: Any
    ms: int
    status: str = "done"
    gcp_service: Optional[str] = None
    estimated_cost_usd: float = 0.0
    ts: str = Field(default_factory=lambda: datetime.utcnow().isoformat() + "Z")


class TraceRecord(BaseModel):
    id: str
    household_id: str
    bill_id: Optional[str] = None
    steps: list[TraceStep] = Field(default_factory=list)
    total_ms: int = 0
    created_at: str = Field(default_factory=lambda: datetime.utcnow().isoformat() + "Z")


class SlabGuardResult(BaseModel):
    household_id: str
    current_units: int
    days_elapsed: int
    days_in_cycle: int
    remaining_days: int
    avg_daily_units: float
    projected_units: int
    next_threshold: Optional[int] = None
    units_to_threshold: Optional[int] = None
    daily_reduction_needed: Optional[float] = None
    status: str  # "safe" | "near" | "over"
    projected_bill_pkr: Decimal
    threshold_bill_pkr: Optional[Decimal] = None
    assumptions_en: str
    assumptions_ur: str
    is_projection: bool = True


class WhatIfRequest(BaseModel):
    base_units: int = Field(ge=0, le=5000)
    ac_hours_delta: float = Field(default=0.0, ge=-12.0, le=12.0)
    units_saved_per_day: float = Field(default=0.0, ge=0.0, le=50.0)
    days_in_cycle: int = Field(default=30, ge=15, le=45)
    rulepack_id: str = "sample_disco_v1"
