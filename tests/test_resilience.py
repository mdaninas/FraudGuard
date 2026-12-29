"""Failures of the database, policy search and model must not become bare 500s."""

import sqlite3

import pytest
from fastapi.testclient import TestClient

from app import main
from app.config import settings
from app.database.db import get_connection, init_db
from app.tools import ml_classifier
from app.tools.report_tool import LLMReportPart

client = TestClient(main.app, raise_server_exceptions=False)


@pytest.fixture(autouse=True)
def stub_agent(monkeypatch):
    monkeypatch.setattr(
        "app.agents.fraud_agent.generate_report",
        lambda **_: LLMReportPart(final_assessment="Assessment"),
    )
    monkeypatch.setattr("app.agents.fraud_agent.retrieve_policy_for_reasons", lambda reasons: [])
    main._get_agent.cache_clear()
    main.limiter.reset()


def _fail(*_, **__):
    raise RuntimeError("down")


def test_policy_search_failure_still_returns_the_score(monkeypatch):
    monkeypatch.setattr("app.agents.fraud_agent.retrieve_policy_for_reasons", _fail)
    response = client.post("/investigate/1000028")
    assert response.status_code == 200
    assert response.json()["flagged"] is True


def test_unsaved_report_is_still_returned(monkeypatch):
    def _locked(report):
        raise sqlite3.OperationalError("database is locked")

    monkeypatch.setattr("app.agents.fraud_agent._insert_log", _locked)
    response = client.post("/investigate/1000028")
    assert response.status_code == 200
    assert response.json()["saved"] is False
    assert response.json()["final_assessment"] == "Assessment"


def test_one_damaged_history_row_does_not_hide_the_rest():
    client.post("/investigate/1000028")
    with get_connection() as conn:
        conn.execute("UPDATE investigation_logs SET suspicious_factors = '{bad'")
    response = client.get("/investigations")
    assert response.status_code == 200
    assert response.json()[0]["suspicious_factors"] == []


@pytest.mark.parametrize("with_tables", [False, True])
def test_missing_data_is_reported_as_not_ready(tmp_path, monkeypatch, with_tables):
    from app.evaluation import clear_caches

    monkeypatch.setattr(settings, "database_url", f"sqlite:///{tmp_path / 'empty.db'}")
    clear_caches()
    if with_tables:
        init_db()
    assert client.get("/health").status_code == 503
    response = client.post("/evaluate")
    assert response.status_code == 503
    assert "not ready" in response.json()["detail"]


def test_damaged_model_is_reported_as_not_ready(tmp_path, monkeypatch):
    from app.evaluation import clear_caches

    (tmp_path / "model.pkl").write_bytes(b"junk")
    monkeypatch.setattr(ml_classifier, "MODEL_PATH", tmp_path / "model.pkl")
    ml_classifier._load_artifact.cache_clear()
    clear_caches()
    assert client.post("/evaluate?engine=ml").status_code == 503


def test_ids_are_trimmed_and_huge_log_ids_are_not_found():
    assert client.get("/transactions/%201000028%20").status_code == 200
    assert client.get("/investigations/" + "9" * 30).status_code == 404


def test_security_headers_allow_the_hugging_face_frame():
    headers = client.get("/investigations").headers
    assert headers["x-content-type-options"] == "nosniff"
    assert "https://huggingface.co" in headers["content-security-policy"]
    assert "content-security-policy" not in client.get("/docs").headers


@pytest.mark.parametrize("sent,kept", [("abc-123", True), ("A" * 4000, False), ("a b", False)])
def test_request_id_is_only_echoed_when_valid(sent, kept):
    returned = client.get("/investigations", headers={"X-Request-ID": sent}).headers["x-request-id"]
    assert (returned == sent) is kept
    assert len(returned) <= 64


def test_evaluate_is_rate_limited():
    codes = [client.post("/evaluate").status_code for _ in range(121)]
    assert codes[119] == 200
    assert codes[120] == 429
