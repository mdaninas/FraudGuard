"""Pydantic models for FastAPI request/response payloads."""

from typing import Literal

from pydantic import BaseModel, Field

RiskLevel = Literal["Low", "Medium", "High"]


class RiskResult(BaseModel):
    risk_score: int = Field(ge=0, le=100)
    risk_level: RiskLevel
    flagged: bool
    review_required: bool
    reasons: list[str]
    flagged_by: str = "rule_based_risk_scoring_engine"


class PublicTransaction(BaseModel):
    """Transaction fields safe to expose at runtime — excludes ground-truth `fraud_flag`."""

    transaction_id: str
    transaction_amount: float
    login_attempts: int | None = None
    device_risk_score: float | None = None
    transfer_frequency: int | None = None
    anomaly_score: float | None = None
    account_age_days: int | None = None
    transaction_time_hour: int | None = None
    failed_transactions_last_30d: int | None = None
    avg_monthly_balance: float | None = None
    daily_transaction_count: int | None = None
    geo_distance_km: float | None = None
    session_duration_minutes: float | None = None
    transaction_velocity_score: float | None = None
    payment_channel: str | None = None
    authentication_type: str | None = None
    card_present_flag: int | None = None
    international_transaction_flag: int | None = None
    suspicious_ip_flag: int | None = None


class InvestigationReport(BaseModel):
    transaction_id: str
    risk_score: int = Field(ge=0, le=100)
    risk_level: RiskLevel
    flagged: bool
    review_required: bool
    flagged_by: str
    suspicious_factors: list[str]
    policy_references: list[str]
    recommended_actions: list[str]
    final_assessment: str


class InvestigationLogItem(BaseModel):
    id: int
    transaction_id: str
    risk_score: int = Field(ge=0, le=100)
    risk_level: RiskLevel
    flagged: bool
    review_required: bool
    suspicious_factors: list[str]
    policy_references: list[str]
    recommended_actions: list[str]
    final_assessment: str
    created_at: str
