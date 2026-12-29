"""Rule-based scoring. LLM doesn't touch the flag.

Calibrated on the training split only (see app/data_split.py), then checked on
the held-out rows. What the data says:
- anomaly_score carries practically all the signal, so its tiers set the band.
- The other eleven rules have a lift of about 1.0. They add context for the
  analyst and a little ordering, but together they can't flag a transaction.
- device_risk_score and transaction_velocity_score are 0-100, not 0-1.
"""

from typing import Any

# (minimum anomaly_score, points, reason), highest tier first.
ANOMALY_TIERS = (
    (0.75, 80, "Very high anomaly score"),
    (0.60, 70, "High anomaly score"),
    (0.50, 45, "Elevated anomaly score"),
    (0.40, 25, "Slightly elevated anomaly score"),
)
CONTEXT_POINTS = 2

DEVICE_RISK_HIGH = 75.0
VELOCITY_HIGH = 75.0

LOGIN_ATTEMPTS_HIGH = 9
FAILED_TX_HIGH = 19
GEO_DISTANCE_HIGH_KM = 11000
NEW_ACCOUNT_DAYS = 90
UNUSUAL_HOUR_END = 4
AMOUNT_TO_BALANCE_HIGH = 0.25

HIGH_RISK_CUTOFF = 70
MEDIUM_RISK_CUTOFF = 40

SIGNAL_CODES = (
    "anomaly",
    "device",
    "velocity",
    "suspicious_ip",
    "international",
    "card_not_present",
    "login_attempts",
    "failed_transactions",
    "geo_distance",
    "new_account",
    "unusual_hour",
    "amount_to_balance",
)


def calculate_risk_score(transaction: dict[str, Any]) -> dict[str, Any]:
    signals: list[dict[str, Any]] = []

    def add(code: str, reason: str, fact: str, points: int = CONTEXT_POINTS) -> None:
        signals.append({"code": code, "reason": reason, "fact": fact, "points": points})

    anomaly = transaction.get("anomaly_score") or 0
    for minimum, points, reason in ANOMALY_TIERS:
        if anomaly >= minimum:
            add("anomaly", reason, f"anomaly_score is {anomaly:g} (rule: at least {minimum:g})", points)
            break

    device = transaction.get("device_risk_score") or 0
    if device >= DEVICE_RISK_HIGH:
        add("device", "High device risk score",
            f"device_risk_score is {device:g} (rule: at least {DEVICE_RISK_HIGH:g})")

    velocity = transaction.get("transaction_velocity_score") or 0
    if velocity >= VELOCITY_HIGH:
        add("velocity", "High transaction velocity score",
            f"transaction_velocity_score is {velocity:g} (rule: at least {VELOCITY_HIGH:g})")

    if transaction.get("suspicious_ip_flag") == 1:
        add("suspicious_ip", "Suspicious IP detected", "the IP address is marked suspicious")

    if transaction.get("international_transaction_flag") == 1:
        add("international", "International transaction", "the transaction is international")

    if transaction.get("card_present_flag") == 0:
        add("card_not_present", "Card-not-present transaction", "the card was not present")

    logins = transaction.get("login_attempts") or 0
    if logins >= LOGIN_ATTEMPTS_HIGH:
        add("login_attempts", "Multiple login attempts",
            f"{logins} login attempts (rule: at least {LOGIN_ATTEMPTS_HIGH})")

    failed = transaction.get("failed_transactions_last_30d") or 0
    if failed >= FAILED_TX_HIGH:
        add("failed_transactions", "Many failed transactions in the last 30 days",
            f"{failed} failed transactions in the last 30 days (rule: at least {FAILED_TX_HIGH})")

    distance = transaction.get("geo_distance_km") or 0
    if distance >= GEO_DISTANCE_HIGH_KM:
        add("geo_distance", "Very large geographic distance from usual activity",
            f"{distance:g} km from usual activity (rule: at least {GEO_DISTANCE_HIGH_KM} km)")

    account_age = transaction.get("account_age_days")
    if account_age is not None and account_age < NEW_ACCOUNT_DAYS:
        add("new_account", f"New account (< {NEW_ACCOUNT_DAYS} days)",
            f"the account is {account_age} days old (rule: under {NEW_ACCOUNT_DAYS})")

    hour = transaction.get("transaction_time_hour")
    if hour is not None and 0 <= hour <= UNUSUAL_HOUR_END:
        add("unusual_hour", "Transaction occurred during unusual hours",
            f"the transaction hour is {hour} (rule: 0 to {UNUSUAL_HOUR_END})")

    avg_balance = transaction.get("avg_monthly_balance") or 0
    amount = transaction.get("transaction_amount") or 0
    if avg_balance > 0 and amount / avg_balance >= AMOUNT_TO_BALANCE_HIGH:
        add("amount_to_balance", "Transaction amount is high relative to average monthly balance",
            f"the amount is {amount / avg_balance:.0%} of the average monthly balance "
            f"(rule: at least {AMOUNT_TO_BALANCE_HIGH:.0%})")

    score = min(sum(s["points"] for s in signals), 100)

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
        "reasons": [s["reason"] for s in signals],
        "signals": signals,
        "flagged_by": "rule_based_risk_scoring_engine",
    }
