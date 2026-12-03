"""Deterministic electricity bill audit engine: checks C1 to C10.

Every number in a Roshni verdict comes exclusively from this module using Python Decimal.
Low-confidence unconfirmed fields (< 0.80) never drive a Critical finding without confirmation.
"""
from __future__ import annotations

import statistics
import uuid
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from typing import Any, Optional

from app.engine.rulepack import Rulepack, compute_tariff_breakdown, load_rulepack
from app.models import (
    AuditResult,
    BillExtraction,
    BillRecord,
    ExtractedField,
    Finding,
    MeterReading,
    RupeeFlowSegment,
    Severity,
    VerdictStatus,
)


def _dec(val: Any, default: Decimal = Decimal("0.00")) -> Decimal:
    if val is None or val == "":
        return default
    try:
        cleaned = str(val).replace(",", "").replace("PKR", "").replace("Rs.", "").replace("Rs", "").strip()
        return Decimal(cleaned).quantize(Decimal("0.01"))
    except (InvalidOperation, ValueError):
        return default


def _int(val: Any) -> Optional[int]:
    if val is None or val == "":
        return None
    try:
        cleaned = str(val).replace(",", "").strip()
        return int(Decimal(cleaned))
    except (InvalidOperation, ValueError):
        return None


def _parse_date(val: Any) -> Optional[date]:
    if val is None or val == "":
        return None
    if isinstance(val, date) and not isinstance(val, datetime):
        return val
    s = str(val).strip()
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%d %b %Y", "%d %B %Y"):
        try:
            return datetime.strptime(s[:20], fmt).date()
        except ValueError:
            continue
    try:
        return datetime.fromisoformat(s.replace("Z", "+00:00")).date()
    except ValueError:
        return None


def _is_low_conf(field: ExtractedField, threshold: float = 0.80) -> bool:
    return (not field.confirmed) and field.confidence < threshold


def _downgrade_if_uncertain(sev: Severity, uncertain: bool) -> Severity:
    """Guardrail: low-confidence unconfirmed fields never drive a Critical finding."""
    if uncertain and sev == Severity.CRITICAL:
        return Severity.MAJOR
    return sev


