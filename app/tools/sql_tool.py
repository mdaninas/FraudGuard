"""SQL access layer for transaction lookups."""

import json
from datetime import datetime, timezone

from app.database.db import get_connection


def get_transaction_by_id(transaction_id: str) -> dict | None:
    query = "SELECT * FROM transactions WHERE transaction_id = ?"
    with get_connection() as conn:
        row = conn.execute(query, (transaction_id,)).fetchone()
    return None if row is None else dict(row)


def get_top_transactions(limit: int = 10) -> list[dict]:
    query = """
        SELECT *
        FROM transactions
        ORDER BY anomaly_score DESC, device_risk_score DESC, transaction_velocity_score DESC
        LIMIT ?
    """
    with get_connection() as conn:
        rows = conn.execute(query, (limit,)).fetchall()
    return [dict(row) for row in rows]


def _parse_json_list(raw: str | None) -> list[str]:
    if not raw:
        return []
    try:
        parsed = json.loads(raw)
    except ValueError:
        return []  # One damaged field must not hide the whole history.
    return list(parsed) if isinstance(parsed, list) else []


def get_recent_investigations(limit: int = 20) -> list[dict]:
    query = "SELECT * FROM investigation_logs ORDER BY id DESC LIMIT ?"
    with get_connection() as conn:
        rows = conn.execute(query, (limit,)).fetchall()
    return [_parse_investigation(dict(row)) for row in rows]


def get_investigation_by_id(investigation_id: int) -> dict | None:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM investigation_logs WHERE id = ?", (investigation_id,)
        ).fetchone()
    return None if row is None else _parse_investigation(dict(row))


def _parse_investigation(item: dict) -> dict:
    item["flagged"] = bool(item["flagged"])
    item["review_required"] = bool(item["review_required"])
    item["narrative_available"] = bool(item["narrative_available"])
    for field in ("suspicious_factors", "policy_references", "recommended_actions"):
        item[field] = _parse_json_list(item.get(field))
    # SQLite CURRENT_TIMESTAMP is UTC but omits the timezone.
    created_at = datetime.fromisoformat(item["created_at"])
    if created_at.tzinfo is None:
        created_at = created_at.replace(tzinfo=timezone.utc)
    item["created_at"] = created_at.isoformat()
    return item
