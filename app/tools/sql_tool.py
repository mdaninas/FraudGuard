"""SQL access layer for transaction lookups."""

import json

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
    parsed = json.loads(raw)
    return list(parsed) if isinstance(parsed, list) else []


def get_recent_investigations(limit: int = 20) -> list[dict]:
    query = "SELECT * FROM investigation_logs ORDER BY id DESC LIMIT ?"
    with get_connection() as conn:
        rows = conn.execute(query, (limit,)).fetchall()
    result: list[dict] = []
    for row in rows:
        item = dict(row)
        item["flagged"] = bool(item["flagged"])
        item["review_required"] = bool(item["review_required"])
        item["suspicious_factors"] = _parse_json_list(item.get("suspicious_factors"))
        item["policy_references"] = _parse_json_list(item.get("policy_references"))
        item["recommended_actions"] = _parse_json_list(item.get("recommended_actions"))
        result.append(item)
    return result
