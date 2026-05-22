"""SQL access layer for transaction lookups."""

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
