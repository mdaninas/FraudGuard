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
    # Same as the DB row but without fraud_flag, since that's ground-truth label.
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
    # False when the LLM was unreachable and the text is a plain summary.
    narrative_available: bool = True


class InvestigationLogItem(BaseModel):
    id: int
    transaction_id: str
    risk_score: int = Field(ge=0, le=100)
    risk_level: RiskLevel
    flagged: bool
    review_required: bool
    flagged_by: str = "rule_based_risk_scoring_engine"
    suspicious_factors: list[str]
    policy_references: list[str]
    recommended_actions: list[str]
    final_assessment: str
    # False when the LLM was unreachable and the text is a plain summary.
    narrative_available: bool = True
    created_at: str
