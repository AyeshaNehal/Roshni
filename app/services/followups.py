"""Follow-up scheduler and escalation ladder service (A6)."""
from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any

from app.engine.rulepack import load_channels
from app.models import CaseRecord
from app.store import get_store


def schedule_case_followup(case_id: str, days: int = 15, note: str = "") -> dict[str, Any]:
    store = get_store()
    case = store.get_case(case_id)
    if not case:
        return {"error": f"Case {case_id} not found"}
    due_dt = (datetime.utcnow() + timedelta(days=days)).date().isoformat()
    case.followup_due = due_dt
    if case.status == "approved":
        case.status = "waiting"
    store.save_case(case)
    entry = store.append_ledger(case_id, "FOLLOWUP_SCHEDULED", {"due": due_dt, "days": days, "note": note})
    return {"case_id": case_id, "followup_due": due_dt, "ledger_hash": entry.hash}


def run_due_followups() -> dict[str, Any]:
    """Called by Cloud Scheduler (/jobs/followups) daily at 9 AM PKT."""
    store = get_store()
    store.record_metric("scheduler_runs", 1, 0.000001)
    today = datetime.utcnow().date().isoformat()
    cases = store.list_cases()
    escalated: list[str] = []
    checked = 0

    for c in cases:
        if c.status in ("waiting", "approved") and c.followup_due:
            checked += 1
            if c.followup_due <= today and c.escalation_level < 2:
                c.escalation_level = 2
                c.status = "escalated"
                store.save_case(c)
                store.append_ledger(
                    c.id,
                    "ESCALATED",
                    {"from_level": 1, "to_level": 2, "reason": "No resolution by follow-up deadline"},
                )
                escalated.append(c.id)

    channels = load_channels()
    return {
        "checked_cases": checked,
        "escalated_cases": escalated,
        "channels_review_date": channels.get("review_date"),
        "ran_at": datetime.utcnow().isoformat() + "Z",
    }
