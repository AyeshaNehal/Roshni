"""Known-answer unit tests for Roshni deterministic audit engine (C1 to C10)."""
from __future__ import annotations

from decimal import Decimal
import pytest

from app.engine.audit import compute_what_if, run_audit
from app.engine.rulepack import compute_tariff_breakdown, load_rulepack
from app.models import (
    BillExtraction,
    BillRecord,
    ExtractedField,
    MeterReading,
    Severity,
    VerdictStatus,
)


def _clean_bill(
    bill_id: str = "b-clean",
    prev_read: int = 41000,
    units: int = 200,
    prev_date: str = "2026-09-03",
    curr_date: str = "2026-10-03",
    due_date: str = "2026-10-18",
    status: str = "actual",
) -> BillRecord:
    rp = load_rulepack("sample_disco_v1")
    bk = compute_tariff_breakdown(units, rp)
    ext = BillExtraction(
        consumer_number=ExtractedField(value="14-2201-842109", confidence=0.99, confirmed=True),
        billing_month=ExtractedField(value="Oct 2026", confidence=0.99, confirmed=True),
        previous_reading_date=ExtractedField(value=prev_date, confidence=0.99, confirmed=True),
        current_reading_date=ExtractedField(value=curr_date, confidence=0.99, confirmed=True),
        due_date=ExtractedField(value=due_date, confidence=0.99, confirmed=True),
        previous_reading=ExtractedField(value=prev_read, confidence=0.99, confirmed=True),
        current_reading=ExtractedField(value=prev_read + units, confidence=0.99, confirmed=True),
        multiplier=ExtractedField(value=1, confidence=1.0, confirmed=True),
        units_billed=ExtractedField(value=units, confidence=0.99, confirmed=True),
        reading_status=ExtractedField(value=status, confidence=0.99, confirmed=True),
        energy_charge=ExtractedField(value=str(bk["energy_charge"]), confidence=0.99, confirmed=True),
        fca_charge=ExtractedField(value=str(bk["adjustments"]["fca"]), confidence=0.99, confirmed=True),
        qta_charge=ExtractedField(value=str(bk["adjustments"]["qta"]), confidence=0.99, confirmed=True),
        fixed_charge=ExtractedField(value=str(bk["fixed_charge"]), confidence=0.99, confirmed=True),
        electricity_duty=ExtractedField(value=str(bk["taxes"]["electricity_duty"]), confidence=0.99, confirmed=True),
        gst=ExtractedField(value=str(bk["taxes"]["gst"]), confidence=0.99, confirmed=True),
        tv_fee=ExtractedField(value=str(bk["tv_fee"]), confidence=0.99, confirmed=True),
        arrears=ExtractedField(value="0.00", confidence=0.99, confirmed=True),
        late_fee=ExtractedField(value="0.00", confidence=0.99, confirmed=True),
        total_payable=ExtractedField(value=str(bk["total_payable"]), confidence=0.99, confirmed=True),
    )
    return BillRecord(id=bill_id, household_id="h1", extraction=ext, confirmed=True)


def test_clean_bill_verdict_sahi():
    bill = _clean_bill()
    res = run_audit(bill)
    assert res.verdict == VerdictStatus.SAHI
    assert res.overcharge_pkr == Decimal("0.00")
    assert not any(f.severity in (Severity.CRITICAL, Severity.MAJOR) for f in res.findings)
    assert len(res.rupee_flow) >= 3


def test_c1_arithmetic_error():
    bill = _clean_bill("b-c1")
    old_total = Decimal(str(bill.extraction.total_payable.value))
    bill.extraction.total_payable.value = str(old_total + Decimal("1200.00"))
    res = run_audit(bill)
    assert res.verdict == VerdictStatus.GHALAT
    c1 = next(f for f in res.findings if f.rule == "C1")
    assert c1.severity == Severity.CRITICAL
    assert c1.amount_pkr == Decimal("1200.00")


def test_c2_units_mismatch():
    bill = _clean_bill("b-c2", prev_read=41000, units=250)
    bill.extraction.units_billed.value = 320  # 70 extra units
    res = run_audit(bill)
    assert res.verdict == VerdictStatus.GHALAT
    c2 = next(f for f in res.findings if f.rule == "C2")
    assert c2.severity == Severity.CRITICAL
    assert c2.working["difference_units"] == 70


def test_c3_continuity_gap():
    oct_bill = _clean_bill("b-oct", prev_read=40980, units=200)  # ends at 41180
    nov_bill = _clean_bill("b-nov", prev_read=41236, units=200, prev_date="2026-10-03", curr_date="2026-11-03")
    res = run_audit(nov_bill, previous_bills=[oct_bill])
    assert res.verdict == VerdictStatus.GHALAT
    c3 = next(f for f in res.findings if f.rule == "C3")
    assert c3.severity == Severity.CRITICAL
    assert c3.working["gap_units"] == 56


