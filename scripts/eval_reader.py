"""Honest evaluation script for Roshni Reader & Audit Engine on all 7 sample bills + 5 meters."""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from app.agents.reader import extract_bill_from_image, extract_meter_from_image
from app.engine.audit import run_audit
from app.models import BillRecord


def main() -> None:
    seed_path = ROOT / "data" / "seed.json"
    seed = json.loads(seed_path.read_text(encoding="utf-8"))

    key_fields = ["previous_reading", "current_reading", "units_billed", "energy_charge", "gst", "total_payable"]
    total_fields = 0
    matched_fields = 0
    planted_total = 0
    planted_caught = 0
    modes_seen: set[str] = set()

    # Build clean Oct reference bill for continuity checks
    oct_spec = next(b for b in seed["sample_bills"] if b["id"] == "bill-demo-oct-clean")
    oct_bytes = (ROOT / "data" / "sample_bills" / oct_spec["filename"]).read_bytes()
    oct_ext, _ = extract_bill_from_image(oct_bytes, filename_hint=oct_spec["filename"])
    oct_bill = BillRecord(id=oct_spec["id"], household_id="eval", extraction=oct_ext, confirmed=True)

    print("=== ROSHNI READER & ENGINE EVALUATION ===")
    for sb in seed["sample_bills"]:
        img_path = ROOT / "data" / "sample_bills" / sb["filename"]
        ext, meta = extract_bill_from_image(img_path.read_bytes(), filename_hint=sb["filename"])
        modes_seen.add(meta["mode"])

        hits = 0
        for f in key_fields:
            total_fields += 1
            got = str(getattr(ext, f).value)
            exp = str(sb[f])
            if got == exp:
                matched_fields += 1
                hits += 1

        # Confirm extracted fields and run deterministic audit
        for f_name in ext.model_fields:
            if f_name != "notes":
                getattr(ext, f_name).confirmed = True
        bill = BillRecord(id=sb["id"], household_id="eval", extraction=ext, confirmed=True)
        prev = [oct_bill] if sb["id"] != oct_bill.id else []
        audit = run_audit(bill, previous_bills=prev)
        found_rules = {f.rule for f in audit.findings}

        planted = sb.get("planted_errors", [])
        for r in planted:
            planted_total += 1
            if r in found_rules:
                planted_caught += 1

        print(f"  {sb['filename']:36s} | fields {hits}/{len(key_fields)} | verdict={audit.verdict.value:12s} | rules={sorted(found_rules)} | mode={meta['mode']}")

    print("\n=== METER READER EVALUATION ===")
    meter_hits = 0
    meter_total = 0
    for ms in seed["meter_samples"]:
        mp = ROOT / "data" / "meter_photos" / ms["filename"]
        reading, meta = extract_meter_from_image(mp.read_bytes(), filename_hint=ms["filename"])
        meter_total += 1
        if ms.get("blurry"):
            ok = reading.confidence < 0.70
        else:
            ok = reading.register == ms["register"]
        if ok:
            meter_hits += 1
        print(f"  {ms['filename']:30s} | read={str(reading.register):8s} conf={reading.confidence:.2f} | ok={ok}")

    print("\n=== SUMMARY ===")
    print(f"Reader modes used: {sorted(modes_seen)}")
    print(f"Bill field accuracy: {matched_fields}/{total_fields} ({matched_fields / max(1, total_fields) * 100:.1f}%)")
    print(f"Planted errors caught by deterministic engine: {planted_caught}/{planted_total} ({planted_caught / max(1, planted_total) * 100:.1f}%)")
    print(f"Meter photos handled accurately (including blurry low-conf flag): {meter_hits}/{meter_total} ({meter_hits / max(1, meter_total) * 100:.1f}%)")


if __name__ == "__main__":
    main()
