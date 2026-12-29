"""LangGraph fraud-investigation agent tests.

The LLM is always mocked — no Claude calls during pytest.
"""

import json
from pathlib import Path

import pytest

from app.config import settings
from app.database.db import get_connection, init_db, upgrade_db
from app.tools.report_tool import LLMReportPart, ReportUnavailable
from app.tools.sql_tool import get_recent_investigations

# Schema column order from app/database/schema.sql.
_TX_COLUMNS = (
    "transaction_id",
    "transaction_amount",
    "login_attempts",
    "device_risk_score",
    "transfer_frequency",
    "anomaly_score",
    "account_age_days",
    "transaction_time_hour",
    "failed_transactions_last_30d",
    "avg_monthly_balance",
    "daily_transaction_count",
    "geo_distance_km",
    "session_duration_minutes",
    "transaction_velocity_score",
    "payment_channel",
    "authentication_type",
    "card_present_flag",
    "international_transaction_flag",
    "suspicious_ip_flag",
    "fraud_flag",
)

# A transaction that triggers zero rules in the deterministic scoring engine.
_LOW_RISK_TX = (
    "TXN_LOW", 100.0, 1, 10.0, 1, 0.01, 2000, 14, 0, 100000.0,
    1, 50.0, 10.0, 10.0, "Web", "Biometric", 1, 0, 0, 0,
)
# A transaction that lands well above the "High" cutoff (anomaly 0.90 alone = +80).
_HIGH_RISK_TX = (
    "TXN_HIGH", 5000.0, 11, 80.0, 5, 0.90, 30, 2, 20, 10000.0,
    10, 12000.0, 5.0, 85.0, "POS", "OTP", 0, 1, 1, 1,
)


@pytest.fixture
def isolated_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_path = tmp_path / "test.db"
    monkeypatch.setattr(settings, "database_url", f"sqlite:///{db_path}")
    init_db()
    yield db_path


def _insert(rows: list[tuple]) -> None:
    placeholders = ", ".join(["?"] * len(_TX_COLUMNS))
    with get_connection() as conn:
        conn.executemany(f"INSERT INTO transactions VALUES ({placeholders})", rows)


def _build_agent_with_stubbed_rag(monkeypatch: pytest.MonkeyPatch):
    """Build the agent fresh; stub policy retrieval so ChromaDB is never touched."""
    monkeypatch.setattr(
        "app.agents.fraud_agent.retrieve_policy_for_reasons",
        lambda reasons: [],
    )
    from app.agents.fraud_agent import build_fraud_agent

    return build_fraud_agent()


def test_agent_short_circuits_on_missing_transaction(
    isolated_db, monkeypatch: pytest.MonkeyPatch
) -> None:
    def _fail(**_):
        raise AssertionError("LLM must not be called on missing transaction")

    monkeypatch.setattr("app.agents.fraud_agent.generate_report", _fail)
    agent = _build_agent_with_stubbed_rag(monkeypatch)

    result = agent.invoke({"transaction_id": "DOES_NOT_EXIST"})

    assert result.get("error") == "Transaction not found"
    assert result.get("report") is None


def test_save_log_persists_row(
    isolated_db, monkeypatch: pytest.MonkeyPatch
) -> None:
    _insert([_HIGH_RISK_TX])

    fake = LLMReportPart(
        policy_references=["[AML Policy] mocked snippet"],
        recommended_actions=["Mocked: freeze account"],
        final_assessment="Mocked high-risk assessment.",
    )
    monkeypatch.setattr(
        "app.agents.fraud_agent.generate_report",
        lambda **_: fake,
    )
    agent = _build_agent_with_stubbed_rag(monkeypatch)

    result = agent.invoke({"transaction_id": "TXN_HIGH"})

    report = result["report"]
    assert report["transaction_id"] == "TXN_HIGH"
    assert report["risk_level"] == "High"
    assert report["flagged"] is True

    with get_connection() as conn:
        row = conn.execute(
            "SELECT transaction_id, risk_score, risk_level, flagged, "
            "review_required, suspicious_factors, policy_references, "
            "recommended_actions, final_assessment "
            "FROM investigation_logs ORDER BY id DESC LIMIT 1"
        ).fetchone()

    assert row is not None
    assert row["transaction_id"] == "TXN_HIGH"
    assert row["risk_score"] == report["risk_score"]
    assert row["risk_level"] == report["risk_level"]
    assert row["flagged"] == 1
    assert json.loads(row["policy_references"]) == ["[AML Policy] mocked snippet"]
    assert json.loads(row["recommended_actions"]) == ["Mocked: freeze account"]
    assert row["final_assessment"] == "Mocked high-risk assessment."


def test_empty_reasons_skips_llm_call(
    isolated_db, monkeypatch: pytest.MonkeyPatch
) -> None:
    _insert([_LOW_RISK_TX])

    def _fail(**_):
        raise AssertionError("generate_report must not be called when reasons is empty")

    monkeypatch.setattr("app.agents.fraud_agent.generate_report", _fail)
    agent = _build_agent_with_stubbed_rag(monkeypatch)

    result = agent.invoke({"transaction_id": "TXN_LOW"})

    report = result["report"]
    assert report["suspicious_factors"] == []
    assert report["policy_references"] == []
    assert report["recommended_actions"] == []
    assert "routine clearance" in report["final_assessment"].lower()


def test_clearance_uses_indonesian(isolated_db, monkeypatch):
    _insert([_LOW_RISK_TX])
    agent = _build_agent_with_stubbed_rag(monkeypatch)
    result = agent.invoke({"transaction_id": "TXN_LOW", "language": "id"})
    assert result["report"]["final_assessment"].startswith("Tidak ada sinyal risiko")


def test_llm_outage_still_delivers_and_saves_the_decision(isolated_db, monkeypatch):
    _insert([_HIGH_RISK_TX])

    def _down(**_):
        raise ReportUnavailable("APIConnectionError", billed=False)

    monkeypatch.setattr("app.agents.fraud_agent.generate_report", _down)
    agent = _build_agent_with_stubbed_rag(monkeypatch)
    result = agent.invoke({"transaction_id": "TXN_HIGH", "language": "id"})

    assert result["llm_unreachable"] is True
    assert result["report"]["flagged"] is True
    assert result["report"]["narrative_available"] is False
    assert result["report"]["final_assessment"].startswith("Skor 100 dari 100, risiko tinggi.")
    assert get_recent_investigations()[0]["narrative_available"] is False


def test_older_database_gets_the_new_column(isolated_db):
    with get_connection() as conn:
        conn.execute("ALTER TABLE investigation_logs DROP COLUMN narrative_available")
    upgrade_db()
    upgrade_db()
    with get_connection() as conn:
        columns = [row["name"] for row in conn.execute("PRAGMA table_info(investigation_logs)")]
    assert columns.count("narrative_available") == 1
