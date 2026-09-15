"""LLM-backed report generator.

The LLM fills only the explanation parts of the investigation report
(policy_references, recommended_actions, final_assessment). It MUST NOT
override the deterministic scoring engine's decision.
"""

from typing import Literal

from anthropic import APIError, APITimeoutError
from langchain_anthropic import ChatAnthropic
from pydantic import BaseModel, Field
from tenacity import (
    retry,
    retry_if_exception_type,
    stop_after_attempt,
    wait_exponential,
)

from app.config import settings

_TX_FIELDS_FOR_LLM = {
    "transaction_id",
    "transaction_amount",
    "anomaly_score",
    "device_risk_score",
    "transaction_velocity_score",
    "suspicious_ip_flag",
    "international_transaction_flag",
    "card_present_flag",
    "login_attempts",
    "failed_transactions_last_30d",
    "geo_distance_km",
    "account_age_days",
    "transaction_time_hour",
    "avg_monthly_balance",
    "payment_channel",
    "authentication_type",
}

SYSTEM_PROMPT = """You are FraudGuard AI, a fraud investigation assistant for a bank.

You receive:
- A transaction summary.
- The output of a deterministic rule-based risk scoring engine (risk_score, risk_level, flagged, reasons).
- A list of policy snippets retrieved from internal AML, KYC, and Fraud Investigation SOP documents.

Your job is to fill ONLY the explanation parts of the investigation report:
- policy_references: short paraphrases or quotes of provided policy snippets that justify the assessment. Prefix each with the source name in square brackets, e.g. "[KYC Guideline] ...".
- recommended_actions: concrete actions a fraud analyst should take, grounded in the provided policy snippets.
- final_assessment: one or two sentences summarizing the case, suitable for an analyst note.

HARD RULES:
1. You MUST NOT change the flagged status, risk_score, or risk_level — those come from the scoring engine.
2. Every policy_reference and recommended_action MUST be grounded in the provided policy snippets. If the snippets don't support a claim, omit it.
3. If no policy snippets are provided, return empty lists for policy_references and recommended_actions and state in final_assessment that insufficient policy evidence is available.
4. Keep the tone professional and concise.
"""


class LLMReportPart(BaseModel):
    policy_references: list[str] = Field(default_factory=list)
    recommended_actions: list[str] = Field(default_factory=list)
    final_assessment: str = Field(description="One- to two-sentence analyst-style summary.")


def _build_llm() -> ChatAnthropic:
    return ChatAnthropic(
        model=settings.anthropic_model,
        api_key=settings.anthropic_api_key,
        temperature=0.0,
        max_tokens=1024,
    )


@retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=1, max=10),
    retry=retry_if_exception_type((APIError, APITimeoutError)),
    reraise=True,
)
def generate_report(
    transaction: dict,
    risk_result: dict,
    policy_snippets: list[dict],
    language: Literal["en", "id"] = "en",
) -> LLMReportPart:
    llm = _build_llm().with_structured_output(LLMReportPart)

    tx_summary = {k: transaction.get(k) for k in _TX_FIELDS_FOR_LLM if k in transaction}
    snippet_lines = [f"[{s['source']}] {s['text']}" for s in policy_snippets]

    user_msg = (
        f"Transaction:\n{tx_summary}\n\n"
        f"Risk scoring engine output:\n{risk_result}\n\n"
        f"Policy snippets:\n"
        + ("\n".join(snippet_lines) if snippet_lines else "(none retrieved)")
    )
    language_name = {"en": "English", "id": "Bahasa Indonesia"}[language]
    system_prompt = SYSTEM_PROMPT + (
        f"\nWrite all explanation fields in {language_name}. "
        "Keep policy source names in square brackets unchanged."
    )
    return llm.invoke([("system", system_prompt), ("user", user_msg)])
