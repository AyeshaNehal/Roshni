"""Tamper-evident SHA-256 hash-chained case evidence ledger."""
from __future__ import annotations

import hashlib
import json
from datetime import datetime
from typing import Any

from app.models import LedgerEntry, VerifyResult


def _canonical_json(obj: dict[str, Any]) -> str:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), default=str)


def genesis_prev_hash(case_id: str) -> str:
    return hashlib.sha256(f"roshni:{case_id}".encode("utf-8")).hexdigest()


def compute_entry_hash(
    seq: int,
    entry_type: str,
    payload: dict[str, Any],
    ts: str,
    prev_hash: str,
) -> str:
    body = {
        "seq": seq,
        "type": entry_type,
        "payload": payload,
        "ts": ts,
        "prev_hash": prev_hash,
    }
    return hashlib.sha256(_canonical_json(body).encode("utf-8")).hexdigest()


def create_ledger_entry(
    case_id: str,
    seq: int,
    entry_type: str,
    payload: dict[str, Any],
    prev_hash: str,
    ts: str | None = None,
) -> LedgerEntry:
    timestamp = ts or (datetime.utcnow().isoformat() + "Z")
    h = compute_entry_hash(seq, entry_type, payload, timestamp, prev_hash)
    return LedgerEntry(
        seq=seq,
        case_id=case_id,
        type=entry_type,
        payload=payload,
        ts=timestamp,
        prev_hash=prev_hash,
        hash=h,
    )


def verify_chain(case_id: str, entries: list[LedgerEntry]) -> VerifyResult:
    ordered = sorted(entries, key=lambda e: e.seq)
    expected_prev = genesis_prev_hash(case_id)

    for entry in ordered:
        if entry.prev_hash != expected_prev:
            return VerifyResult(
                case_id=case_id,
                ok=False,
                total_entries=len(ordered),
                broken_at=entry.seq,
                expected_hash=expected_prev,
                actual_hash=entry.prev_hash,
                entries=ordered,
            )
        recomputed = compute_entry_hash(
            entry.seq, entry.type, entry.payload, entry.ts, entry.prev_hash
        )
        if recomputed != entry.hash:
            return VerifyResult(
                case_id=case_id,
                ok=False,
                total_entries=len(ordered),
                broken_at=entry.seq,
                expected_hash=recomputed,
                actual_hash=entry.hash,
                entries=ordered,
            )
        expected_prev = entry.hash

    return VerifyResult(
        case_id=case_id,
        ok=True,
        total_entries=len(ordered),
        broken_at=None,
        entries=ordered,
    )
