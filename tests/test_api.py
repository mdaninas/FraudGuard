"""FastAPI endpoint tests with the LLM mocked."""

import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import _DailyInvestigateCap, _get_agent, app, limiter
from app.tools.report_tool import LLMReportPart

client = TestClient(app)


@pytest.fixture(autouse=True)
def _clear_agent_cache(monkeypatch):
    _get_agent.cache_clear()
    limiter.reset()
    monkeypatch.setattr("app.main._cost_cap", _DailyInvestigateCap(200))
    monkeypatch.setattr("app.main._check_chroma", lambda: "ok")
    monkeypatch.setattr("app.agents.fraud_agent.retrieve_policy_for_reasons", lambda _: [])
    yield
    _get_agent.cache_clear()


def test_missing_transaction_does_not_use_daily_allowance(monkeypatch):
    cap = _DailyInvestigateCap(1)
    monkeypatch.setattr("app.main._cost_cap", cap)
    assert client.post("/investigate/DOES_NOT_EXIST").status_code == 404
    assert cap.check_and_increment() == (True, 1, 1)


def test_investigation_language_is_validated_and_forwarded(monkeypatch):
    seen = []

    def fake_report(**kwargs):
        seen.append(kwargs["language"])
        return LLMReportPart(final_assessment="Ringkasan investigasi.")

    monkeypatch.setattr("app.agents.fraud_agent.generate_report", fake_report)
    response = client.post("/investigate/1000028?language=id")
    assert response.status_code == 200
    assert seen == ["id"]
    assert client.post("/investigate/1000028?language=invalid").status_code == 422


def test_saved_report_is_read_without_reinvestigating(monkeypatch):
    from app.database.db import get_connection

    monkeypatch.setattr(
        "app.agents.fraud_agent.generate_report",
        lambda **_: LLMReportPart(final_assessment="Original saved assessment."),
    )
    original = client.post("/investigate/1000028").json()
    latest = client.get("/investigations?limit=1").json()[0]
    with get_connection() as conn:
        before = conn.execute("SELECT COUNT(*) FROM investigation_logs").fetchone()[0]

    def fail():
        raise AssertionError("Reading history must not run the agent")

    monkeypatch.setattr("app.main._get_agent", fail)
    response = client.get(f"/investigations/{latest['id']}")
    assert response.status_code == 200
    saved = response.json()
    original.pop("saved")  # Only describes the moment of saving.
    assert {key: saved[key] for key in original} == original
    assert saved["created_at"].endswith("+00:00")
    with get_connection() as conn:
        assert conn.execute("SELECT COUNT(*) FROM investigation_logs").fetchone()[0] == before
    assert client.get("/investigations/99999999").status_code == 404
    assert client.get("/investigations/0").status_code == 422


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


@pytest.mark.parametrize("billed,used", [(False, 0), (True, 1)])
def test_outage_returns_the_score_and_refunds_unbilled_calls(monkeypatch, billed, used):
    from app import main
    from app.tools.report_tool import ReportUnavailable

    def _down(**_):
        raise ReportUnavailable("down", billed=billed)

    monkeypatch.setattr("app.agents.fraud_agent.generate_report", _down)
    monkeypatch.setattr("app.agents.fraud_agent.retrieve_policy_for_reasons", lambda reasons: [])
    monkeypatch.setattr(main._cost_cap, "_count", 0)
    main._get_agent.cache_clear()
    main.limiter.reset()

    response = client.post("/investigate/1000028")
    assert response.status_code == 200
    assert response.json()["flagged"] is True
    assert response.json()["narrative_available"] is False
    assert main._cost_cap._count == used
