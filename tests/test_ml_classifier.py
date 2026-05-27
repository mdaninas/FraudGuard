"""Tests for app/tools/ml_classifier.py.

Strategy: train a tiny RandomForest on 6 hand-built rows (3 clean / 3 fraud)
and persist it to a tmp path. Monkeypatch MODEL_PATH so the module loads the
fixture artifact instead of the real one. Cache is cleared around each test
so fixtures don't bleed.
"""

from pathlib import Path
from typing import Any

import joblib
import pytest
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import LabelEncoder

from app.tools import ml_classifier
from app.tools.ml_classifier import MLModelNotTrained

_FEATURES_NUMERIC = [
    "anomaly_score",
    "device_risk_score",
    "transaction_velocity_score",
    "login_attempts",
    "failed_transactions_last_30d",
    "geo_distance_km",
    "account_age_days",
    "transaction_time_hour",
    "transaction_amount",
    "avg_monthly_balance",
    "daily_transaction_count",
    "session_duration_minutes",
    "transfer_frequency",
    "suspicious_ip_flag",
    "international_transaction_flag",
    "card_present_flag",
]
_FEATURES_CATEGORICAL = ["payment_channel", "authentication_type"]


def _row(fraud: bool = False, **overrides: Any) -> dict:
    """Build a transaction dict with strong fraud/clean separation per column."""
    base = {
        "anomaly_score": 0.92 if fraud else 0.08,
        "device_risk_score": 88 if fraud else 12,
        "transaction_velocity_score": 90 if fraud else 10,
        "login_attempts": 11 if fraud else 1,
        "failed_transactions_last_30d": 22 if fraud else 0,
        "geo_distance_km": 12000 if fraud else 50,
        "account_age_days": 25 if fraud else 2000,
        "transaction_time_hour": 2 if fraud else 14,
        "transaction_amount": 55000 if fraud else 120,
        "avg_monthly_balance": 5000 if fraud else 100000,
        "daily_transaction_count": 28 if fraud else 1,
        "session_duration_minutes": 4 if fraud else 16,
        "transfer_frequency": 55 if fraud else 2,
        "suspicious_ip_flag": 1 if fraud else 0,
        "international_transaction_flag": 1 if fraud else 0,
        "card_present_flag": 0 if fraud else 1,
        "payment_channel": "POS" if fraud else "Web",
        "authentication_type": "OTP" if fraud else "Biometric",
        "fraud_flag": 1 if fraud else 0,
    }
    base.update(overrides)
    return base


@pytest.fixture(autouse=True)
def _clear_artifact_cache():
    """Cache clear before AND after every test so monkeypatches stick."""
    ml_classifier._load_artifact.cache_clear()
    yield
    ml_classifier._load_artifact.cache_clear()


@pytest.fixture
def trained_model(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> dict:
    """Train a tiny RF on synthetic data and persist to tmp_path."""
    model_path = tmp_path / "fraud_model.pkl"
    monkeypatch.setattr(ml_classifier, "MODEL_PATH", model_path)

    rows = [_row(fraud=False) for _ in range(3)] + [_row(fraud=True) for _ in range(3)]

    encoders: dict[str, LabelEncoder] = {}
    for col in _FEATURES_CATEGORICAL:
        le = LabelEncoder()
        encoders[col] = le.fit([r[col] for r in rows])

    X = []
    for r in rows:
        vec = [float(r[c]) for c in _FEATURES_NUMERIC]
        vec += [int(encoders[c].transform([r[c]])[0]) for c in _FEATURES_CATEGORICAL]
        X.append(vec)
    y = [r["fraud_flag"] for r in rows]

    clf = RandomForestClassifier(n_estimators=20, max_depth=4, random_state=42)
    clf.fit(X, y)

    artifact = {
        "model": clf,
        "encoders": encoders,
        "features_numeric": _FEATURES_NUMERIC,
        "features_categorical": _FEATURES_CATEGORICAL,
        "feature_order": _FEATURES_NUMERIC + [c + "_enc" for c in _FEATURES_CATEGORICAL],
    }
    joblib.dump(artifact, model_path)
    return artifact


def test_is_trained_returns_false_without_model_file(tmp_path, monkeypatch):
    monkeypatch.setattr(ml_classifier, "MODEL_PATH", tmp_path / "missing.pkl")
    assert ml_classifier.is_trained() is False


def test_is_trained_returns_true_when_model_exists(trained_model):
    assert ml_classifier.is_trained() is True


def test_predict_raises_when_no_model_file(tmp_path, monkeypatch):
    monkeypatch.setattr(ml_classifier, "MODEL_PATH", tmp_path / "missing.pkl")
    with pytest.raises(MLModelNotTrained):
        ml_classifier.predict(_row(fraud=False))


def test_predict_returns_expected_shape(trained_model):
    result = ml_classifier.predict(_row(fraud=True))
    assert set(result.keys()) == {"risk_score", "probability", "flagged", "engine"}
    assert 0 <= result["risk_score"] <= 100
    assert 0 <= result["probability"] <= 1
    assert isinstance(result["flagged"], bool)
    assert result["engine"] == "ml_classifier"


def test_predict_separates_fraud_from_clean(trained_model):
    fraud_result = ml_classifier.predict(_row(fraud=True))
    clean_result = ml_classifier.predict(_row(fraud=False))
    assert fraud_result["probability"] > clean_result["probability"]
    assert fraud_result["risk_score"] > clean_result["risk_score"]


def test_predict_scores_batch_matches_individual(trained_model):
    rows = [_row(fraud=True), _row(fraud=False), _row(fraud=True)]
    batch = ml_classifier.predict_scores(rows)
    individual = [ml_classifier.predict(r)["risk_score"] for r in rows]
    assert batch == individual


def test_predict_handles_unseen_categorical_value(trained_model):
    row = _row(fraud=False)
    row["payment_channel"] = "BrandNewChannelNeverSeen"
    row["authentication_type"] = "FuturisticAuth"
    # Should fall back to default category index without raising.
    result = ml_classifier.predict(row)
    assert "risk_score" in result


def test_predict_handles_missing_numeric_field(trained_model):
    row = _row(fraud=False)
    del row["anomaly_score"]
    # Missing numeric defaults to 0.0 — no KeyError.
    result = ml_classifier.predict(row)
    assert 0 <= result["risk_score"] <= 100


def test_predict_handles_none_numeric_field(trained_model):
    row = _row(fraud=False)
    row["anomaly_score"] = None
    result = ml_classifier.predict(row)
    assert 0 <= result["risk_score"] <= 100


def test_load_artifact_is_cached(trained_model):
    # Two calls should return the same object reference (lru_cache hit).
    first = ml_classifier._load_artifact()
    second = ml_classifier._load_artifact()
    assert first is second
