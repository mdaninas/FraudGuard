"""Tests for the evaluation module."""

from fastapi.testclient import TestClient

from app.evaluation import evaluate_flagging
from app.main import app

client = TestClient(app)


def test_evaluate_flagging_returns_full_metrics() -> None:
    metrics = evaluate_flagging(threshold=70)
    assert metrics["rows_evaluated"] == 10_000
    assert metrics["threshold"] == 70
    for key in ("accuracy", "precision", "recall", "f1"):
        assert 0.0 <= metrics[key] <= 1.0
    cm = metrics["confusion_matrix"]
    total = sum(cm.values())
    assert total == metrics["rows_evaluated"]


def test_evaluate_endpoint_returns_metrics() -> None:
    response = client.post("/evaluate?threshold=70")
    assert response.status_code == 200
    body = response.json()
    assert body["rows_evaluated"] == 10_000
    assert "precision" in body
    assert "confusion_matrix" in body


def test_evaluate_endpoint_respects_threshold_param() -> None:
    high_cutoff = client.post("/evaluate?threshold=90").json()
    low_cutoff = client.post("/evaluate?threshold=40").json()
    assert low_cutoff["recall"] >= high_cutoff["recall"]