def test_c4_tariff_overcharge():
    bill = _clean_bill("b-c4", units=300)
    inflated = Decimal(str(bill.extraction.energy_charge.value)) + Decimal("1860.00")
    bill.extraction.energy_charge.value = str(inflated)
    # Also update total so C1 doesn't mask C4
    new_total = Decimal(str(bill.extraction.total_payable.value)) + Decimal("1860.00")
    bill.extraction.total_payable.value = str(new_total)
    res = run_audit(bill)
    assert res.verdict == VerdictStatus.CHECK_KAREIN
    c4 = next(f for f in res.findings if f.rule == "C4")
    assert c4.severity == Severity.MAJOR
    assert c4.amount_pkr == Decimal("1860.00")


def test_c5_tax_base_error():
    bill = _clean_bill("b-c5", units=250)
    wrong_gst = Decimal(str(bill.extraction.gst.value)) + Decimal("900.00")
    bill.extraction.gst.value = str(wrong_gst)
    bill.extraction.total_payable.value = str(Decimal(str(bill.extraction.total_payable.value)) + Decimal("900.00"))
    res = run_audit(bill)
    c5 = next(f for f in res.findings if f.rule == "C5")
    assert c5.severity == Severity.MAJOR
    assert c5.amount_pkr == Decimal("900.00")


def test_c6_and_c7_long_cycle_and_consecutive_estimated():
    prev = _clean_bill("b-est-1", status="estimated")
    curr = _clean_bill("b-est-2", prev_read=41200, prev_date="2026-09-20", curr_date="2026-11-01", status="estimated")
    res = run_audit(curr, previous_bills=[prev])
    c6 = next(f for f in res.findings if f.rule == "C6")
    c7 = next(f for f in res.findings if f.rule == "C7")
    assert c6.working["billing_days"] == 42
    assert c7.severity == Severity.MAJOR  # 2 consecutive estimated bills


def test_c8_arrears_with_payment_receipt():
    bill = _clean_bill("b-c8")
    bill.extraction.arrears.value = "2500.00"
    bill.extraction.total_payable.value = str(Decimal(str(bill.extraction.total_payable.value)) + Decimal("2500.00"))
    bill.payment_receipt_date = "2026-10-12"
    res = run_audit(bill)
    c8 = next(f for f in res.findings if f.rule == "C8")
    assert c8.severity == Severity.MAJOR
    assert c8.amount_pkr == Decimal("2500.00")


def test_c10_meter_impossible_reading():
    bill = _clean_bill("b-c10", prev_read=41236, units=348, prev_date="2026-10-03", curr_date="2026-11-03")
    # Bill claims current_reading = 41584 on Nov 3; meter on Nov 24 shows 41512!
    meter = MeterReading(id="m1", household_id="h1", bill_id="b-c10", register=41512, confidence=0.97, taken_at="2026-11-24")
    res = run_audit(bill, meter_readings=[meter])
    assert res.verdict == VerdictStatus.GHALAT
    c10 = next(f for f in res.findings if f.rule == "C10")
    assert c10.severity == Severity.CRITICAL
    assert c10.working["impossible_gap_units"] == 72


def test_low_confidence_never_drives_critical():
    bill = _clean_bill("b-lowconf")
    bill.extraction.total_payable = ExtractedField(value="99999.00", confidence=0.52, confirmed=False)
    res = run_audit(bill)
    c1 = next(f for f in res.findings if f.rule == "C1")
    assert c1.severity == Severity.MAJOR  # Downgraded from Critical because unconfirmed & < 0.80
    assert c1.uncertain is True


def test_what_if_simulator():
    out = compute_what_if(base_units=310, ac_hours_delta=-2.0, units_saved_per_day=0.0, days_in_cycle=30)
    assert out["is_projection"] is True
    assert out["projected_units"] < 310
    assert Decimal(out["bill_delta_pkr"]) < Decimal("0.00")


def test_c11_solar_net_metering_under_credited():
    bill = _clean_bill("b-solar", units=300)
    bill.solar_imported_units = 300
    bill.solar_exported_units = 180
    bill.solar_export_credit_pkr = "500.00"  # Expected 180 * 22 = 3960 -> shortfall 3460
    res = run_audit(bill)
    c11 = next(f for f in res.findings if f.rule == "C11")
    assert c11.severity == Severity.MAJOR
    assert c11.amount_pkr == Decimal("3460.00")
