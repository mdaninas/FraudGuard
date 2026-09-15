from unittest.mock import Mock

import pytest

from app.tools.report_tool import LLMReportPart, generate_report


@pytest.mark.parametrize("language,expected", [("en", "English"), ("id", "Bahasa Indonesia")])
def test_report_prompt_language_and_ground_truth_exclusion(monkeypatch, language, expected):
    llm = Mock()
    llm.with_structured_output.return_value = llm
    llm.invoke.return_value = LLMReportPart(final_assessment="Assessment")
    monkeypatch.setattr("app.tools.report_tool._build_llm", lambda: llm)
    generate_report(
        transaction={"transaction_id": "test", "fraud_flag": 1},
        risk_result={"risk_score": 70, "flagged": True},
        policy_snippets=[{"source": "KYC Guideline", "text": "Verify identity."}],
        language=language,
    )
    messages = llm.invoke.call_args.args[0]
    assert f"Write all explanation fields in {expected}" in messages[0][1]
    assert "fraud_flag" not in messages[1][1]
    assert "[KYC Guideline] Verify identity." in messages[1][1]
