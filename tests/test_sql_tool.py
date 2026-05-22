"""Unit tests for the SQL access layer."""

from pathlib import Path

import pytest

from app.config import settings
from app.database.db import get_connection, init_db


@pytest.fixture
def isolated_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_path = tmp_path / "test.db"
    monkeypatch.setattr(settings, "database_url", f"sqlite:///{db_path}")
    init_db()

    seed = [
        ("TXN_A", 100.0, 1, 10.0, 1, 0.10, 2000, 14, 0, 100000.0, 1, 50.0, 10.0,
         10.0, "Web", "Biometric", 1, 0, 0, 0),
        ("TXN_B", 5000.0, 5, 80.0, 5, 0.90, 30, 2, 20, 10000.0, 10, 12000.0, 5.0,
         85.0, "POS", "OTP", 0, 1, 1, 1),
    ]
    with get_connection() as conn:
        conn.executemany(
            "INSERT INTO transactions VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            seed,
        )
    yield


def test_get_transaction_by_id_returns_row(isolated_db) -> None:
    from app.tools.sql_tool import get_transaction_by_id

    row = get_transaction_by_id("TXN_A")
    assert row is not None
    assert row["transaction_id"] == "TXN_A"
    assert row["transaction_amount"] == 100.0
    assert row["fraud_flag"] == 0


def test_get_transaction_by_id_returns_none_for_missing(isolated_db) -> None:
    from app.tools.sql_tool import get_transaction_by_id

    assert get_transaction_by_id("DOES_NOT_EXIST") is None


def test_get_top_transactions_orders_by_risk_signals(isolated_db) -> None:
    from app.tools.sql_tool import get_top_transactions

    top = get_top_transactions(limit=2)
    assert len(top) == 2
    assert top[0]["transaction_id"] == "TXN_B"
    assert top[1]["transaction_id"] == "TXN_A"


def test_get_top_transactions_respects_limit(isolated_db) -> None:
    from app.tools.sql_tool import get_top_transactions

    assert len(get_top_transactions(limit=1)) == 1
