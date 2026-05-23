"""Evaluate the deterministic risk scoring engine against ground-truth `fraud_flag`.

Run as a script:
    uv run python -m app.evaluation
"""

import functools
from typing import Any

from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)

from app.database.db import get_connection
from app.tools.risk_scoring_tool import calculate_risk_score


@functools.lru_cache(maxsize=1)
def _get_scored_rows() -> tuple[tuple[int, int], ...]:
    """Score every transaction once and cache (predicted_score, actual_fraud_flag).

    The cache is not invalidated when the DB changes — call
    ``_get_scored_rows.cache_clear()`` explicitly if rows are reloaded.
    """
    with get_connection() as conn:
        rows = [dict(r) for r in conn.execute("SELECT * FROM transactions").fetchall()]
    return tuple(
        (calculate_risk_score(row)["risk_score"], int(row["fraud_flag"]))
        for row in rows
    )


def evaluate_flagging(threshold: int = 70) -> dict[str, Any]:
    scored = _get_scored_rows()
    predicted = [int(score >= threshold) for score, _ in scored]
    actual = [actual_flag for _, actual_flag in scored]

    tn, fp, fn, tp = confusion_matrix(actual, predicted, labels=[0, 1]).ravel()

    return {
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
    metrics = evaluate_flagging()
    print("Evaluation Summary")
    print("-" * 18)
    print(f"Rows evaluated: {metrics['rows_evaluated']:,}")
    print(f"Threshold:      risk_score >= {metrics['threshold']}")
    print(f"Accuracy:       {metrics['accuracy']}")
    print(f"Precision:      {metrics['precision']}")
    print(f"Recall:         {metrics['recall']}")
    print(f"F1-score:       {metrics['f1']}")
    cm = metrics["confusion_matrix"]
    print()
    print("Confusion Matrix:")
    print(f"  TN: {cm['true_negative']:>5}  |  FP: {cm['false_positive']:>5}")
    print(f"  FN: {cm['false_negative']:>5}  |  TP: {cm['true_positive']:>5}")
