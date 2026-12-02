"""Unit tests for Slab Guard projection engine."""
from __future__ import annotations

from app.engine.slabguard import compute_slab_guard


def test_slab_guard_over_threshold():
    res = compute_slab_guard(
        household_id="demo-house-1",
        period_start_reading=41180,
        latest_reading=41341,  # 161 units used
        days_elapsed=22,
        days_in_cycle=30,
    )
    assert res.is_projection is True
    assert res.current_units == 161
    assert res.next_threshold == 200
    assert res.units_to_threshold == 39
    assert res.projected_units > 200
    assert res.status == "over"
    assert res.daily_reduction_needed is not None and res.daily_reduction_needed > 0
