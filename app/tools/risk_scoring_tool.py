"""Rule-based scoring. LLM doesn't touch the flag.

Thresholds tuned to the Kaggle data. Two things bit me:
- device_risk_score and transaction_velocity_score are 0-100, not 0-1.
- Only anomaly_score actually correlates with fraud_flag (~0.67); the rest
  are pretty much noise, so they get small weights.
"""

from typing import Any

ANOMALY_HIGH = 0.75
ANOMALY_ELEVATED = 0.50

DEVICE_RISK_HIGH = 75.0
VELOCITY_HIGH = 75.0

LOGIN_ATTEMPTS_HIGH = 9
FAILED_TX_HIGH = 19
GEO_DISTANCE_HIGH_KM = 11000
NEW_ACCOUNT_DAYS = 90
AMOUNT_TO_BALANCE_HIGH = 0.25

HIGH_RISK_CUTOFF = 70
MEDIUM_RISK_CUTOFF = 40


def calculate_risk_score(transaction: dict[str, Any]) -> dict[str, Any]:
    score = 0
    reasons: list[str] = []

    anomaly = transaction.get("anomaly_score") or 0
    if anomaly >= ANOMALY_HIGH:
        score += 40
        reasons.append("Very high anomaly score")
    elif anomaly >= ANOMALY_ELEVATED:
        score += 20
        reasons.append("Elevated anomaly score")

    if (transaction.get("device_risk_score") or 0) >= DEVICE_RISK_HIGH:
        score += 15
        reasons.append("High device risk score")

    if (transaction.get("transaction_velocity_score") or 0) >= VELOCITY_HIGH:
        score += 15
        reasons.append("High transaction velocity score")

    if transaction.get("suspicious_ip_flag") == 1:
        score += 8
        reasons.append("Suspicious IP detected")

    if transaction.get("international_transaction_flag") == 1:
        score += 5
        reasons.append("International transaction")

    if transaction.get("card_present_flag") == 0:
        score += 5
        reasons.append("Card-not-present transaction")

    if (transaction.get("login_attempts") or 0) >= LOGIN_ATTEMPTS_HIGH:
        score += 5
        reasons.append("Multiple login attempts")

    if (transaction.get("failed_transactions_last_30d") or 0) >= FAILED_TX_HIGH:
        score += 5
        reasons.append("Many failed transactions in the last 30 days")

    if (transaction.get("geo_distance_km") or 0) >= GEO_DISTANCE_HIGH_KM:
        score += 5
        reasons.append("Very large geographic distance from usual activity")

    account_age = transaction.get("account_age_days")
    if account_age is not None and account_age < NEW_ACCOUNT_DAYS:
        score += 5
        reasons.append(f"New account (< {NEW_ACCOUNT_DAYS} days)")

    hour = transaction.get("transaction_time_hour")
    if hour is not None and 0 <= hour <= 4:
        score += 5
        reasons.append("Transaction occurred during unusual hours")

    avg_balance = transaction.get("avg_monthly_balance") or 0
    amount = transaction.get("transaction_amount") or 0
    if avg_balance > 0 and amount / avg_balance >= AMOUNT_TO_BALANCE_HIGH:
        score += 5
        reasons.append("Transaction amount is high relative to average monthly balance")

    score = min(score, 100)

    if score >= HIGH_RISK_CUTOFF:
        risk_level, flagged, review_required = "High", True, True
    elif score >= MEDIUM_RISK_CUTOFF:
        risk_level, flagged, review_required = "Medium", False, True
    else:
        risk_level, flagged, review_required = "Low", False, False

    return {
        "risk_score": score,
        "risk_level": risk_level,
        "flagged": flagged,
        "review_required": review_required,
        "reasons": reasons,
        "flagged_by": "rule_based_risk_scoring_engine",
    }
