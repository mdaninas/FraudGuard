"""LLM-backed report generator.

The LLM only explains a decision the scoring engine already made. It sees the
signals that fired, never the raw values of the ones that didn't. Policy text is
quoted by this module, not by the LLM, and free text is checked against the
signals before anyone reads it.
"""

import logging
import re
from typing import Any, Literal

from anthropic import APIError
from langchain_anthropic import ChatAnthropic
from pydantic import BaseModel, Field, ValidationError

from app.config import settings
from app.tools.risk_scoring_tool import SIGNAL_CODES

logger = logging.getLogger("fraudguard")

Language = Literal["en", "id"]
MAX_ATTEMPTS = 2

SYSTEM_PROMPT = """You are FraudGuard AI, a fraud investigation assistant for a bank.

A deterministic rules engine has already scored one transaction. You explain that result to a fraud analyst. You receive the decision, the signals that fired, the signals that did NOT fire, and numbered policy snippets.

Fill these fields:
- citations: the policy snippets that apply. Give each snippet's number and the codes of the fired signals it applies to. The snippet text is added for you. If a snippet requires several conditions together, cite it only when every one of them is a fired signal.
- actions: concrete steps for the analyst, each grounded in a snippet, with the codes of the fired signals that justify it.
- assessment: one or two sentences summarizing the case.

Rules:
1. Never change or question the score, the risk level, or the flag.
2. Rely only on fired signals. Do not mention a signal that did not fire, not even to say it is normal.
3. Use only numbers that appear in the input. Do not invent deadlines, amounts, or percentages.
4. If no snippet supports an action, leave the action out. With no snippets, return empty citations and actions.
5. Be professional and concise.
"""

# Words that show a sentence is talking about a signal, in English and Indonesian.
_SIGNAL_WORDS = {
    "anomaly": r"anomal",
    "device": r"\bdevices?\b|perangkat",
    "velocity": r"velocity|kecepatan",
    "suspicious_ip": r"\bIP\b",
    "international": r"international|internasional|cross-border|lintas negara",
    "card_not_present": r"card[- ]not[- ]present|card was not present|tanpa kartu|kartu tidak hadir",
    "login_attempts": r"\blog[- ]?ins?\b|percobaan masuk",
    "failed_transactions": r"failed transactions?|transaksi (?:yang )?gagal|kegagalan transaksi",
    "geo_distance": r"geograph|geografis|\bdistance\b|\bjarak\b|\blocations?\b|\blokasi\b",
    "new_account": r"new(?:ly opened)? account|akun (?:yang )?(?:masih )?baru|rekening (?:yang )?(?:masih )?baru",
    "unusual_hour": r"(?:unusual|odd|late|early)[- ](?:transaction )?hours?|"
    r"(?:jam|waktu)(?: transaksi)?(?: yang)? (?:tidak|di luar)|dini hari",
    "amount_to_balance": r"(?:high|large)[- ](?:transaction )?(?:amount|value)|\bbalance\b|\bsaldo\b|"
    r"(?:nominal|jumlah|nilai)(?: transaksi)?(?: yang)? (?:besar|tinggi)|bernilai (?:besar|tinggi)",
}
_NUMBER = re.compile(r"\d+(?:[.,]\d+)*")


class LLMReportPart(BaseModel):
    policy_references: list[str] = Field(default_factory=list)
    recommended_actions: list[str] = Field(default_factory=list)
    final_assessment: str


class _Citation(BaseModel):
    snippet: int
    signals: list[str]


class _Action(BaseModel):
    text: str
    signals: list[str]


class _Draft(BaseModel):
    citations: list[_Citation]
    actions: list[_Action]
    assessment: str


class ReportUnavailable(RuntimeError):
    """No usable narrative. `billed` tells whether the API answered at all."""

    def __init__(self, reason: str, *, billed: bool) -> None:
        super().__init__(reason)
        self.billed = billed


def _build_llm() -> ChatAnthropic:
    # Current models reject temperature and forced tool use, and think before
    # answering. Thinking counts toward max_tokens.
    return ChatAnthropic(
        model=settings.anthropic_model,
        api_key=settings.anthropic_api_key,
        effort="low",
        max_tokens=8192,
        timeout=40,
        max_retries=1,
    )


def _numbers(text: str) -> list[set[float]]:
    """Each number in the text, with every way its separators can be read."""
    found = []
    for token in _NUMBER.findall(text):
        readings = set()
        for candidate in (
            token.replace(",", ""),
            token.replace(".", "").replace(",", "."),
            token.replace(",", "").replace(".", ""),
        ):
            try:
                readings.add(float(candidate))
            except ValueError:
                pass
        found.append(readings)
    return found


def find_unsupported_claims(text: str, fired: set[str], source: str) -> list[str]:
    """Signals and numbers the text relies on that the input doesn't support."""
    problems = [
        f"mentions '{code}', which did not fire"
        for code, pattern in _SIGNAL_WORDS.items()
        if code not in fired and re.search(pattern, text, re.IGNORECASE)
    ]
    allowed = set().union(*_numbers(source))
    for token, readings in zip(_NUMBER.findall(text), _numbers(text)):
        if not readings & allowed:
            problems.append(f"uses the number {token}, which is not in the input")
    return problems


