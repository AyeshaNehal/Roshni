"""Rulepack loader and validator."""
from __future__ import annotations

import json
from decimal import Decimal
from pathlib import Path
from typing import Any, Optional
from pydantic import BaseModel, Field

from app.config import get_settings


class SlabRule(BaseModel):
    min_units: int
    max_units: Optional[int] = None
    rate_pkr: Decimal
    label: str


class AdjustmentRule(BaseModel):
    id: str
    name: str
    rate_pkr: Decimal


class TaxRule(BaseModel):
    id: str
    name: str
    rate_percent: Decimal
    base: str  # "energy_charge" | "energy_plus_adjustments_plus_fixed"


class NormalBillingDays(BaseModel):
    min: int
    max: int


class FixedCharges(BaseModel):
    base_pkr: Decimal
    tv_fee_pkr: Decimal


class Rulepack(BaseModel):
    id: str
    disco_code: Optional[str] = None
    name: str
    is_sample: bool = True
    label: str = "SAMPLE"
    version: str
    effective_date: str
    verified_date: Optional[str] = None
    source_url: str
    disclaimer: str
    currency: str = "PKR"
    tolerance_pkr: Decimal = Decimal("1.00")
    normal_billing_days: NormalBillingDays
    spike_threshold_ratio: Decimal = Decimal("1.35")
    meter_implausible_daily_multiplier: Decimal = Decimal("2.5")
    categories: list[str] = Field(default_factory=list)
    slabs: list[SlabRule]
    slab_thresholds: list[int] = Field(default_factory=list)
    per_unit_adjustments: list[AdjustmentRule] = Field(default_factory=list)
    fixed_charges: FixedCharges
    taxes: list[TaxRule] = Field(default_factory=list)


_CACHE: dict[str, Rulepack] = {}


def load_rulepack(rulepack_id: str = "sample_disco_v1") -> Rulepack:
    if rulepack_id in _CACHE:
        return _CACHE[rulepack_id]
    settings = get_settings()
    rp_dir = settings.rulepacks_dir
    for path in rp_dir.glob("*.json"):
        if path.name == "channels.json":
            continue
        data = json.loads(path.read_text(encoding="utf-8"))
        if data.get("id") == rulepack_id or path.stem == rulepack_id:
            rp = Rulepack.model_validate(data)
            _CACHE[rp.id] = rp
            return rp
    # Fallback to sample_disco.json
    default_path = rp_dir / "sample_disco.json"
    data = json.loads(default_path.read_text(encoding="utf-8"))
    rp = Rulepack.model_validate(data)
    _CACHE[rp.id] = rp
    return rp


def list_rulepacks() -> list[dict[str, Any]]:
    settings = get_settings()
    items: list[dict[str, Any]] = []
    for path in sorted(settings.rulepacks_dir.glob("*.json")):
        if path.name in ("channels.json", "cities.json"):
            continue
        data = json.loads(path.read_text(encoding="utf-8"))
        rp = Rulepack.model_validate(data)
        _CACHE[rp.id] = rp
        items.append({
            "id": rp.id,
            "disco_code": rp.disco_code or "SAMPLE",
            "name": rp.name,
            "label": rp.label,
            "version": rp.version,
            "effective_date": rp.effective_date,
            "verified_date": rp.verified_date,
            "source_url": rp.source_url,
            "is_sample": rp.is_sample,
        })
    return items


def infer_rulepack_for_disco(disco_name: Optional[str]) -> str:
    s = (disco_name or "").upper()
    if "LESCO" in s or "LAHORE" in s:
        return "lesco_nepra_2026"
    if "IESCO" in s or "ISLAMABAD" in s:
        return "iesco_nepra_2026"
    if "K-ELECTRIC" in s or "KESC" in s or "KARACHI" in s or s.strip() == "KE":
        return "ke_nepra_2026"
    return "lesco_nepra_2026"


def load_cities() -> dict[str, Any]:
    settings = get_settings()
    path = settings.rulepacks_dir / "cities.json"
    return json.loads(path.read_text(encoding="utf-8"))


def lookup_city(city_name: Optional[str]) -> Optional[dict[str, Any]]:
    if not city_name:
        return None
    target = city_name.strip().lower()
    for item in load_cities().get("cities", []):
        if item["city"].lower() == target:
            return item
    return None


def load_channels() -> dict[str, Any]:
    settings = get_settings()
    path = settings.rulepacks_dir / "channels.json"
    return json.loads(path.read_text(encoding="utf-8"))


def compute_tariff_breakdown(units: int, rulepack: Rulepack) -> dict[str, Any]:
    """Deterministically compute energy charge, adjustments, fixed charges, taxes and total."""
    u = max(0, int(units))
    remaining = u
    energy_charge = Decimal("0.00")
    slab_lines: list[dict[str, Any]] = []

    for slab in rulepack.slabs:
        if remaining <= 0:
            break
        slab_width = (slab.max_units - slab.min_units + 1) if slab.max_units is not None else remaining
        in_slab = min(remaining, slab_width)
        cost = (Decimal(in_slab) * slab.rate_pkr).quantize(Decimal("0.01"))
        energy_charge += cost
        slab_lines.append({
            "label": slab.label,
            "units": in_slab,
            "rate_pkr": str(slab.rate_pkr),
            "amount_pkr": str(cost),
        })
        remaining -= in_slab

    adjustments: dict[str, Decimal] = {}
    adjustments_total = Decimal("0.00")
    for adj in rulepack.per_unit_adjustments:
        amt = (Decimal(u) * adj.rate_pkr).quantize(Decimal("0.01"))
        adjustments[adj.id] = amt
        adjustments_total += amt

    fixed_base = rulepack.fixed_charges.base_pkr.quantize(Decimal("0.01"))
    tv_fee = rulepack.fixed_charges.tv_fee_pkr.quantize(Decimal("0.01"))

    taxes: dict[str, Decimal] = {}
    taxes_total = Decimal("0.00")
    for tax in rulepack.taxes:
        if tax.base == "energy_charge":
            base_val = energy_charge
        elif tax.base == "energy_plus_adjustments_plus_fixed":
            base_val = energy_charge + adjustments_total + fixed_base
        else:
            base_val = energy_charge
        t_amt = (base_val * tax.rate_percent / Decimal("100")).quantize(Decimal("0.01"))
        taxes[tax.id] = t_amt
        taxes_total += t_amt

    grand_total = (energy_charge + adjustments_total + fixed_base + tv_fee + taxes_total).quantize(Decimal("0.01"))

    return {
        "units": u,
        "energy_charge": energy_charge,
        "slab_lines": slab_lines,
        "adjustments": adjustments,
        "adjustments_total": adjustments_total,
        "fixed_charge": fixed_base,
        "tv_fee": tv_fee,
        "taxes": taxes,
        "taxes_total": taxes_total,
        "total_payable": grand_total,
    }
