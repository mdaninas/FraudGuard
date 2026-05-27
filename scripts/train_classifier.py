"""Train a RandomForest classifier on the labeled transactions table.

Saves the fitted model + label encoders to data/fraud_model.pkl. Run after
load_dataset has populated the transactions table.

    uv run python -m scripts.train_classifier

Comparison point: the deterministic rule engine in
app/tools/risk_scoring_tool.py. The ML model uses the same raw columns plus
the two categorical fields (payment_channel, authentication_type) that the
rule engine ignores.
"""

from __future__ import annotations

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder

from app.config import PROJECT_ROOT
from app.database.db import get_connection

MODEL_PATH = PROJECT_ROOT / "data" / "fraud_model.pkl"

FEATURES_NUMERIC = [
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
FEATURES_CATEGORICAL = ["payment_channel", "authentication_type"]
TARGET = "fraud_flag"

RANDOM_STATE = 42


def _load_dataframe() -> pd.DataFrame:
    with get_connection() as conn:
        df = pd.read_sql_query("SELECT * FROM transactions", conn)
    return df


def train() -> dict:
    df = _load_dataframe()
    if len(df) == 0:
        raise SystemExit("No rows in transactions. Run scripts/bootstrap.py first.")

    encoders: dict[str, LabelEncoder] = {}
    for col in FEATURES_CATEGORICAL:
        le = LabelEncoder()
        df[col + "_enc"] = le.fit_transform(df[col].astype(str))
        encoders[col] = le

    feature_cols = FEATURES_NUMERIC + [c + "_enc" for c in FEATURES_CATEGORICAL]
    X = df[feature_cols].astype(float).values
    y = df[TARGET].astype(int).values

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=RANDOM_STATE, stratify=y
    )

    clf = RandomForestClassifier(
        n_estimators=200,
        max_depth=12,
        min_samples_leaf=4,
        class_weight="balanced",
        n_jobs=-1,
        random_state=RANDOM_STATE,
    )
    clf.fit(X_train, y_train)

    probas = clf.predict_proba(X_test)[:, 1]
    preds_default = (probas >= 0.5).astype(int)

    metrics = {
        "accuracy": round(accuracy_score(y_test, preds_default), 4),
        "precision": round(precision_score(y_test, preds_default, zero_division=0), 4),
        "recall": round(recall_score(y_test, preds_default, zero_division=0), 4),
        "f1": round(f1_score(y_test, preds_default, zero_division=0), 4),
        "roc_auc": round(roc_auc_score(y_test, probas), 4),
    }

    tn, fp, fn, tp = confusion_matrix(y_test, preds_default, labels=[0, 1]).ravel()
    metrics["confusion_matrix"] = {
        "true_negative": int(tn),
        "false_positive": int(fp),
        "false_negative": int(fn),
        "true_positive": int(tp),
    }

    # Importance table so the user can sanity-check
    importances = sorted(
        zip(feature_cols, clf.feature_importances_),
        key=lambda x: x[1],
        reverse=True,
    )

    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(
        {
            "model": clf,
            "encoders": encoders,
            "features_numeric": FEATURES_NUMERIC,
            "features_categorical": FEATURES_CATEGORICAL,
            "feature_order": feature_cols,
            "metrics_test_set": metrics,
        },
        MODEL_PATH,
    )

    return {"metrics": metrics, "feature_importances": importances, "n_train": len(X_train), "n_test": len(X_test)}


if __name__ == "__main__":
    result = train()
    m = result["metrics"]
    print("ML classifier (RandomForest) — test set metrics")
    print("-" * 48)
    print(f"Train rows: {result['n_train']:,}   Test rows: {result['n_test']:,}")
    print(f"Accuracy:    {m['accuracy']}")
    print(f"Precision:   {m['precision']}")
    print(f"Recall:      {m['recall']}")
    print(f"F1:          {m['f1']}")
    print(f"ROC-AUC:     {m['roc_auc']}")
    cm = m["confusion_matrix"]
    print()
    print(f"  TN: {cm['true_negative']:>5}  |  FP: {cm['false_positive']:>5}")
    print(f"  FN: {cm['false_negative']:>5}  |  TP: {cm['true_positive']:>5}")
    print()
    print("Top 8 feature importances:")
    for name, val in result["feature_importances"][:8]:
        print(f"  {name:35} {val:.4f}")
    print()
    print(f"Saved to: {MODEL_PATH}")
