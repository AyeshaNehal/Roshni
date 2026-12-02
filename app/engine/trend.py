"""12-month bill history trend and 'Why is it high?' driver computation."""
from __future__ import annotations

import statistics
from decimal import Decimal
from typing import Any

from app.engine.audit import _dec, _int, _parse_date
from app.models import BillRecord


def compute_trend(bills: list[BillRecord]) -> dict[str, Any]:
    series: list[dict[str, Any]] = []
    for b in bills[-12:]:
        ext = b.extraction
        units = _int(ext.units_billed.value) or 0
        total = _dec(ext.total_payable.value)
        d_prev = _parse_date(ext.previous_reading_date.value)
        d_curr = _parse_date(ext.current_reading_date.value)
        days = (d_curr - d_prev).days if (d_prev and d_curr) else 30
        series.append({
            "bill_id": b.id,
            "month": ext.billing_month.value or "Unknown",
            "units": units,
            "total_pkr": float(total),
            "days": days,
            "status": ext.reading_status.value or "actual",
            "is_current": False,
        })

    if not series:
        return {
            "series": [],
            "median_units": 0,
            "latest_units": 0,
            "drivers_en": ["Add at least two bills to see your trend."],
            "drivers_ur": ["رجحان دیکھنے کے لیے کم از کم دو بل شامل کریں۔"],
        }

    series[-1]["is_current"] = True
    latest = series[-1]
    prior = [s["units"] for s in series[:-1] if s["units"] > 0]
    median_u = int(statistics.median(prior)) if prior else latest["units"]
    all_units = [s["units"] for s in series if s["units"] > 0]
    avg_u = round(sum(all_units) / len(all_units), 1) if all_units else 0.0
    peak = max(series, key=lambda s: s["units"])
    months_over_200 = sum(1 for s in series if s["units"] > 200)
    last_6 = series[-6:]
    last_6_over_200 = sum(1 for s in last_6 if s["units"] > 200)
    protected_status = "PROTECTED" if (len(last_6) > 0 and last_6_over_200 == 0) else "UNPROTECTED"
    last_3 = series[-3:]
    trend_3mo_avg = round(sum(s["units"] for s in last_3) / max(1, len(last_3)), 1)

    drivers_en: list[str] = []
    drivers_ur: list[str] = []

    if median_u > 0:
        pct = round(((latest["units"] - median_u) / median_u) * 100)
        if pct >= 15:
            drivers_en.append(f"Billed units ({latest['units']}) are {pct}% higher than your 12-month median ({median_u}).")
            drivers_ur.append(f"اس ماہ کے یونٹس ({latest['units']}) آپ کے سالانہ اوسط ({median_u}) سے {pct}% زیادہ ہیں۔")
        elif pct <= -10:
            drivers_en.append(f"Billed units ({latest['units']}) are {abs(pct)}% lower than your 12-month median ({median_u}).")
            drivers_ur.append(f"اس ماہ کے یونٹس ({latest['units']}) آپ کے سالانہ اوسط ({median_u}) سے {abs(pct)}% کم ہیں۔")
        else:
            drivers_en.append(f"Billed units ({latest['units']}) are close to your 12-month median ({median_u}).")
            drivers_ur.append(f"اس ماہ کے یونٹس ({latest['units']}) آپ کے سالانہ اوسط ({median_u}) کے قریب ہیں۔")

    if latest["days"] > 33:
        drivers_en.append(f"Billing cycle was {latest['days']} days (longer than normal 30 days), which increases total units.")
        drivers_ur.append(f"بلنگ کا دورانیہ {latest['days']} دن تھا (عام 30 دن سے زیادہ) جس سے یونٹس بڑھ گئے۔")

    if latest["units"] > 300:
        drivers_en.append("Crossing the 300-unit slab pushes marginal units to PKR 38+/unit under the SAMPLE tariff.")
        drivers_ur.append("300 یونٹس سے اوپر جانے پر اضافی یونٹس مہنگے سلیب میں چلے گئے۔")
    elif latest["units"] > 200:
        drivers_en.append("Crossing the 200-unit threshold increases marginal energy rate under the SAMPLE tariff.")
        drivers_ur.append("200 یونٹس سے اوپر جانے پر فی یونٹ نرخ بڑھ گیا۔")

    if str(latest["status"]).lower() in ("estimated", "average"):
        drivers_en.append("This bill used an estimated/average reading — verify with a physical Meter Check.")
        drivers_ur.append("یہ بل تخمینی ریڈنگ پر مبنی ہے — میٹر کی تصویر سے تصدیق کریں۔")

    return {
        "series": series,
        "median_units": median_u,
        "latest_units": latest["units"],
        "avg_units": avg_u,
        "peak_month": {"month": peak["month"], "units": peak["units"]},
        "months_over_200": months_over_200,
        "last_6_over_200": last_6_over_200,
        "protected_status": protected_status,
        "trend_3mo_avg": trend_3mo_avg,
        "drivers_en": drivers_en,
        "drivers_ur": drivers_ur,
    }
