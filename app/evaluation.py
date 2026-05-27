"""Evaluate fraud scoring engines against ground-truth `fraud_flag`.

Two engines available:
- `rule`  — the deterministic rule scorer in app/tools/risk_scoring_tool.py
- `ml`    — RandomForest classifier trained via scripts/train_classifier.py

Run as a script (rule engine, default):
    uv run python -m app.evaluation
"""

import functools
from typing import Any, Literal

from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)

from app.database.db import get_connection
from app.tools import ml_classifier
from app.tools.risk_scoring_tool import calculate_risk_score

Engine = Literal["rule", "ml"]


@functools.lru_cache(maxsize=1)
def _scored_rule() -> tuple[tuple[int, int], ...]:
    with get_connection() as conn:
        rows = [dict(r) for r in conn.execute("SELECT * FROM transactions").fetchall()]
    return tuple(
        (calculate_risk_score(row)["risk_score"], int(row["fraud_flag"])) for row in rows
    )


@functools.lru_cache(maxsize=1)
def _scored_ml() -> tuple[tuple[int, int], ...]:
    with get_connection() as conn:
        rows = [dict(r) for r in conn.execute("SELECT * FROM transactions").fetchall()]
    scores = ml_classifier.predict_scores(rows)
    return tuple((s, int(row["fraud_flag"])) for s, row in zip(scores, rows))


def clear_caches() -> None:
    """Invalidate cached scores — call after retraining or reloading data."""
    _scored_rule.cache_clear()
    _scored_ml.cache_clear()


def evaluate_flagging(threshold: int = 70, engine: Engine = "rule") -> dict[str, Any]:
    scored = _scored_rule() if engine == "rule" else _scored_ml()
    predicted = [int(score >= threshold) for score, _ in scored]
    actual = [actual_flag for _, actual_flag in scored]

    tn, fp, fn, tp = confusion_matrix(actual, predicted, labels=[0, 1]).ravel()

    return {
        "engine": engine,
        "rows_evaluated": len(scored),
        "threshold": threshold,
        "accuracy": round(accuracy_score(actual, predicted), 4),
        "precision": round(precision_score(actual, predicted, zero_division=0), 4),
        "recall": round(recall_score(actual, predicted, zero_division=0), 4),
        "f1": round(f1_score(actual, predicted, zero_division=0), 4),
        "confusion_matrix": {
            "true_negative": int(tn),
            "false_positive": int(fp),
            "false_negative": int(fn),
            "true_positive": int(tp),
        },
    }


if __name__ == "__main__":
    import sys

    eng: Engine = "ml" if "--ml" in sys.argv else "rule"
    metrics = evaluate_flagging(engine=eng)
    print(f"{eng.upper()} engine — full-set evaluation")
    print("-" * 36)
    print(f"Rows evaluated: {metrics['rows_evaluated']:,}")
    print(f"Threshold:      score >= {metrics['threshold']}")
    print(f"Accuracy:       {metrics['accuracy']}")
    print(f"Precision:      {metrics['precision']}")
    print(f"Recall:         {metrics['recall']}")
    print(f"F1-score:       {metrics['f1']}")
    cm = metrics["confusion_matrix"]
    print()
    print("Confusion Matrix:")
    print(f"  TN: {cm['true_negative']:>5}  |  FP: {cm['false_positive']:>5}")
    print(f"  FN: {cm['false_negative']:>5}  |  TP: {cm['true_positive']:>5}")
