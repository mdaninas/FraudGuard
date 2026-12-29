"""The request must follow the rules of current Claude models."""

from app.tools import report_tool

_real_build_llm = report_tool._build_llm  # conftest blocks it during tests


def test_request_omits_settings_current_models_reject():
    payload = _real_build_llm()._get_request_payload([("user", "hi")])
    assert payload["output_config"]["effort"] == "low"
    for rejected in ("temperature", "top_p", "top_k", "tool_choice"):
        assert rejected not in payload
