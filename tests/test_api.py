"""FastAPI endpoint tests with the LLM mocked."""

import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import _get_agent, app
from app.tools.report_tool import LLMReportPart

client = TestClient(app)


@pytest.fixture(autouse=True)
def _clear_agent_cache():
    _get_agent.cache_clear()
    yield
    _get_agent.cache_clear()


def test_health_returns_ok() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["db"] == "ok"
    assert body["chroma"] == "ok"


def test_get_transaction_returns_row() -> None:
    response = client.get("/transactions/1000001")
    assert response.status_code == 200
    body = response.json()
    assert body["transaction_id"] == "1000001"
    assert "anomaly_score" in body


def test_get_transaction_returns_404_for_missing() -> None:
    response = client.get("/transactions/DOES_NOT_EXIST")
    assert response.status_code == 404


def test_list_suspicious_returns_scored_rows() -> None:
    response = client.get("/transactions/suspicious/top?limit=5")
    assert response.status_code == 200
    rows = response.json()
    assert len(rows) == 5
    for row in rows:
        assert "risk" in row
        assert row["risk"]["risk_score"] >= 0


def test_investigate_returns_full_report(monkeypatch: pytest.MonkeyPatch) -> None:
    fake = LLMReportPart(
        policy_references=["[Mocked] policy snippet"],
        recommended_actions=["Mocked: escalate to fraud team"],
        final_assessment="Mocked assessment for unit test.",
    )
    monkeypatch.setattr("app.agents.fraud_agent.generate_report", lambda **_: fake)

    response = client.post("/investigate/1000028")
    assert response.status_code == 200
    body = response.json()

    assert body["transaction_id"] == "1000028"
    assert body["flagged_by"] == "rule_based_risk_scoring_engine"
    assert isinstance(body["suspicious_factors"], list)
    assert body["policy_references"] == ["[Mocked] policy snippet"]
    assert body["recommended_actions"] == ["Mocked: escalate to fraud team"]
    assert body["final_assessment"] == "Mocked assessment for unit test."


def test_investigate_returns_404_for_missing_transaction(monkeypatch: pytest.MonkeyPatch) -> None:
    def _fail(**_):
        raise AssertionError("LLM must not be called on missing transaction")

    monkeypatch.setattr("app.agents.fraud_agent.generate_report", _fail)
    response = client.post("/investigate/DOES_NOT_EXIST")
    assert response.status_code == 404


def test_investigate_requires_api_key_when_configured(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "api_key", "test-secret")

    fake = LLMReportPart(
        policy_references=["[Mocked] policy snippet"],
        recommended_actions=["Mocked action"],
        final_assessment="Mocked assessment.",
    )
    monkeypatch.setattr("app.agents.fraud_agent.generate_report", lambda **_: fake)

    unauth = client.post("/investigate/1000028")
    assert unauth.status_code == 401

    authed = client.post("/investigate/1000028", headers={"X-API-Key": "test-secret"})
    assert authed.status_code == 200


def test_transaction_endpoint_does_not_leak_fraud_flag() -> None:
    response = client.get("/transactions/1000028")
    assert response.status_code == 200
    assert "fraud_flag" not in response.json()
