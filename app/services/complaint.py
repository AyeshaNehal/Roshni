"""Deterministic bilingual Complaint Pack generator (ReportLab PDF + Urdu/English letters).

Every rupee figure, reading, and rule ID in the complaint letter comes strictly from
the deterministic AuditResult — never invented by an LLM.
"""
from __future__ import annotations

import io
from datetime import datetime
from typing import Any, Optional

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.engine.rulepack import load_channels
from app.models import AuditResult, BillRecord, CaseRecord, LedgerEntry
from app.store import get_store


def _mask_consumer(num: Optional[str]) -> str:
    s = str(num or "0000-0000")
    if len(s) <= 4:
        return "••••"
    return "••••-••" + s[-4:]


def _resolve_disco_key(disco_name: Optional[str]) -> Optional[str]:
    s = (disco_name or "").upper()
    if "LESCO" in s or "LAHORE" in s:
        return "LESCO"
    if "IESCO" in s or "ISLAMABAD" in s:
        return "IESCO"
    if "K-ELECTRIC" in s or "KESC" in s or "KARACHI" in s or s.strip() == "KE":
        return "KE"
    return None


def build_complaint_texts(
    case: CaseRecord,
    bill: BillRecord,
    audit: AuditResult,
    escalation_level: int = 1,
) -> dict[str, Any]:
    channels = load_channels()
    ext = bill.extraction
    disco_key = _resolve_disco_key(ext.disco_name.value)
    by_disco = channels.get("by_disco", {})
    if disco_key and disco_key in by_disco:
        level_cfg = by_disco[disco_key]["level1" if escalation_level == 1 else "level2"]
    else:
        level_cfg = next((l for l in channels["levels"] if l["level"] == escalation_level), channels["levels"][0])
    masked_no = _mask_consumer(ext.consumer_number.value)
    month = ext.billing_month.value or "Current Cycle"
    total = ext.total_payable.value or "0.00"
    overcharge = f"PKR {audit.overcharge_pkr:,.2f}"

    findings_en = "\n".join(
        f"  • [{f.rule} — {f.severity.value}] {f.title_en}: {f.explanation_en}"
        for f in audit.findings
    ) or "  • Requesting manual billing verification."

    findings_ur = "\n".join(
        f"  • [{f.rule}] {f.title_ur}: {f.explanation_ur}"
        for f in audit.findings
    ) or "  • بل کی دستی تصدیق کی درخواست ہے۔"

    subject_en = (
        f"Formal Billing Dispute & Correction Request — Consumer {masked_no} ({month})"
        if escalation_level == 1
        else f"ESCALATION (Level 2): Unresolved Billing Dispute — Case {case.id} ({month})"
    )

    letter_en = f"""To: {level_cfg['name_en']}
Date: {datetime.utcnow().strftime('%d %B %Y')}
Case ID: {case.id}  |  Consumer Reference (masked): {masked_no}
Subject: {subject_en}

Dear Sir/Madam,

I am writing to formally request a review and correction of my electricity bill for {month} (Total Billed: PKR {total}).
An automated deterministic audit using {audit.rulepack_name} ({audit.rulepack_version}, effective {audit.rulepack_effective_date}) identified the following discrepancies:

{findings_en}

Computed Possible Overcharge (Engine Result): {overcharge}

Supporting evidence (bill photograph, meter check where applicable, and SHA-256 tamper-evident case ledger) is attached and verifiable under Case ID {case.id}.
Kindly issue a corrected bill and confirm resolution within {level_cfg['response_days']} days.

Disclaimer: Prepared with Roshni (decision support, not legal advice). {channels['notice_en']}

Sincerely,
{ext.consumer_name.value or 'Account Holder'}"""

    letter_ur = f"""بخدمت: {level_cfg['name_ur']}
تاریخ: {datetime.utcnow().strftime('%Y-%m-%d')}
کیس نمبر: {case.id}  |  صارف نمبر: {masked_no}
موضوع: بجلی کے بل ({month}) میں غلطی کی درستی کی درخواست

جنابِ عالی،

گزارش ہے کہ میرے ماہ {month} کے بجلی کے بل (کل رقم: PKR {total}) میں درج ذیل تضادات پائے گئے ہیں (ٹیرف رول پیک: {audit.rulepack_name} {audit.rulepack_version}):

{findings_ur}

انجن کے حساب سے ممکنہ اضافی رقم: {overcharge}

بل کی تصویر، میٹر کی تصدیق اور کیس لیجر کے ثبوت منسلک ہیں۔ برائے کرم {level_cfg['response_days']} دن کے اندر درست بل جاری کیا جائے۔

نوٹ: یہ دستاویز روشنی (فیصلہ سازی میں مدد، قانونی مشورہ نہیں) کی مدد سے تیار کی گئی ہے۔ {channels['notice_ur']}

العارض،
{ext.consumer_name.value or 'صارف'}"""

    sms_target = "8119" if disco_key == "KE" else "118 / PITC CCMS"
    sms_text = (
        f"COMP {str(ext.consumer_number.value or '0400000000000').replace('-', '')[:13]}"
        if disco_key == "KE"
        else f"Roshni Billing Dispute ({disco_key or 'DISCO'}): Ref {masked_no}, Month {month}, Case {case.id}, Possible Overcharge {overcharge}. Requesting review."
    )
    whatsapp_text = (
        f"Assalam-o-Alaikum, I am reporting an electricity bill discrepancy ({ext.disco_name.value or 'DISCO'}, {month}).\n"
        f"Case ID: {case.id} | Ref: {masked_no}\n"
        f"Verdict: {audit.verdict.value} | Engine Overcharge: {overcharge}\n"
        f"Top Finding: {audit.findings[0].rule} — {audit.findings[0].title_en if audit.findings else 'Review requested'}\n"
        f"(Prepared with Roshni — decision support, SHA-256 verified ledger)"
    )

    return {
        "channel": level_cfg,
        "disco_code": disco_key or "DISCO",
        "sms_target": sms_target,
        "sms_text": sms_text,
        "whatsapp_text": whatsapp_text,
        "notice_en": channels["notice_en"],
        "notice_ur": channels["notice_ur"],
        "letter_en": letter_en,
        "letter_ur": letter_ur,
    }