def summarize_without_llm(risk_result: dict, language: Language) -> str:
    reasons = "; ".join(risk_result["reasons"])
    if language == "id":
        level = {"Low": "rendah", "Medium": "sedang", "High": "tinggi"}[risk_result["risk_level"]]
        return f"Skor {risk_result['risk_score']} dari 100, risiko {level}. Sinyal yang terpicu: {reasons}."
    return (
        f"Score {risk_result['risk_score']} of 100, {risk_result['risk_level'].lower()} risk. "
        f"Signals that fired: {reasons}."
    )


def quote_policy(snippet: dict, reasons: list[str] | None = None, language: Language = "en") -> str:
    quote = f"[{snippet['source']}] {' '.join(snippet['text'].split())}"
    if not reasons:
        return quote
    label = "Sinyal yang terpicu" if language == "id" else "Signals that fired"
    return f"{quote} ({label}: {'; '.join(reasons)})"


def _ask(llm: Any, messages: list[tuple[str, str]]) -> _Draft:
    try:
        response = llm.invoke(messages)["raw"]
    except APIError as exc:
        raise ReportUnavailable(type(exc).__name__, billed=False) from exc

    stop_reason = response.response_metadata.get("stop_reason")
    if stop_reason != "end_turn":
        raise ReportUnavailable(f"stop_reason={stop_reason}", billed=True)
    content = response.content
    if not isinstance(content, str):
        # An earlier text block can hold unfinished JSON; the last one is final.
        texts = [b["text"] for b in content if isinstance(b, dict) and b.get("type") == "text"]
        content = texts[-1] if texts else ""
    try:
        return _Draft.model_validate_json(content)
    except ValidationError as exc:
        raise ReportUnavailable("response did not match the schema", billed=True) from exc


def generate_report(
    transaction: dict,
    risk_result: dict,
    policy_snippets: list[dict],
    language: Language = "en",
) -> LLMReportPart:
    signals = {s["code"]: s for s in risk_result["signals"]}
    fired = set(signals)
    not_fired = [code for code in SIGNAL_CODES if code not in fired]

    user_msg = (
        f"Transaction ID: {transaction['transaction_id']}\n"
        f"Decision: risk_score {risk_result['risk_score']} of 100, "
        f"risk_level {risk_result['risk_level']}, flagged {risk_result['flagged']}, "
        f"review_required {risk_result['review_required']}\n\n"
        "Signals that fired:\n"
        + "\n".join(f"- {s['code']}: {s['reason']}; {s['fact']}" for s in signals.values())
        + "\n\nSignals that did NOT fire: " + (", ".join(not_fired) or "none")
        + "\n\nPolicy snippets:\n"
        + ("\n".join(f"{i}. {quote_policy(s)}" for i, s in enumerate(policy_snippets, 1)) or "(none)")
    )
    language_name = {"en": "English", "id": "Bahasa Indonesia"}[language]
    system_prompt = SYSTEM_PROMPT + f"\nWrite the actions and the assessment in {language_name}."
    messages = [("system", system_prompt), ("user", user_msg)]

    llm = _build_llm().with_structured_output(_Draft, method="json_schema", include_raw=True)

    draft: _Draft | None = None
    problems: list[str] = []
    for _ in range(MAX_ATTEMPTS):
        try:
            draft = _ask(llm, messages)
        except ReportUnavailable:
            if draft is None:
                raise
            break  # Keep the first draft; its bad parts are removed below.
        problems = [
            problem
            for text in [draft.assessment, *(a.text for a in draft.actions)]
            for problem in find_unsupported_claims(text, fired, user_msg)
        ]
        if not problems:
            break
        logger.warning("report.unsupported_claims", extra={"problems": problems})
        messages = [
            ("system", system_prompt),
            ("user", user_msg + "\n\nAn earlier draft was rejected because it "
             + "; ".join(dict.fromkeys(problems)) + ". Avoid these problems."),
        ]

    def supported(text: str) -> bool:
        return not find_unsupported_claims(text, fired, user_msg)

    references: list[str] = []
    cited: set[int] = set()
    for citation in draft.citations:
        reasons = [signals[c]["reason"] for c in dict.fromkeys(citation.signals) if c in fired]
        index = citation.snippet
        if reasons and 1 <= index <= len(policy_snippets) and index not in cited:
            cited.add(index)
            references.append(quote_policy(policy_snippets[index - 1], reasons, language))

    return LLMReportPart(
        policy_references=references,
        recommended_actions=[
            a.text for a in draft.actions
            if policy_snippets and fired.intersection(a.signals) and supported(a.text)
        ],
        final_assessment=draft.assessment
        if draft.assessment.strip() and supported(draft.assessment)
        else summarize_without_llm(risk_result, language),
    )
