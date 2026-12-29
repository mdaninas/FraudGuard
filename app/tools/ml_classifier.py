"""Inference wrapper around the trained RandomForest model.

The model artifact is loaded lazily on first call and cached for the process
lifetime. If the artifact doesn't exist, predict() raises so the caller can
return a clear error to the user (model needs to be trained first).
"""

from __future__ import annotations

import functools
from typing import Any

import joblib

from app.config import PROJECT_ROOT

MODEL_PATH = PROJECT_ROOT / "data" / "fraud_model.pkl"


class MLModelNotTrained(RuntimeError):
    """Raised when there is no usable model artifact."""


@functools.lru_cache(maxsize=1)
def _load_artifact() -> dict[str, Any]:
    if not MODEL_PATH.exists():
        raise MLModelNotTrained(
            f"No trained model at {MODEL_PATH}. "
            "Run: uv run python -m scripts.train_classifier"
        )
    try:
        return joblib.load(MODEL_PATH)
    except Exception as exc:
        raise MLModelNotTrained(
            f"The model at {MODEL_PATH} can't be read. "
            "Run: uv run python -m scripts.train_classifier"
        ) from exc


def is_trained() -> bool:
    """Quick check without raising — useful for health endpoints."""
    return MODEL_PATH.exists()


def _vectorize(tx: dict, artifact: dict) -> list[float]:
    encoders = artifact["encoders"]
    vec: list[float] = []
    for col in artifact["features_numeric"]:
        v = tx.get(col)
        vec.append(float(v) if v is not None else 0.0)
    for col in artifact["features_categorical"]:
        enc = encoders[col]
        val = str(tx.get(col, ""))
        if val in enc.classes_:
            vec.append(float(enc.transform([val])[0]))
        else:
            # Unseen category — fall back to 0 (most common class index).
            vec.append(0.0)
    return vec


def predict(tx: dict) -> dict[str, Any]:
    """Predict fraud probability for one transaction.

    Returns: {risk_score: 0-100, probability: 0-1, flagged: bool, engine: str}
    """
    artifact = _load_artifact()
    vec = _vectorize(tx, artifact)
    proba = float(artifact["model"].predict_proba([vec])[0][1])
    score = int(round(proba * 100))
    return {
        "risk_score": score,
        "probability": round(proba, 4),
        "flagged": proba >= 0.5,
        "engine": "ml_classifier",
    }


def predict_scores(rows: list[dict]) -> list[int]:
    """Batch predict — returns risk_score (0-100) per row in order."""
    artifact = _load_artifact()
    model = artifact["model"]
    vectors = [_vectorize(row, artifact) for row in rows]
    probas = model.predict_proba(vectors)[:, 1]
    return [int(round(float(p) * 100)) for p in probas]
