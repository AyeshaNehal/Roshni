"""Deterministic Slab Guard projection engine."""
from __future__ import annotations

from decimal import Decimal
from typing import Optional

from app.engine.rulepack import compute_tariff_breakdown, load_rulepack
from app.models import SlabGuardResult


def compute_slab_guard(
    household_id: str,
    period_start_reading: int,
    latest_reading: int,
    days_elapsed: int,
    days_in_cycle: int = 30,
    rulepack_id: str = "sample_disco_v1",
) -> SlabGuardResult:
    rp = load_rulepack(rulepack_id)
    elapsed = max(1, days_elapsed)
    remaining = max(0, days_in_cycle - elapsed)
    current_units = max(0, latest_reading - period_start_reading)
    avg_daily = round(current_units / elapsed, 2)
    projected_units = int(round(current_units + avg_daily * remaining))

    # Find the nearest relevant slab threshold
    next_threshold: Optional[int] = None
    for t in sorted(rp.slab_thresholds):
        if current_units <= t:
            next_threshold = t
            break

    units_to_threshold: Optional[int] = None
    daily_reduction: Optional[float] = None
    status = "safe"

    if next_threshold is not None:
        units_to_threshold = max(0, next_threshold - current_units)
        if projected_units > next_threshold:
            status = "over"
            if remaining > 0:
                allowed_daily = units_to_threshold / remaining
                daily_reduction = round(max(0.0, avg_daily - allowed_daily), 1)
        elif projected_units >= int(next_threshold * 0.85):
            status = "near"
        else:
            status = "safe"
    else:
        status = "over"

    proj_bk = compute_tariff_breakdown(projected_units, rp)
    thresh_bk = compute_tariff_breakdown(next_threshold, rp) if next_threshold else None

    assumptions_en = (
        f"Projection based on {current_units} units used in {elapsed} days "
        f"(avg {avg_daily} units/day) over a {days_in_cycle}-day cycle using {rp.name} ({rp.version})."
    )
    assumptions_ur = (
        f"یہ تخمینہ {elapsed} دنوں میں {current_units} یونٹس (اوسط {avg_daily} یونٹس روزانہ) اور "
        f"{days_in_cycle} دن کے دورانیے پر مبنی ہے ({rp.label} ٹیرف)۔"
    )

    return SlabGuardResult(
        household_id=household_id,
        current_units=current_units,
        days_elapsed=elapsed,
        days_in_cycle=days_in_cycle,
        remaining_days=remaining,
        avg_daily_units=avg_daily,
        projected_units=projected_units,
        next_threshold=next_threshold,
        units_to_threshold=units_to_threshold,
        daily_reduction_needed=daily_reduction,
        status=status,
        projected_bill_pkr=proj_bk["total_payable"],
        threshold_bill_pkr=thresh_bk["total_payable"] if thresh_bk else None,
        assumptions_en=assumptions_en,
        assumptions_ur=assumptions_ur,
        is_projection=True,
    )