def run_audit(
    bill: BillRecord,
    rulepack_id: str = "sample_disco_v1",
    previous_bills: Optional[list[BillRecord]] = None,
    meter_readings: Optional[list[MeterReading]] = None,
) -> AuditResult:
    rp: Rulepack = load_rulepack(rulepack_id)
    ext: BillExtraction = bill.extraction
    prev_bills = previous_bills or []
    meters = meter_readings or []

    findings: list[Finding] = []
    passed: list[str] = []
    overcharge = Decimal("0.00")
    has_uncertain_overcharge = False

    # Extract typed values
    prev_read = _int(ext.previous_reading.value)
    curr_read = _int(ext.current_reading.value)
    mult = _int(ext.multiplier.value) or 1
    units_billed = _int(ext.units_billed.value)

    energy = _dec(ext.energy_charge.value)
    fca = _dec(ext.fca_charge.value)
    qta = _dec(ext.qta_charge.value)
    fixed = _dec(ext.fixed_charge.value)
    ed = _dec(ext.electricity_duty.value)
    gst = _dec(ext.gst.value)
    tv = _dec(ext.tv_fee.value)
    arrears = _dec(ext.arrears.value)
    late_fee = _dec(ext.late_fee.value)
    total_payable = _dec(ext.total_payable.value)

    # ── C1: Arithmetic (sum of line items == total_payable within tolerance) ──
    line_sum = (energy + fca + qta + fixed + ed + gst + tv + arrears + late_fee).quantize(Decimal("0.01"))
    c1_diff = (total_payable - line_sum).quantize(Decimal("0.01"))
    c1_uncertain = _is_low_conf(ext.total_payable) or _is_low_conf(ext.energy_charge)
    if abs(c1_diff) > rp.tolerance_pkr:
        sev = _downgrade_if_uncertain(Severity.CRITICAL, c1_uncertain)
        amt = max(Decimal("0.00"), c1_diff)
        overcharge += amt
        if c1_uncertain:
            has_uncertain_overcharge = True
        findings.append(Finding(
            id=f"F-{bill.id}-C1",
            rule="C1",
            title_en="Bill total does not match sum of charges",
            title_ur="بل کا کل مجموعہ چارجز کے جوڑ سے میل نہیں کھاتا",
            title_roman="Bill ka total charges ke jor se mel nahi khata",
            severity=sev,
            explanation_en=f"The line items sum to PKR {line_sum:,.2f}, but the bill asks for PKR {total_payable:,.2f} (difference PKR {c1_diff:,.2f}).",
            explanation_ur=f"تمام مدات کا جوڑ PKR {line_sum:,.2f} بنتا ہے، لیکن بل میں PKR {total_payable:,.2f} مانگے گئے ہیں (فرق PKR {c1_diff:,.2f})۔",
            explanation_roman=f"Tamam charges ka jor PKR {line_sum:,.2f} banta hai, lekin bill mein PKR {total_payable:,.2f} likha hai (farq PKR {c1_diff:,.2f}).",
            working={
                "energy_charge": str(energy),
                "fca_charge": str(fca),
                "qta_charge": str(qta),
                "fixed_charge": str(fixed),
                "electricity_duty": str(ed),
                "gst": str(gst),
                "tv_fee": str(tv),
                "arrears": str(arrears),
                "late_fee": str(late_fee),
                "computed_sum": str(line_sum),
                "billed_total": str(total_payable),
                "difference_pkr": str(c1_diff),
            },
            field_name="total_payable",
            box=ext.total_payable.box,
            amount_pkr=amt,
            uncertain=c1_uncertain,
        ))
    else:
        passed.append("C1: Line items sum matches total payable")

    # ── C2: Units ((current - previous) * multiplier == units_billed) ──
    if prev_read is not None and curr_read is not None and units_billed is not None:
        expected_units = (curr_read - prev_read) * mult
        c2_uncertain = _is_low_conf(ext.previous_reading) or _is_low_conf(ext.current_reading) or _is_low_conf(ext.units_billed)
        if expected_units != units_billed:
            sev = _downgrade_if_uncertain(Severity.CRITICAL, c2_uncertain)
            diff_units = units_billed - expected_units
            # Compute financial impact if overbilled units
            amt = Decimal("0.00")
            if diff_units > 0 and expected_units >= 0:
                billed_bk = compute_tariff_breakdown(units_billed, rp)
                exp_bk = compute_tariff_breakdown(expected_units, rp)
                amt = max(Decimal("0.00"), billed_bk["total_payable"] - exp_bk["total_payable"])
                overcharge += amt
            findings.append(Finding(
                id=f"F-{bill.id}-C2",
                rule="C2",
                title_en="Billed units do not match meter readings",
                title_ur="بل کیے گئے یونٹس میٹر ریڈنگ کے فرق سے میل نہیں کھاتے",
                title_roman="Billed units meter reading ke farq se mel nahi khate",
                severity=sev,
                explanation_en=f"({curr_read:,} − {prev_read:,}) × {mult} = {expected_units:,} units, but the bill charges for {units_billed:,} units (difference: {diff_units:+,} units).",
                explanation_ur=f"({curr_read:,} − {prev_read:,}) × {mult} = {expected_units:,} یونٹس بنتے ہیں، لیکن بل میں {units_billed:,} یونٹس لگائے گئے ہیں (فرق: {diff_units:+,} یونٹس)۔",
                explanation_roman=f"({curr_read:,} − {prev_read:,}) × {mult} = {expected_units:,} units bante hain, lekin bill mein {units_billed:,} units lagaye gaye hain.",
                working={
                    "previous_reading": prev_read,
                    "current_reading": curr_read,
                    "multiplier": mult,
                    "expected_units": expected_units,
                    "units_billed": units_billed,
                    "difference_units": diff_units,
                },
                field_name="units_billed",
                box=ext.units_billed.box,
                amount_pkr=amt,
                uncertain=c2_uncertain,
            ))
        else:
            passed.append("C2: Billed units match meter reading difference")

    # ── C3: Continuity (this bill's previous_reading == last bill's current_reading) ──
    last_bill = prev_bills[-1] if prev_bills else None
    if last_bill and prev_read is not None:
        last_curr = _int(last_bill.extraction.current_reading.value)
        if last_curr is not None:
            c3_uncertain = _is_low_conf(ext.previous_reading)
            if prev_read != last_curr:
                sev = _downgrade_if_uncertain(Severity.CRITICAL, c3_uncertain)
                gap = prev_read - last_curr
                findings.append(Finding(
                    id=f"F-{bill.id}-C3",
                    rule="C3",
                    title_en="Starting reading does not continue from last bill",
                    title_ur="اس مہینے کی ابتدائی ریڈنگ پچھلے بل کی آخری ریڈنگ سے میل نہیں کھاتی",
                    title_roman="Is mahine ki pehli reading pichle bill ki akhri reading se mel nahi khati",
                    severity=sev,
                    explanation_en=f"This bill starts at {prev_read:,}, but your previous bill ({last_bill.extraction.billing_month.value or 'last month'}) ended at {last_curr:,} (gap of {gap:+,} units).",
                    explanation_ur=f"یہ بل {prev_read:,} سے شروع ہوتا ہے، جبکہ پچھلا بل ({last_bill.extraction.billing_month.value or 'پچھلا مہینہ'}) {last_curr:,} پر ختم ہوا تھا ({gap:+,} یونٹس کا فرق)۔",
                    explanation_roman=f"Yeh bill {prev_read:,} se shuru hota hai, jabke pichla bill {last_curr:,} par khatam hua tha ({gap:+,} units ka farq).",
                    working={
                        "this_bill_previous_reading": prev_read,
                        "last_bill_current_reading": last_curr,
                        "last_bill_month": last_bill.extraction.billing_month.value,
                        "gap_units": gap,
                    },
                    field_name="previous_reading",
                    box=ext.previous_reading.box,
                    amount_pkr=Decimal("0.00"),
                    uncertain=c3_uncertain,
                ))
            else:
                passed.append("C3: Starting reading matches last bill's ending reading")
    else:
        passed.append("C3: Continuity skipped (no earlier bill in vault yet)")

    # ── C4: Tariff recomputation (energy charge + adjustments vs SAMPLE rulepack) ──
    tariff_bk = compute_tariff_breakdown(units_billed or 0, rp)
    expected_energy = tariff_bk["energy_charge"]
    energy_diff = (energy - expected_energy).quantize(Decimal("0.01"))
    c4_uncertain = _is_low_conf(ext.energy_charge) or _is_low_conf(ext.units_billed)
    if units_billed is not None and abs(energy_diff) > rp.tolerance_pkr:
        amt = max(Decimal("0.00"), energy_diff)
        overcharge += amt
        if c4_uncertain:
            has_uncertain_overcharge = True
        findings.append(Finding(
            id=f"F-{bill.id}-C4",
            rule="C4",
            title_en="Energy charge differs from tariff slab calculation",
            title_ur="انرجی چارج ٹیرف سلیب کے حساب سے مختلف ہے",
            title_roman="Energy charge tariff slab ke hisaab se mukhtalif hai",
            severity=Severity.MAJOR,
            explanation_en=f"For {units_billed:,} units under {rp.name} ({rp.version}), expected energy charge is PKR {expected_energy:,.2f}, but billed energy charge is PKR {energy:,.2f} (difference PKR {energy_diff:+,.2f}).",
            explanation_ur=f"{units_billed:,} یونٹس کے لیے ({rp.label} ٹیرف) متوقع انرجی چارج PKR {expected_energy:,.2f} ہے، لیکن بل میں PKR {energy:,.2f} لگایا گیا ہے (فرق PKR {energy_diff:+,.2f})۔",
            explanation_roman=f"{units_billed:,} units ke liye ({rp.label} rulepack) energy charge PKR {expected_energy:,.2f} banta hai, lekin bill mein PKR {energy:,.2f} hai (farq PKR {energy_diff:+,.2f}).",
            working={
                "units_billed": units_billed,
                "rulepack_id": rp.id,
                "rulepack_version": rp.version,
                "slab_lines": tariff_bk["slab_lines"],
                "expected_energy_charge": str(expected_energy),
                "billed_energy_charge": str(energy),
                "difference_pkr": str(energy_diff),
            },
            field_name="energy_charge",
            box=ext.energy_charge.box,
            amount_pkr=amt,
            uncertain=c4_uncertain,
        ))
    else:
        passed.append(f"C4: Energy charge matches {rp.label} tariff slabs")

    # ── C5: Tax base recomputation (Electricity Duty & GST) ──
    expected_ed = tariff_bk["taxes"].get("electricity_duty", Decimal("0.00"))
    expected_gst = tariff_bk["taxes"].get("gst", Decimal("0.00"))
    # Recompute GST against actual billed energy + adjustments + fixed to isolate pure tax-base errors
    actual_gst_base = energy + fca + qta + fixed
    expected_gst_on_billed = (actual_gst_base * Decimal("18.0") / Decimal("100")).quantize(Decimal("0.01"))
    gst_diff = (gst - expected_gst_on_billed).quantize(Decimal("0.01"))
    ed_diff = (ed - (energy * Decimal("1.5") / Decimal("100")).quantize(Decimal("0.01"))).quantize(Decimal("0.01"))

    if abs(gst_diff) > Decimal("2.00") or abs(ed_diff) > Decimal("2.00"):
        tax_over = max(Decimal("0.00"), gst_diff) + max(Decimal("0.00"), ed_diff)
        overcharge += tax_over
        findings.append(Finding(
            id=f"F-{bill.id}-C5",
            rule="C5",
            title_en="Tax calculated on an unexpected base",
            title_ur="ٹیکس غلط بنیادی رقم پر لگایا گیا ہے",
            title_roman="Tax ghalat base raqam par lagaya gaya hai",
            severity=Severity.MAJOR,
            explanation_en=f"GST should be 18% of PKR {actual_gst_base:,.2f} = PKR {expected_gst_on_billed:,.2f}, but bill charges PKR {gst:,.2f} (diff PKR {gst_diff:+,.2f}). Electricity Duty diff: PKR {ed_diff:+,.2f}.",
            explanation_ur=f"جی ایس ٹی (18%) PKR {expected_gst_on_billed:,.2f} بنتا ہے، لیکن بل میں PKR {gst:,.2f} لگایا گیا ہے (فرق PKR {gst_diff:+,.2f})۔",
            explanation_roman=f"GST 18% ke hisaab se PKR {expected_gst_on_billed:,.2f} banta hai, lekin bill mein PKR {gst:,.2f} lagaya gaya hai (farq PKR {gst_diff:+,.2f}).",
            working={
                "gst_base": str(actual_gst_base),
                "expected_gst": str(expected_gst_on_billed),
                "billed_gst": str(gst),
                "gst_diff": str(gst_diff),
                "expected_ed": str(expected_ed),
                "billed_ed": str(ed),
                "ed_diff": str(ed_diff),
            },
            field_name="gst",
            box=ext.gst.box,
            amount_pkr=tax_over,
        ))
    else:
        passed.append("C5: GST and Electricity Duty match rulepack tax bases")

    # ── C6: Billing period days ──
    d_prev = _parse_date(ext.previous_reading_date.value)
    d_curr = _parse_date(ext.current_reading_date.value)
    billing_days: Optional[int] = None
    if d_prev and d_curr:
        billing_days = (d_curr - d_prev).days
        if billing_days < rp.normal_billing_days.min or billing_days > rp.normal_billing_days.max:
            findings.append(Finding(
                id=f"F-{bill.id}-C6",
                rule="C6",
                title_en=f"Unusual billing cycle length ({billing_days} days)",
                title_ur=f"بلنگ کا دورانیہ غیر معمولی ہے ({billing_days} دن)",
                title_roman=f"Billing cycle ghair mamooli hai ({billing_days} din)",
                severity=Severity.MINOR if billing_days > rp.normal_billing_days.max else Severity.INFO,
                explanation_en=f"This bill covers {billing_days} days ({d_prev} to {d_curr}), outside the typical {rp.normal_billing_days.min}–{rp.normal_billing_days.max} day cycle. Longer cycles can push total units into a higher tariff slab.",
                explanation_ur=f"یہ بل {billing_days} دنوں کا ہے ({d_prev} تا {d_curr})، جو عام {rp.normal_billing_days.min} تا {rp.normal_billing_days.max} دنوں سے باہر ہے۔ لمبے دورانیے سے یونٹس اوپر والے سلیب میں جا سکتے ہیں۔",
                explanation_roman=f"Yeh bill {billing_days} dino ka hai, jo aam {rp.normal_billing_days.min}-{rp.normal_billing_days.max} dino se bahar hai. Lambe cycle se slab barh sakti hai.",
                working={
                    "previous_reading_date": str(d_prev),
                    "current_reading_date": str(d_curr),
                    "billing_days": billing_days,
                    "normal_min": rp.normal_billing_days.min,
                    "normal_max": rp.normal_billing_days.max,
                },
                field_name="current_reading_date",
                box=ext.current_reading_date.box,
            ))
        else:
            passed.append(f"C6: Billing period ({billing_days} days) is within normal range")

    # ── C7: Reading status (estimated / average; Major if 2+ consecutive) ──
    status_str = str(ext.reading_status.value or "actual").lower().strip()
    if status_str in ("estimated", "average", "est", "avg", "defective"):
        consecutive_est = 1
        for pb in reversed(prev_bills):
            p_st = str(pb.extraction.reading_status.value or "actual").lower().strip()
            if p_st in ("estimated", "average", "est", "avg", "defective"):
                consecutive_est += 1
            else:
                break
        sev = Severity.MAJOR if consecutive_est >= 2 else Severity.INFO
        findings.append(Finding(
            id=f"F-{bill.id}-C7",
            rule="C7",
            title_en="Estimated or average meter reading used" + (f" ({consecutive_est} consecutive)" if consecutive_est >= 2 else ""),
            title_ur="تخمینی یا اوسط میٹر ریڈنگ استعمال کی گئی ہے",
            title_roman="Andazay (estimated) ki meter reading istemal hui hai",
            severity=sev,
            explanation_en=f"Reading status is marked '{status_str}'. Take a Meter Check photo to compare your physical meter display against this bill.",
            explanation_ur=f"اس بل پر ریڈنگ '{status_str}' لکھی ہے۔ اپنے میٹر کی تصویر لے کر میٹر چیک کریں۔",
            explanation_roman=f"Bill par reading '{status_str}' likhi hai. Meter ki tasveer le kar Meter Check karein.",
            working={"reading_status": status_str, "consecutive_estimated": consecutive_est},
            field_name="reading_status",
            box=ext.reading_status.box,
        ))
    else:
        passed.append("C7: Meter reading status is Actual")

    # ── C8: Arrears and late fee with user payment receipt ──
    if (arrears > Decimal("0.00") or late_fee > Decimal("0.00")) and bill.payment_receipt_date:
        receipt_d = _parse_date(bill.payment_receipt_date)
        due_d = _parse_date(ext.due_date.value)
        if receipt_d and (due_d is None or receipt_d <= due_d):
            wrong_amt = arrears + late_fee
            overcharge += wrong_amt
            findings.append(Finding(
                id=f"F-{bill.id}-C8",
                rule="C8",
                title_en="Arrears or late fee charged despite timely payment receipt",
                title_ur="وقت پر ادائیگی کی رسید کے باوجود بقایاجات یا لیٹ فیس لگائی گئی",
                title_roman="Waqt par adaigi ki raseed ke bawajood arrears ya late fee lagayi gayi",
                severity=Severity.MAJOR,
                explanation_en=f"You supplied a payment receipt dated {receipt_d}, yet PKR {wrong_amt:,.2f} in arrears/late fees was added.",
                explanation_ur=f"آپ نے {receipt_d} کی ادائیگی کی رسید فراہم کی ہے، پھر بھی PKR {wrong_amt:,.2f} بقایاجات/لیٹ فیس شامل ہے۔",
                explanation_roman=f"Aap ki payment raseed {receipt_d} ki hai, phir bhi PKR {wrong_amt:,.2f} arrears/late fee lagayi gayi hai.",
                working={
                    "receipt_date": str(receipt_d),
                    "due_date": str(due_d) if due_d else None,
                    "arrears": str(arrears),
                    "late_fee": str(late_fee),
                },
                field_name="arrears",
                box=ext.arrears.box,
                amount_pkr=wrong_amt,
            ))
    elif arrears == Decimal("0.00") and late_fee == Decimal("0.00"):
        passed.append("C8: No disputed arrears or late fee")

    # ── C9: Spike vs trailing 12-month median ──
    hist_units = [_int(b.extraction.units_billed.value) for b in prev_bills[-12:]]
    hist_units = [u for u in hist_units if u is not None and u > 0]
    if units_billed is not None and len(hist_units) >= 3:
        med = Decimal(str(statistics.median(hist_units)))
        ratio = (Decimal(units_billed) / med).quantize(Decimal("0.01")) if med > 0 else Decimal("1.00")
        if ratio >= rp.spike_threshold_ratio:
            pct = int((ratio - Decimal("1")) * 100)
            findings.append(Finding(
                id=f"F-{bill.id}-C9",
                rule="C9",
                title_en=f"Usage spike: {pct}% above your 12-month median",
                title_ur=f"بجلی کے استعمال میں اضافہ: سالانہ اوسط سے {pct}% زیادہ",
                title_roman=f"Units mein izafa: 12 mahine ke median se {pct}% zyada",
                severity=Severity.INFO,
                explanation_en=f"Billed units ({units_billed:,}) are {pct}% higher than your trailing median ({int(med):,} units). Check billing days, season, and meter continuity.",
                explanation_ur=f"اس مہینے کے یونٹس ({units_billed:,}) آپ کے پچھلے اوسط ({int(med):,} یونٹس) سے {pct}% زیادہ ہیں۔",
                explanation_roman=f"Is mahine ke units ({units_billed:,}) aap ke median ({int(med):,} units) se {pct}% zyada hain.",
                working={
                    "units_billed": units_billed,
                    "trailing_median": float(med),
                    "ratio": float(ratio),
                    "percent_above_median": pct,
                },
                field_name="units_billed",
                box=ext.units_billed.box,
            ))
        else:
            passed.append("C9: Units are within normal historical range")

    # ── C10: Meter Check (a meter register only goes up!) ──
    if meters and curr_read is not None:
        latest_meter = meters[-1]
        if latest_meter.register is not None:
            m_reg = latest_meter.register
            m_date = _parse_date(latest_meter.taken_at) or date.today()
            c10_uncertain = latest_meter.confidence < 0.80 and latest_meter.source == "photo"
            if m_reg < curr_read and (d_curr is None or m_date >= d_curr):
                sev = _downgrade_if_uncertain(Severity.CRITICAL, c10_uncertain)
                excess_units = curr_read - m_reg
                est_over = Decimal("0.00")
                if prev_read is not None and m_reg >= prev_read:
                    actual_bk = compute_tariff_breakdown((m_reg - prev_read) * mult, rp)
                    est_over = max(Decimal("0.00"), tariff_bk["total_payable"] - actual_bk["total_payable"])
                    overcharge = max(overcharge, est_over)
                findings.append(Finding(
                    id=f"F-{bill.id}-C10",
                    rule="C10",
                    title_en="Impossible bill reading — physical meter is lower!",
                    title_ur="ناممکن بل ریڈنگ — میٹر پر اس سے کم ریڈنگ ہے!",
                    title_roman="Namumkin reading — asal meter abhi is reading tak nahi pohancha!",
                    severity=sev,
                    explanation_en=f"A meter only goes up. Your meter shows {m_reg:,} on {m_date}, which is LOWER than the {curr_read:,} claimed on the bill ({d_curr or 'earlier'}). Difference: {excess_units:,} units.",
                    explanation_ur=f"میٹر کی ریڈنگ صرف آگے بڑھتی ہے۔ {m_date} کو آپ کے میٹر پر {m_reg:,} ہے، جو بل میں لکھی ریڈنگ {curr_read:,} سے {excess_units:,} یونٹس کم ہے۔ یہ بل ناممکن ہے۔",
                    explanation_roman=f"Meter sirf aage barhta hai. Aap ka meter {m_reg:,} dikha raha hai, jo bill ki reading {curr_read:,} se {excess_units:,} units kam hai. Yeh bill namumkin hai.",
                    working={
                        "meter_register": m_reg,
                        "meter_date": str(m_date),
                        "bill_current_reading": curr_read,
                        "bill_reading_date": str(d_curr) if d_curr else None,
                        "impossible_gap_units": excess_units,
                        "estimated_overcharge_pkr": str(est_over),
                    },
                    field_name="current_reading",
                    box=ext.current_reading.box,
                    amount_pkr=est_over,
                    uncertain=c10_uncertain,
                ))
            else:
                days_since = max(1, (m_date - d_curr).days) if d_curr else 1
                delta = m_reg - curr_read
                implied_daily = round(delta / days_since, 2)
                avg_hist_daily = (sum(hist_units) / (len(hist_units) * 30.0)) if hist_units else 10.0
                if implied_daily > avg_hist_daily * float(rp.meter_implausible_daily_multiplier) and delta > 30:
                    findings.append(Finding(
                        id=f"F-{bill.id}-C10",
                        rule="C10",
                        title_en="Meter shows unusually high daily usage since bill date",
                        title_ur="بل کی تاریخ کے بعد میٹر پر روزانہ استعمال غیر معمولی زیادہ ہے",
                        title_roman="Bill date ke baad meter par rozana units bohot zyada barh gaye hain",
                        severity=Severity.MINOR,
                        explanation_en=f"Meter reads {m_reg:,} ({delta:,} units in {days_since} days = {implied_daily} units/day vs typical {avg_hist_daily:.1f}/day).",
                        explanation_ur=f"میٹر {m_reg:,} دکھا رہا ہے ({days_since} دنوں میں {delta:,} یونٹس = {implied_daily} یونٹس روزانہ)۔",
                        explanation_roman=f"Meter {m_reg:,} dikha raha hai ({days_since} dino mein {delta:,} units = {implied_daily} units/day).",
                        working={
                            "meter_register": m_reg,
                            "bill_current_reading": curr_read,
                            "days_since_bill": days_since,
                            "implied_daily_units": implied_daily,
                            "historical_daily_avg": round(avg_hist_daily, 2),
                        },
                        field_name="current_reading",
                        box=ext.current_reading.box,
                    ))
                else:
                    passed.append(f"C10: Physical meter ({m_reg:,}) is consistent with bill reading ({curr_read:,})")

    # ── C11: Solar Net-Metering (Green Meter) Check ──
    if bill.solar_exported_units is not None and bill.solar_exported_units > 0:
        exp_units = int(bill.solar_exported_units)
        imp_units = int(bill.solar_imported_units if bill.solar_imported_units is not None else (units_billed or 0))
        credited_pkr = _dec(bill.solar_export_credit_pkr)
        # NEPRA national average power purchase price buyback benchmark (~PKR 22.00/kWh)
        buyback_rate = Decimal("22.00")
        expected_credit = (Decimal(exp_units) * buyback_rate).quantize(Decimal("0.01"))
        shortfall = (expected_credit - credited_pkr).quantize(Decimal("0.01"))
        net_units = max(0, imp_units - exp_units)
        if shortfall > Decimal("100.00"):
            overcharge += shortfall
            findings.append(Finding(
                id=f"F-{bill.id}-C11",
                rule="C11",
                title_en="Solar net-metering export units under-credited",
                title_ur="سولر نیٹ میٹرنگ کے ایکسپورٹ یونٹس کا کریڈٹ کم دیا گیا ہے",
                title_roman="Solar net-metering ke export units ka credit kam diya gaya hai",
                severity=Severity.MAJOR,
                explanation_en=f"Your green meter exported {exp_units:,} kWh (imported {imp_units:,} kWh, net {net_units:,} kWh). At PKR {buyback_rate}/kWh benchmark, expected export credit is PKR {expected_credit:,.2f}, but only PKR {credited_pkr:,.2f} was credited (shortfall PKR {shortfall:,.2f}).",
                explanation_ur=f"آپ کے گرین میٹر نے {exp_units:,} یونٹس ایکسپورٹ کیے۔ متوقع کریڈٹ PKR {expected_credit:,.2f} بنتا ہے، لیکن بل میں صرف PKR {credited_pkr:,.2f} شامل ہے (کمی PKR {shortfall:,.2f})۔",
                explanation_roman=f"Aap ke green meter ne {exp_units:,} units export kiye. Mutawaqqa credit PKR {expected_credit:,.2f} banta hai, lekin bill mein sirf PKR {credited_pkr:,.2f} diya gaya (kami PKR {shortfall:,.2f}).",
                working={
                    "solar_imported_units": imp_units,
                    "solar_exported_units": exp_units,
                    "net_units": net_units,
                    "buyback_rate_pkr": str(buyback_rate),
                    "expected_credit_pkr": str(expected_credit),
                    "billed_credit_pkr": str(credited_pkr),
                    "shortfall_pkr": str(shortfall),
                },
                field_name="units_billed",
                box=ext.units_billed.box,
                amount_pkr=shortfall,
            ))
        else:
            passed.append(f"C11: Solar net-metering export ({exp_units:,} kWh) properly credited")

    # ── Verdict & Score calculation ──
    has_critical = any(f.severity == Severity.CRITICAL for f in findings)
    has_major = any(f.severity == Severity.MAJOR for f in findings)
    if has_critical:
        verdict = VerdictStatus.GHALAT
    elif has_major:
        verdict = VerdictStatus.CHECK_KAREIN
    else:
        verdict = VerdictStatus.SAHI

    # Score (0-100): start at 100, deduct deterministically by severity
    score = 100
    for f in findings:
        if f.severity == Severity.CRITICAL:
            score -= 35
        elif f.severity == Severity.MAJOR:
            score -= 20
        elif f.severity == Severity.MINOR:
            score -= 10
        elif f.severity == Severity.INFO:
            score -= 4
    score = max(12, min(100, score))

    # ── Rupee Flow segments (A1) ──
    flow_base = max(total_payable, Decimal("1.00"))
    raw_segments = [
        ("energy", "Energy Charge", "انرجی چارج", "Energy Charge", energy, tariff_bk["energy_charge"], "C4",
         f"{units_billed or 0} units across tariff slabs (expected PKR {tariff_bk['energy_charge']:,.2f})",
         any(f.rule == "C4" for f in findings)),
        ("adjustments", "Fuel & Quarterly Adjustments", "فیول اور سہ ماہی ایڈجسٹمنٹ", "FCA & QTA Adjustments", fca + qta, tariff_bk["adjustments_total"], "C4",
         f"FCA PKR {fca:,.2f} + QTA PKR {qta:,.2f}", False),
        ("fixed", "Fixed & TV Fee", "فکسڈ چارجز اور ٹی وی فیس", "Fixed & TV Fee", fixed + tv, tariff_bk["fixed_charge"] + tariff_bk["tv_fee"], "C1",
         f"Fixed PKR {fixed:,.2f} + TV Fee PKR {tv:,.2f}", False),
        ("taxes", "Taxes (GST & Duty)", "ٹیکسز (جی ایس ٹی اور ڈیوٹی)", "Taxes (GST & Duty)", gst + ed, expected_gst_on_billed + expected_ed, "C5",
         f"GST PKR {gst:,.2f} + Electricity Duty PKR {ed:,.2f}",
         any(f.rule == "C5" for f in findings)),
        ("arrears", "Arrears & Late Fee", "بقایاجات اور لیٹ فیس", "Arrears & Late Fee", arrears + late_fee, Decimal("0.00"), "C8",
         f"Arrears PKR {arrears:,.2f} + Late Fee PKR {late_fee:,.2f}",
         any(f.rule == "C8" for f in findings)),
    ]
    rupee_flow = [
        RupeeFlowSegment(
            id=seg_id,
            label_en=l_en,
            label_ur=l_ur,
            label_roman=l_rom,
            amount_pkr=amt,
            expected_pkr=exp,
            percent=round(float(amt / flow_base * 100), 1),
            rule_ref=rule_ref,
            working_summary=work,
            has_issue=issue,
        )
        for seg_id, l_en, l_ur, l_rom, amt, exp, rule_ref, work, issue in raw_segments
        if amt > Decimal("0.00") or seg_id in ("energy", "taxes", "fixed")
    ]

    # Working lines table
    working_lines = [
        {"item": "Energy Charge", "billed_pkr": str(energy), "expected_pkr": str(tariff_bk["energy_charge"]), "rule": "C4"},
        {"item": "FCA + QTA Adjustments", "billed_pkr": str(fca + qta), "expected_pkr": str(tariff_bk["adjustments_total"]), "rule": "C4"},
        {"item": "Fixed Charges + TV Fee", "billed_pkr": str(fixed + tv), "expected_pkr": str(tariff_bk["fixed_charge"] + tariff_bk["tv_fee"]), "rule": "C1"},
        {"item": "Electricity Duty (1.5%)", "billed_pkr": str(ed), "expected_pkr": str((energy * Decimal("0.015")).quantize(Decimal("0.01"))), "rule": "C5"},
        {"item": "GST (18%)", "billed_pkr": str(gst), "expected_pkr": str(expected_gst_on_billed), "rule": "C5"},
        {"item": "Arrears & Late Fee", "billed_pkr": str(arrears + late_fee), "expected_pkr": "0.00", "rule": "C8"},
        {"item": "Total Payable", "billed_pkr": str(total_payable), "expected_pkr": str(line_sum), "rule": "C1"},
    ]

    # Summaries
    issue_count = sum(1 for f in findings if f.severity in (Severity.CRITICAL, Severity.MAJOR))
    if verdict == VerdictStatus.GHALAT:
        summary_en = f"Ghalat: {issue_count} serious issue(s) found." + (f" Possible overcharge: PKR {overcharge:,.0f}." if overcharge > 0 else "")
        summary_ur = f"غلط: اس بل میں {issue_count} سنگین مسئلے ملے ہیں۔" + (f" ممکنہ زیادتی PKR {overcharge:,.0f} ہے۔" if overcharge > 0 else "")
        summary_roman = f"Ghalat: is bill mein {issue_count} sangeen masle mile hain." + (f" Mumkin ziyadti PKR {overcharge:,.0f} hai." if overcharge > 0 else "")
    elif verdict == VerdictStatus.CHECK_KAREIN:
        summary_en = f"Check karein: {issue_count} issue(s) need attention." + (f" Possible overcharge: PKR {overcharge:,.0f}." if overcharge > 0 else "")
        summary_ur = f"چیک کریں: اس بل میں {issue_count} نکات پر توجہ ضروری ہے۔" + (f" ممکنہ زیادتی PKR {overcharge:,.0f} ہے۔" if overcharge > 0 else "")
        summary_roman = f"Check karein: is bill mein {issue_count} cheezein dekhne wali hain." + (f" Mumkin ziyadti PKR {overcharge:,.0f} hai." if overcharge > 0 else "")
    else:
        summary_en = "Sahi: No major billing errors found. All core arithmetic and tariff checks passed."
        summary_ur = "صحیح: اس بل میں کوئی بڑا مسئلہ نہیں ملا۔ تمام بنیادی حساب درست ہیں۔"
        summary_roman = "Sahi: Is bill mein koi bara masla nahi mila. Tamam buniyadi hisaab durust hain."

    overcharge_range = None
    if has_uncertain_overcharge and overcharge > 0:
        overcharge_range = [(overcharge * Decimal("0.85")).quantize(Decimal("0.01")), overcharge]

    return AuditResult(
        id=f"aud-{uuid.uuid4().hex[:10]}",
        bill_id=bill.id,
        household_id=bill.household_id,
        rulepack_id=rp.id,
        rulepack_name=rp.name,
        rulepack_version=rp.version,
        rulepack_effective_date=rp.effective_date,
        rulepack_source_url=rp.source_url,
        rulepack_is_sample=rp.is_sample,
        verdict=verdict,
        score=score,
        overcharge_pkr=overcharge.quantize(Decimal("0.01")),
        overcharge_range_pkr=overcharge_range,
        findings=findings,
        passed_checks=passed,
        rupee_flow=rupee_flow,
        working_lines=working_lines,
        summary_en=summary_en,
        summary_ur=summary_ur,
        summary_roman=summary_roman,
    )


