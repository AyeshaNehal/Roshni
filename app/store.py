"""Unified Firestore + Cloud Storage data layer with automatic local fallback.

When running on Cloud Run with GOOGLE_CLOUD_PROJECT and USE_LOCAL_STORE=false,
all reads/writes go to Google Cloud Firestore and Google Cloud Storage (with
short-lived signed URLs for private bill/meter/PDF objects).

When running locally without GCP credentials, it persists cleanly to
`.local_store/` JSON files and serves files via `/api/files/{path}` so the
entire golden path works identically offline and in tests.
"""
from __future__ import annotations

import json
import shutil
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any, Optional

from app.config import get_settings
from app.models import (
    AuditResult,
    BillRecord,
    CaseRecord,
    Household,
    LedgerEntry,
    MeterReading,
    TraceRecord,
)
from app.services.ledger import create_ledger_entry, genesis_prev_hash, verify_chain


class DataStore:
    def __init__(self) -> None:
        self.settings = get_settings()
        self._firestore = None
        self._gcs = None
        self._bucket = None
        self._cloud_active = False

        if self.settings.is_cloud_enabled:
            try:
                from google.cloud import firestore, storage  # type: ignore

                self._firestore = firestore.Client(project=self.settings.google_cloud_project)
                if self.settings.gcs_bucket:
                    self._gcs = storage.Client(project=self.settings.google_cloud_project)
                    self._bucket = self._gcs.bucket(self.settings.gcs_bucket)
                self._cloud_active = True
            except Exception as exc:
                print(f"[store] Cloud init fell back to local store: {exc}")
                self._cloud_active = False

        self._local_root = self.settings.local_store_dir
        self._files_root = self._local_root / "files"
        self._files_root.mkdir(parents=True, exist_ok=True)
        self._metrics_path = self._local_root / "cloud_metrics.json"
        if not self._metrics_path.exists():
            self._save_json(self._metrics_path, {
                "gemini_vision_calls": 0,
                "gemini_advocate_calls": 0,
                "tts_calls": 0,
                "firestore_ops": 0,
                "gcs_ops": 0,
                "scheduler_runs": 0,
                "total_audits": 0,
                "total_estimated_cost_usd": 0.0,
            })

    @property
    def is_cloud(self) -> bool:
        return self._cloud_active

    # ── Metrics for Cloud Proof page ──────────────────────────────────────────
    def record_metric(self, key: str, inc: int = 1, cost_usd: float = 0.0) -> None:
        m = self.get_metrics()
        m[key] = m.get(key, 0) + inc
        if cost_usd > 0:
            m["total_estimated_cost_usd"] = round(m.get("total_estimated_cost_usd", 0.0) + cost_usd, 6)
        self._save_json(self._metrics_path, m)

    def get_metrics(self) -> dict[str, Any]:
        return self._load_json(self._metrics_path) or {}

    # ── Local JSON helpers ────────────────────────────────────────────────────
    def _col_dir(self, name: str) -> Path:
        p = self._local_root / name
        p.mkdir(parents=True, exist_ok=True)
        return p

    def _save_json(self, path: Path, data: Any) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(data, indent=2, default=str), encoding="utf-8")

    def _load_json(self, path: Path) -> Optional[dict[str, Any]]:
        if not path.exists():
            return None
        return json.loads(path.read_text(encoding="utf-8"))

    # ── File storage (GCS or local) ───────────────────────────────────────────
    def save_bytes(self, rel_path: str, content: bytes, content_type: str = "application/octet-stream") -> str:
        rel_clean = rel_path.lstrip("/")
        if self._cloud_active and self._bucket is not None:
            blob = self._bucket.blob(rel_clean)
            blob.upload_from_string(content, content_type=content_type)
            self.record_metric("gcs_ops", 1, 0.000005)
            return f"gs://{self.settings.gcs_bucket}/{rel_clean}"

        dest = self._files_root / rel_clean
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(content)
        self.record_metric("gcs_ops", 1, 0.0)
        return rel_clean

    def read_bytes(self, storage_path: str) -> Optional[bytes]:
        if storage_path.startswith("gs://") and self._bucket is not None:
            rel = storage_path.split("/", 3)[-1]
            blob = self._bucket.blob(rel)
            if blob.exists():
                return blob.download_as_bytes()
            return None

        # Check local store files first, then data/ directory
        cand1 = self._files_root / storage_path.lstrip("/")
        if cand1.exists():
            return cand1.read_bytes()
        cand2 = Path(storage_path)
        if cand2.exists():
            return cand2.read_bytes()
        cand3 = self.settings.data_dir / storage_path.lstrip("/")
        if cand3.exists():
            return cand3.read_bytes()
        return None

    def get_file_url(self, storage_path: Optional[str]) -> Optional[str]:
        if not storage_path:
            return None
        if storage_path.startswith("http://") or storage_path.startswith("https://") or storage_path.startswith("/api/"):
            return storage_path
        if storage_path.startswith("gs://") and self._bucket is not None:
            rel = storage_path.split("/", 3)[-1]
            try:
                blob = self._bucket.blob(rel)
                return blob.generate_signed_url(version="v4", expiration=timedelta(minutes=30), method="GET")
            except Exception:
                return f"/api/files/{rel}"
        rel = storage_path.lstrip("/")
        return f"/api/files/{rel}"

    # ── Households ────────────────────────────────────────────────────────────
    def save_household(self, h: Household) -> Household:
        data = h.model_dump(mode="json")
        self.record_metric("firestore_ops", 1, 0.0000018)
        if self._cloud_active and self._firestore:
            self._firestore.collection("households").document(h.id).set(data)
        else:
            self._save_json(self._col_dir("households") / f"{h.id}.json", data)
        return h

    def get_household(self, hid: str) -> Optional[Household]:
        self.record_metric("firestore_ops", 1, 0.0000006)
        if self._cloud_active and self._firestore:
            doc = self._firestore.collection("households").document(hid).get()
            return Household.model_validate(doc.to_dict()) if doc.exists else None
        raw = self._load_json(self._col_dir("households") / f"{hid}.json")
        return Household.model_validate(raw) if raw else None

    def list_households(self) -> list[Household]:
        if self._cloud_active and self._firestore:
            docs = self._firestore.collection("households").stream()
            return [Household.model_validate(d.to_dict()) for d in docs]
        res: list[Household] = []
        for p in sorted(self._col_dir("households").glob("*.json")):
            raw = self._load_json(p)
            if raw:
                res.append(Household.model_validate(raw))
        return res

    # ── Bills ─────────────────────────────────────────────────────────────────
    def save_bill(self, bill: BillRecord) -> BillRecord:
        if bill.image_path and not bill.image_url:
            bill.image_url = self.get_file_url(bill.image_path)
        data = bill.model_dump(mode="json")
        self.record_metric("firestore_ops", 1, 0.0000018)
        if self._cloud_active and self._firestore:
            (
                self._firestore.collection("households")
                .document(bill.household_id)
                .collection("bills")
                .document(bill.id)
                .set(data)
            )
            self._firestore.collection("bills_index").document(bill.id).set(
                {"household_id": bill.household_id, "bill_id": bill.id}
            )
        else:
            self._save_json(self._col_dir("bills") / f"{bill.id}.json", data)
        return bill

    def get_bill(self, bid: str) -> Optional[BillRecord]:
        self.record_metric("firestore_ops", 1, 0.0000006)
        if self._cloud_active and self._firestore:
            idx = self._firestore.collection("bills_index").document(bid).get()
            if not idx.exists:
                return None
            hid = idx.to_dict()["household_id"]
            doc = (
                self._firestore.collection("households")
                .document(hid)
                .collection("bills")
                .document(bid)
                .get()
            )
            if not doc.exists:
                return None
            b = BillRecord.model_validate(doc.to_dict())
            b.image_url = self.get_file_url(b.image_path)
            return b
        raw = self._load_json(self._col_dir("bills") / f"{bid}.json")
        if not raw:
            return None
        b = BillRecord.model_validate(raw)
        b.image_url = self.get_file_url(b.image_path)
        return b

    def list_bills(self, household_id: str) -> list[BillRecord]:
        self.record_metric("firestore_ops", 1, 0.0000006)
        if self._cloud_active and self._firestore:
            docs = (
                self._firestore.collection("households")
                .document(household_id)
                .collection("bills")
                .stream()
            )
            items = [BillRecord.model_validate(d.to_dict()) for d in docs]
        else:
            items = []
            for p in self._col_dir("bills").glob("*.json"):
                raw = self._load_json(p)
                if raw and raw.get("household_id") == household_id:
                    items.append(BillRecord.model_validate(raw))
        for b in items:
            b.image_url = self.get_file_url(b.image_path)
        items.sort(key=lambda x: x.created_at)
        return items

    # ── Meter checks ──────────────────────────────────────────────────────────
    def save_meter_reading(self, m: MeterReading) -> MeterReading:
        data = m.model_dump(mode="json")
        self.record_metric("firestore_ops", 1, 0.0000018)
        if self._cloud_active and self._firestore:
            (
                self._firestore.collection("households")
                .document(m.household_id)
                .collection("meter_checks")
                .document(m.id or "m")
                .set(data)
            )
        else:
            self._save_json(self._col_dir("meter_checks") / f"{m.id}.json", data)
        return m

    def list_meter_readings(self, household_id: str, bill_id: Optional[str] = None) -> list[MeterReading]:
        if self._cloud_active and self._firestore:
            docs = (
                self._firestore.collection("households")
                .document(household_id)
                .collection("meter_checks")
                .stream()
            )
            items = [MeterReading.model_validate(d.to_dict()) for d in docs]
        else:
            items = []
            for p in self._col_dir("meter_checks").glob("*.json"):
                raw = self._load_json(p)
                if raw and raw.get("household_id") == household_id:
                    items.append(MeterReading.model_validate(raw))
        if bill_id:
            items = [x for x in items if x.bill_id == bill_id]
        items.sort(key=lambda x: x.taken_at)
        return items

    # ── Audits ────────────────────────────────────────────────────────────────
    def save_audit(self, audit: AuditResult) -> AuditResult:
        data = audit.model_dump(mode="json")
        self.record_metric("firestore_ops", 1, 0.0000018)
        self.record_metric("total_audits", 1, 0.0)
        if self._cloud_active and self._firestore:
            self._firestore.collection("audits").document(audit.id).set(data)
        else:
            self._save_json(self._col_dir("audits") / f"{audit.id}.json", data)
        return audit

    def get_latest_audit_for_bill(self, bill_id: str) -> Optional[AuditResult]:
        if self._cloud_active and self._firestore:
            docs = (
                self._firestore.collection("audits")
                .where("bill_id", "==", bill_id)
                .stream()
            )
            items = [AuditResult.model_validate(d.to_dict()) for d in docs]
        else:
            items = []
            for p in self._col_dir("audits").glob("*.json"):
                raw = self._load_json(p)
                if raw and raw.get("bill_id") == bill_id:
                    items.append(AuditResult.model_validate(raw))
        if not items:
            return None
        items.sort(key=lambda x: x.created_at)
        return items[-1]

    # ── Cases & Hash-Chained Ledger ───────────────────────────────────────────
    def save_case(self, case: CaseRecord) -> CaseRecord:
        data = case.model_dump(mode="json")
        self.record_metric("firestore_ops", 1, 0.0000018)
        if self._cloud_active and self._firestore:
            self._firestore.collection("cases").document(case.id).set(data)
        else:
            self._save_json(self._col_dir("cases") / f"{case.id}.json", data)
        return case

    def get_case(self, cid: str) -> Optional[CaseRecord]:
        self.record_metric("firestore_ops", 1, 0.0000006)
        if self._cloud_active and self._firestore:
            doc = self._firestore.collection("cases").document(cid).get()
            return CaseRecord.model_validate(doc.to_dict()) if doc.exists else None
        raw = self._load_json(self._col_dir("cases") / f"{cid}.json")
        return CaseRecord.model_validate(raw) if raw else None

    def list_cases(self, household_id: Optional[str] = None) -> list[CaseRecord]:
        if self._cloud_active and self._firestore:
            docs = self._firestore.collection("cases").stream()
            items = [CaseRecord.model_validate(d.to_dict()) for d in docs]
        else:
            items = []
            for p in self._col_dir("cases").glob("*.json"):
                raw = self._load_json(p)
                if raw:
                    items.append(CaseRecord.model_validate(raw))
        if household_id:
            items = [c for c in items if c.household_id == household_id]
        items.sort(key=lambda x: x.created_at, reverse=True)
        return items

    def get_ledger(self, case_id: str) -> list[LedgerEntry]:
        if self._cloud_active and self._firestore:
            docs = (
                self._firestore.collection("cases")
                .document(case_id)
                .collection("ledger")
                .stream()
            )
            items = [LedgerEntry.model_validate(d.to_dict()) for d in docs]
        else:
            ldir = self._col_dir(f"ledger_{case_id}")
            items = []
            for p in ldir.glob("*.json"):
                raw = self._load_json(p)
                if raw:
                    items.append(LedgerEntry.model_validate(raw))
        items.sort(key=lambda e: e.seq)
        return items

    def append_ledger(self, case_id: str, entry_type: str, payload: dict[str, Any]) -> LedgerEntry:
        existing = self.get_ledger(case_id)
        if existing:
            seq = existing[-1].seq + 1
            prev_hash = existing[-1].hash
        else:
            seq = 1
            prev_hash = genesis_prev_hash(case_id)
        entry = create_ledger_entry(case_id, seq, entry_type, payload, prev_hash)
        data = entry.model_dump(mode="json")
        self.record_metric("firestore_ops", 1, 0.0000018)
        if self._cloud_active and self._firestore:
            (
                self._firestore.collection("cases")
                .document(case_id)
                .collection("ledger")
                .document(f"{seq:04d}")
                .set(data)
            )
        else:
            self._save_json(self._col_dir(f"ledger_{case_id}") / f"{seq:04d}.json", data)
        return entry

    def tamper_ledger_entry(self, case_id: str, seq: int, tampered_note: str = "AMOUNT_EDITED_UNAUTHORIZED") -> Optional[LedgerEntry]:
        """Demo-only tamper simulation: mutates payload of entry `seq` without updating hash."""
        entries = self.get_ledger(case_id)
        target = next((e for e in entries if e.seq == seq), None)
        if not target:
            return None
        target.payload["tampered_field"] = tampered_note
        data = target.model_dump(mode="json")
        if self._cloud_active and self._firestore:
            (
                self._firestore.collection("cases")
                .document(case_id)
                .collection("ledger")
                .document(f"{seq:04d}")
                .set(data)
            )
        else:
            self._save_json(self._col_dir(f"ledger_{case_id}") / f"{seq:04d}.json", data)
        return target

    # ── Traces ────────────────────────────────────────────────────────────────
    def save_trace(self, trace: TraceRecord) -> TraceRecord:
        data = trace.model_dump(mode="json")
        self.record_metric("firestore_ops", 1, 0.0000018)
        if self._cloud_active and self._firestore:
            self._firestore.collection("traces").document(trace.id).set(data)
        else:
            self._save_json(self._col_dir("traces") / f"{trace.id}.json", data)
        return trace

    def list_traces(self, household_id: Optional[str] = None) -> list[TraceRecord]:
        if self._cloud_active and self._firestore:
            docs = self._firestore.collection("traces").stream()
            items = [TraceRecord.model_validate(d.to_dict()) for d in docs]
        else:
            items = []
            for p in self._col_dir("traces").glob("*.json"):
                raw = self._load_json(p)
                if raw:
                    items.append(TraceRecord.model_validate(raw))
        if household_id:
            items = [t for t in items if t.household_id == household_id]
        items.sort(key=lambda x: x.created_at, reverse=True)
        return items

    # ── Reset (for demo rehearsals) ───────────────────────────────────────────
    def clear_local(self) -> None:
        if not self._cloud_active:
            for child in self._local_root.iterdir():
                if child.name == "cloud_metrics.json":
                    continue
                if child.is_dir():
                    shutil.rmtree(child, ignore_errors=True)
                else:
                    child.unlink(missing_ok=True)
            self._files_root.mkdir(parents=True, exist_ok=True)


_STORE: Optional[DataStore] = None


def get_store() -> DataStore:
    global _STORE
    if _STORE is None:
        _STORE = DataStore()
    return _STORE
