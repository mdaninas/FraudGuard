import json
from types import SimpleNamespace

import anthropic
import httpx
import pytest

from app.tools.report_tool import (
    ReportUnavailable,
    find_unsupported_claims,
    generate_report,
)
from app.tools.risk_scoring_tool import calculate_risk_score
from app.tools.sql_tool import get_transaction_by_id

SNIPPETS = [
    {"source": "KYC Guideline", "text": "Risky devices require\nadditional verification."},
    {"source": "AML Policy", "text": "High amount, international transfer, and unusual velocity."},
]


class FakeLLM:
    """Stands in for ChatAnthropic and replays canned responses."""

    def __init__(self, *replies):
        self.replies = list(replies)
        self.calls = []

    def with_structured_output(self, schema, **kwargs):
        self.kwargs = kwargs
        return self

    def invoke(self, messages):
        self.calls.append(messages)
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return {"raw": reply}


def reply(assessment="High anomaly score of 0.77.", citations=(), actions=(), stop="end_turn"):
    draft = {"citations": list(citations), "actions": list(actions), "assessment": assessment}
    return SimpleNamespace(
        content=[
            {"type": "thinking", "thinking": ""},
            {"type": "text", "text": json.dumps(draft)},
        ],
        response_metadata={"stop_reason": stop},
    )


def run(monkeypatch, *replies, language="en", snippets=SNIPPETS):
    llm = FakeLLM(*replies)
    monkeypatch.setattr("app.tools.report_tool._build_llm", lambda: llm)
    # Real case: velocity 20.6, 7,770 km and 2% of the balance, so none of those fired.
    tx = get_transaction_by_id("1000205")
    report = generate_report(
        transaction=tx,
        risk_result=calculate_risk_score(tx),
        policy_snippets=snippets,
        language=language,
    )
    return report, llm


@pytest.mark.parametrize("language,expected", [("en", "English"), ("id", "Bahasa Indonesia")])
def test_prompt_has_language_and_only_fired_values(monkeypatch, language, expected):
    _, llm = run(monkeypatch, reply(), language=language)
    system, user = (message[1] for message in llm.calls[0])
    assert f"Write the actions and the assessment in {expected}" in system
    assert "[KYC Guideline] Risky devices require additional verification." in user
    assert "0.77" in user
    for hidden in ("fraud_flag", "20.6", "7770", "8742"):
        assert hidden not in user
    assert llm.kwargs["method"] == "json_schema"  # Forced tool use is rejected.


def test_citation_quotes_policy_and_names_fired_signals(monkeypatch):
    report, _ = run(monkeypatch, reply(citations=[
        {"snippet": 1, "signals": ["device"]},
        {"snippet": 1, "signals": ["device"]},
        {"snippet": 2, "signals": ["velocity"]},
        {"snippet": 9, "signals": ["device"]},
    ]))
    assert report.policy_references == [
        "[KYC Guideline] Risky devices require additional verification. "
        "(Signals that fired: High device risk score)"
    ]


def test_false_claims_are_retried_then_removed(monkeypatch):
    bad = reply(
        assessment="Extreme geographic distance and unusual velocity.",
        actions=[
            {"text": "Verify the device.", "signals": ["device"]},
            {"text": "Check the velocity.", "signals": ["device"]},
            {"text": "Respond within 24 hours.", "signals": ["device"]},
            {"text": "Escalate the case.", "signals": ["geo_distance"]},
        ],
    )
    report, llm = run(monkeypatch, bad, bad)
    assert len(llm.calls) == 2
    assert "'velocity', which did not fire" in llm.calls[1][1][1]
    assert report.recommended_actions == ["Verify the device."]
    assert report.final_assessment.startswith("Score 90 of 100, high risk.")


def test_clean_retry_is_used(monkeypatch):
    report, _ = run(monkeypatch, reply("Unusual velocity."), reply("Very high anomaly score."))
    assert report.final_assessment == "Very high anomaly score."


def test_first_draft_survives_a_failed_retry(monkeypatch):
    first = reply("Unusual velocity.", actions=[{"text": "Verify the device.", "signals": ["device"]}])
    report, _ = run(monkeypatch, first, reply(stop="max_tokens"))
    assert report.recommended_actions == ["Verify the device."]
    assert "velocity" not in report.final_assessment


def test_actions_need_policy_snippets(monkeypatch):
    report, _ = run(
        monkeypatch,
        reply(actions=[{"text": "Verify the device.", "signals": ["device"]}]),
        snippets=[],
    )
    assert report.recommended_actions == []


@pytest.mark.parametrize("text", [
    "Skor anomali 0,77 dan 20 transaksi gagal.",
    "Anomaly score 0.77 with 20 failed transactions.",
])
def test_supported_text_passes_in_both_languages(text):
    source = "anomaly_score is 0.77; 20 failed transactions"
    assert find_unsupported_claims(text, {"anomaly", "failed_transactions"}, source) == []


@pytest.mark.parametrize("text", ["kecepatan tidak wajar", "jarak 7.770 km", "nominal besar", "saldo"])
def test_unsupported_indonesian_text_is_caught(text):
    assert find_unsupported_claims(text, {"anomaly"}, "0.77")


def test_api_failure_is_not_billed(monkeypatch):
    error = anthropic.APIConnectionError(request=httpx.Request("POST", "http://test"))
    with pytest.raises(ReportUnavailable) as caught:
        run(monkeypatch, error)
    assert caught.value.billed is False


@pytest.mark.parametrize("stop", ["refusal", "max_tokens", "schema_enforcement_failed"])
def test_unusable_answer_is_billed(monkeypatch, stop):
    with pytest.raises(ReportUnavailable) as caught:
        run(monkeypatch, reply(stop=stop))
    assert caught.value.billed is True
