"""Unit tests for the SHA-256 hash-chained case evidence ledger."""
from __future__ import annotations

from app.services.ledger import create_ledger_entry, genesis_prev_hash, verify_chain


def test_ledger_chain_valid_and_tamper_detection():
    cid = "case-demo-1"
    e1 = create_ledger_entry(cid, 1, "BILL_ADDED", {"bill_id": "b1"}, genesis_prev_hash(cid))
    e2 = create_ledger_entry(cid, 2, "EXTRACTION_CONFIRMED", {"units": 348}, e1.hash)
    e3 = create_ledger_entry(cid, 3, "FINDING_RAISED", {"rule": "C3", "gap": 56}, e2.hash)
    e4 = create_ledger_entry(cid, 4, "METER_ADDED", {"register": 41512}, e3.hash)

    ok_res = verify_chain(cid, [e1, e2, e3, e4])
    assert ok_res.ok is True
    assert ok_res.broken_at is None
    assert ok_res.total_entries == 4

    # Tamper entry 3 payload
    e3_tampered = e3.model_copy(deep=True)
    e3_tampered.payload["gap"] = 0
    bad_res = verify_chain(cid, [e1, e2, e3_tampered, e4])
    assert bad_res.ok is False
    assert bad_res.broken_at == 3
