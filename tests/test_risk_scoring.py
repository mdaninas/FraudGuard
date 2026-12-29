"""Unit tests for the rule-based risk scoring engine."""

from app.tools.risk_scoring_tool import calculate_risk_score


def _base_transaction(**overrides) -> dict:
    base = {
        "transaction_id": "TXN_TEST",
        "transaction_amount": 100.0,
        "login_attempts": 1,
        "device_risk_score": 10.0,
        "transfer_frequency": 1,
        "anomaly_score": 0.10,
        "account_age_days": 2000,
        "transaction_time_hour": 14,
        "failed_transactions_last_30d": 0,
        "avg_monthly_balance": 100000.0,
        "daily_transaction_count": 1,
        "geo_distance_km": 50.0,
        "session_duration_minutes": 10.0,
        "transaction_velocity_score": 10.0,
        "payment_channel": "Web Banking",
        "authentication_type": "Biometric",
        "card_present_flag": 1,
        "international_transaction_flag": 0,
        "suspicious_ip_flag": 0,
    }
    base.update(overrides)
    return base


def test_low_risk_transaction_is_not_flagged() -> None:
    result = calculate_risk_score(_base_transaction())
    assert result["risk_level"] == "Low"
    assert result["flagged"] is False
    assert result["review_required"] is False
    assert result["risk_score"] < 40
    assert result["flagged_by"] == "rule_based_risk_scoring_engine"


def test_high_anomaly_alone_flags() -> None:
    result = calculate_risk_score(_base_transaction(anomaly_score=0.95))
    assert result["risk_score"] == 80
    assert result["risk_level"] == "High"
    assert result["flagged"] is True
    assert result["review_required"] is True
    assert "Very high anomaly score" in result["reasons"]


def test_anomaly_tiers_are_mutually_exclusive() -> None:
    elevated = calculate_risk_score(_base_transaction(anomaly_score=0.55))
    high = calculate_risk_score(_base_transaction(anomaly_score=0.80))
    assert "Elevated anomaly score" in elevated["reasons"]
    assert "Very high anomaly score" not in elevated["reasons"]
    assert "Very high anomaly score" in high["reasons"]
    assert "Elevated anomaly score" not in high["reasons"]


def test_high_risk_transaction_is_flagged() -> None:
    tx = _base_transaction(
        anomaly_score=0.90,
        device_risk_score=85.0,
        transaction_velocity_score=85.0,
        suspicious_ip_flag=1,
        international_transaction_flag=1,
        card_present_flag=0,
        login_attempts=10,
        transaction_time_hour=2,
    )
    result = calculate_risk_score(tx)
    assert result["risk_score"] >= 70
    assert result["risk_level"] == "High"
    assert result["flagged"] is True
    assert result["review_required"] is True


def test_medium_band_requires_review_but_does_not_flag() -> None:
    tx = _base_transaction(
        anomaly_score=0.55,
        device_risk_score=80.0,
        suspicious_ip_flag=1,
    )
    result = calculate_risk_score(tx)
    assert 40 <= result["risk_score"] < 70
    assert result["risk_level"] == "Medium"
    assert result["flagged"] is False
    assert result["review_required"] is True


def test_score_stays_within_bounds_when_all_rules_fire() -> None:
    tx = _base_transaction(
        anomaly_score=0.99,
        device_risk_score=100,
        transaction_velocity_score=100,
        suspicious_ip_flag=1,
        international_transaction_flag=1,
        card_present_flag=0,
        login_attempts=12,
        failed_transactions_last_30d=25,
        geo_distance_km=15000,
        account_age_days=10,
        transaction_time_hour=2,
        transaction_amount=50000,
        avg_monthly_balance=10000,
    )
    result = calculate_risk_score(tx)
    assert 70 <= result["risk_score"] <= 100
    assert result["risk_level"] == "High"
    assert result["flagged"] is True


def test_amount_to_balance_ratio_handles_zero_balance() -> None:
    tx = _base_transaction(transaction_amount=10000, avg_monthly_balance=0)
    result = calculate_risk_score(tx)
    assert "Transaction amount is high relative to average monthly balance" not in result["reasons"]


def test_missing_optional_fields_does_not_crash() -> None:
    tx = {
        "transaction_id": "TXN_PARTIAL",
        "transaction_amount": 100.0,
        "anomaly_score": 0.10,
    }
    result = calculate_risk_score(tx)
    assert result["risk_score"] == 0
    assert result["risk_level"] == "Low"


def test_context_signals_cannot_flag_without_a_high_anomaly_score() -> None:
    tx = _base_transaction(
        anomaly_score=0.59,
        device_risk_score=100,
        transaction_velocity_score=100,
        suspicious_ip_flag=1,
        international_transaction_flag=1,
        card_present_flag=0,
        login_attempts=12,
        failed_transactions_last_30d=25,
        geo_distance_km=15000,
        account_age_days=10,
        transaction_time_hour=2,
        transaction_amount=50000,
        avg_monthly_balance=10000,
    )
    result = calculate_risk_score(tx)
    assert len(result["signals"]) == 12
    assert result["risk_level"] == "Medium"
    assert result["flagged"] is False


def test_signals_explain_the_whole_score() -> None:
    result = calculate_risk_score(_base_transaction(anomaly_score=0.45, device_risk_score=80))
    assert sum(s["points"] for s in result["signals"]) == result["risk_score"]
    assert [s["reason"] for s in result["signals"]] == result["reasons"]
    assert "80" in result["signals"][1]["fact"]