def compute_what_if(
    base_units: int,
    ac_hours_delta: float = 0.0,
    units_saved_per_day: float = 0.0,
    days_in_cycle: int = 30,
    rulepack_id: str = "sample_disco_v1",
) -> dict[str, Any]:
    """Deterministic What-If Simulator (A2). Engine numbers only, labelled as projections."""
    rp = load_rulepack(rulepack_id)
    # 1.5-ton inverter AC averages ~1.2 kWh per hour
    ac_units_delta = round(ac_hours_delta * 1.2 * days_in_cycle)
    saved_units = round(units_saved_per_day * days_in_cycle)
    projected_units = max(0, int(base_units + ac_units_delta - saved_units))

    base_bk = compute_tariff_breakdown(base_units, rp)
    proj_bk = compute_tariff_breakdown(projected_units, rp)
    diff_pkr = (proj_bk["total_payable"] - base_bk["total_payable"]).quantize(Decimal("0.01"))

    def _slab_name(u: int) -> str:
        for s in rp.slabs:
            if s.max_units is None or u <= s.max_units:
                return s.label
        return rp.slabs[-1].label

    return {
        "is_projection": True,
        "rulepack_id": rp.id,
        "rulepack_version": rp.version,
        "rulepack_is_sample": rp.is_sample,
        "base_units": base_units,
        "projected_units": projected_units,
        "units_delta": projected_units - base_units,
        "base_slab": _slab_name(base_units),
        "projected_slab": _slab_name(projected_units),
        "slab_changed": _slab_name(base_units) != _slab_name(projected_units),
        "base_bill_pkr": str(base_bk["total_payable"]),
        "projected_bill_pkr": str(proj_bk["total_payable"]),
        "bill_delta_pkr": str(diff_pkr),
        "assumptions": f"Projection using {rp.name} ({rp.version}); assumes 1.2 kWh/hr for AC adjustment over {days_in_cycle} days.",
    }