def generate_complaint_pdf(
    case: CaseRecord,
    bill: BillRecord,
    audit: AuditResult,
    ledger: list[LedgerEntry],
    escalation_level: int = 1,
) -> tuple[str, dict[str, Any]]:
    """Build a crisp, audit-ready PDF with exact engine tables and ledger hash proof."""
    texts = build_complaint_texts(case, bill, audit, escalation_level=escalation_level)
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
    )
    styles = getSampleStyleSheet()
    indigo = colors.HexColor("#3B3FBF")
    amber_bg = colors.HexColor("#FFF7DF")
    dark_ink = colors.HexColor("#11142B")
    muted = colors.HexColor("#4D557A")

    title_style = ParagraphStyle("RoshniTitle", parent=styles["Heading1"], textColor=indigo, fontSize=18, spaceAfter=4)
    sub_style = ParagraphStyle("RoshniSub", parent=styles["Normal"], textColor=muted, fontSize=9.5, spaceAfter=10)
    h2_style = ParagraphStyle("RoshniH2", parent=styles["Heading2"], textColor=dark_ink, fontSize=12.5, spaceBefore=10, spaceAfter=5)
    body_style = ParagraphStyle("RoshniBody", parent=styles["Normal"], textColor=dark_ink, fontSize=10, leading=14)
    note_style = ParagraphStyle("RoshniNote", parent=styles["Normal"], textColor=muted, fontSize=8.5, leading=12)

    story: list[Any] = []
    story.append(Paragraph("ROSHNI — Electricity Bill Audit & Complaint Pack", title_style))
    story.append(Paragraph(
        f"Case ID: <b>{case.id}</b> &nbsp;|&nbsp; Verdict: <b>{audit.verdict.value}</b> &nbsp;|&nbsp; "
        f"Possible Overcharge: <b>PKR {audit.overcharge_pkr:,.2f}</b> &nbsp;|&nbsp; "
        f"Rulepack: <b>{audit.rulepack_name} ({audit.rulepack_version})</b>",
        sub_style,
    ))

    # Formal letter
    story.append(Paragraph(f"1. Formal Complaint Letter (Escalation Level {escalation_level})", h2_style))
    for para in texts["letter_en"].split("\n\n"):
        story.append(Paragraph(para.replace("\n", "<br/>"), body_style))
        story.append(Spacer(1, 5))

    # Deterministic findings table
    story.append(Paragraph("2. Deterministic Audit Findings (Engine Output)", h2_style))
    f_rows = [["Rule", "Severity", "Finding", "Amount (PKR)"]]
    for f in audit.findings:
        f_rows.append([f.rule, f.severity.value, f.title_en, f"PKR {f.amount_pkr:,.2f}"])
    if len(f_rows) == 1:
        f_rows.append(["—", "Pass", "No critical or major findings", "PKR 0.00"])
    t = Table(f_rows, colWidths=[18 * mm, 24 * mm, 100 * mm, 32 * mm])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), indigo),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#D8DCEB")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, amber_bg]),
        ("PADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(t)
    story.append(Spacer(1, 8))

    # Working table
    story.append(Paragraph("3. Line-by-Line Arithmetic Working", h2_style))
    w_rows = [["Line Item", "Billed (PKR)", "Expected (PKR)", "Rule"]]
    for wl in audit.working_lines:
        w_rows.append([wl["item"], wl["billed_pkr"], wl["expected_pkr"], wl["rule"]])
    wt = Table(w_rows, colWidths=[72 * mm, 38 * mm, 38 * mm, 26 * mm])
    wt.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#E6E7FA")),
        ("TEXTCOLOR", (0, 0), (-1, 0), dark_ink),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#D8DCEB")),
        ("PADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(wt)
    story.append(Spacer(1, 8))

    # Tamper-evident ledger proof
    story.append(Paragraph("4. Tamper-Evident Evidence Ledger (SHA-256 Hash Chain)", h2_style))
    l_rows = [["Seq", "Event", "Timestamp (UTC)", "SHA-256 Prefix"]]
    for e in ledger:
        l_rows.append([str(e.seq), e.type, e.ts[:19], e.hash[:20] + "..."])
    lt = Table(l_rows, colWidths=[14 * mm, 52 * mm, 50 * mm, 58 * mm])
    lt.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#11142B")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#D8DCEB")),
        ("PADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(lt)
    story.append(Spacer(1, 10))

    story.append(Paragraph(
        "<b>Decision Support Disclaimer:</b> Roshni provides decision support, not legal advice. "
        f"Tariff calculations use {audit.rulepack_name} ({audit.rulepack_version}, labelled SAMPLE). "
        "Verify complaint channels before sending.",
        note_style,
    ))

    doc.build(story)
    pdf_bytes = buf.getvalue()
    store = get_store()
    rel = f"complaints/{case.id}_L{escalation_level}.pdf"
    stored = store.save_bytes(rel, pdf_bytes, content_type="application/pdf")
    return store.get_file_url(stored) or f"/api/files/{rel}", texts
