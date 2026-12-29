"""Evaluate fraud scoring engines against ground-truth `fraud_flag`.

Two engines available:
- `rule`  — the deterministic rule scorer in app/tools/risk_scoring_tool.py
- `ml`    — RandomForest classifier trained via scripts/train_classifier.py

Metrics use the held-out rows by default: neither the rule weights nor the ML
model were fitted on them. A single-feature baseline is reported next to them.

Run as a script (rule engine, default; add --ml or --full):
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

from app.data_split import ORDERED_ROWS_SQL, split_indices
from app.database.db import get_connection
from app.tools import ml_classifier
from app.tools.risk_scoring_tool import calculate_risk_score

Engine = Literal["rule", "ml"]
Split = Literal["test", "full"]

# Near-best single-feature rule on the training rows. An engine should match it.
BASELINE_ANOMALY_MIN = 0.60


class DatasetNotLoaded(RuntimeError):
    """Raised when there are no transactions to evaluate."""


def _load_rows() -> list[dict]:
    with get_connection() as conn:
        rows = [dict(r) for r in conn.execute(ORDERED_ROWS_SQL).fetchall()]
    if not rows:
        raise DatasetNotLoaded("No transactions loaded")
    return rows


@functools.lru_cache(maxsize=1)
def _scored_rule() -> tuple[tuple[int, int], ...]:
    rows = _load_rows()
    return tuple(
        (calculate_risk_score(row)["risk_score"], int(row["fraud_flag"])) for row in rows
    )


@functools.lru_cache(maxsize=1)
def _scored_ml() -> tuple[tuple[int, int], ...]:
    rows = _load_rows()
    scores = ml_classifier.predict_scores(rows)
    return tuple((s, int(row["fraud_flag"])) for s, row in zip(scores, rows))


@functools.lru_cache(maxsize=1)
def _scored_baseline() -> tuple[tuple[float, int], ...]:
    return tuple((row["anomaly_score"] or 0.0, int(row["fraud_flag"])) for row in _load_rows())


@functools.lru_cache(maxsize=1)
def _test_rows() -> tuple[int, ...]:
    return tuple(split_indices([label for _, label in _scored_baseline()])[1])


def clear_caches() -> None:
    """Invalidate cached scores — call after retraining or reloading data."""
    _scored_rule.cache_clear()
    _scored_ml.cache_clear()
    _scored_baseline.cache_clear()
    _test_rows.cache_clear()


def _quality(actual: list[int], predicted: list[int]) -> dict[str, float]:
    return {
        "precision": round(precision_score(actual, predicted, zero_division=0), 4),
        "recall": round(recall_score(actual, predicted, zero_division=0), 4),
        "f1": round(f1_score(actual, predicted, zero_division=0), 4),
    }


def evaluate_flagging(
    threshold: int = 70, engine: Engine = "rule", split: Split = "test"
) -> dict[str, Any]:
    scored = _scored_rule() if engine == "rule" else _scored_ml()
    baseline = _scored_baseline()
    if split == "test":
        scored = tuple(scored[i] for i in _test_rows())
        baseline = tuple(baseline[i] for i in _test_rows())
    predicted = [int(score >= threshold) for score, _ in scored]
    actual = [actual_flag for _, actual_flag in scored]

    tn, fp, fn, tp = confusion_matrix(actual, predicted, labels=[0, 1]).ravel()

    return {
        "engine": engine,
        "split": split,
        "rows_evaluated": len(scored),
        "threshold": threshold,
        "accuracy": round(accuracy_score(actual, predicted), 4),
        **_quality(actual, predicted),
        "baseline": {
            "anomaly_min": BASELINE_ANOMALY_MIN,
            **_quality(actual, [int(value >= BASELINE_ANOMALY_MIN) for value, _ in baseline]),
        },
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
    rows: Split = "full" if "--full" in sys.argv else "test"
    metrics = evaluate_flagging(engine=eng, split=rows)
    print(f"{eng.upper()} engine — {rows} rows")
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
