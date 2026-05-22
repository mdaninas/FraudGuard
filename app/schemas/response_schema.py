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
