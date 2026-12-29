"""LangGraph fraud investigation workflow.

Fixed flow (MVP):
    get_transaction -> score_transaction -> retrieve_policy -> generate_report -> save_log
"""

import json
import logging
import sqlite3
from typing import Literal, TypedDict

from langgraph.graph import END, START, StateGraph

from app import history_store
from app.database.db import get_connection
from app.tools.rag_tool import retrieve_policy_for_reasons
from app.tools.report_tool import (
    LLMReportPart,
    ReportUnavailable,
    generate_report,
    quote_policy,
    summarize_without_llm,
)
from app.tools.risk_scoring_tool import calculate_risk_score
from app.tools.sql_tool import get_transaction_by_id


logger = logging.getLogger("fraudguard")


class AgentState(TypedDict, total=False):
    transaction_id: str
    language: Literal["en", "id"]
    transaction: dict | None
    risk_result: dict
    policy_snippets: list[dict]
    report: dict
    llm_unreachable: bool
    error: str


def _get_transaction(state: AgentState) -> AgentState:
    tx = get_transaction_by_id(state["transaction_id"])
    if tx is None:
        return {"transaction": None, "error": "Transaction not found"}
    return {"transaction": tx}


def _branch_after_lookup(state: AgentState) -> Literal["score_transaction", "__end__"]:
    return "__end__" if state.get("transaction") is None else "score_transaction"


def _score_transaction(state: AgentState) -> AgentState:
    return {"risk_result": calculate_risk_score(state["transaction"])}


def _retrieve_policy(state: AgentState) -> AgentState:
    reasons = state.get("risk_result", {}).get("reasons", [])
    try:
        return {"policy_snippets": retrieve_policy_for_reasons(reasons) if reasons else []}
    except Exception:
        # Policy quotes are supporting material; the decision stands without them.
        logger.exception("policy.unavailable")
        return {"policy_snippets": []}


def _generate_report(state: AgentState) -> AgentState:
    risk = state["risk_result"]
    snippets = state.get("policy_snippets", [])
    language = state.get("language", "en")

    narrative_available = True
    llm_unreachable = False

    if not risk["reasons"]:
        llm_part = LLMReportPart(
            policy_references=[],
            recommended_actions=[],
            final_assessment=(
                "Tidak ada sinyal risiko terdeteksi; transaksi lolos pemeriksaan rutin."
                if language == "id"
                else "No risk signals detected; routine clearance."
            ),
        )
    else:
        try:
            llm_part = generate_report(
                transaction=state["transaction"],
                risk_result=risk,
                policy_snippets=snippets,
                language=language,
            )
        except ReportUnavailable as exc:
            # The decision doesn't depend on the LLM, so still deliver it.
            logger.error("report.unavailable", extra={"reason": str(exc)})
            narrative_available = False
            llm_unreachable = not exc.billed
            llm_part = LLMReportPart(
                policy_references=[quote_policy(s) for s in snippets],
                final_assessment=summarize_without_llm(risk, language),
            )

    report = {
        "transaction_id": state["transaction_id"],
        "risk_score": risk["risk_score"],
        "risk_level": risk["risk_level"],
        "flagged": risk["flagged"],
        "review_required": risk["review_required"],
        "flagged_by": risk["flagged_by"],
        "suspicious_factors": risk["reasons"],
        "policy_references": list(llm_part.policy_references),
        "recommended_actions": list(llm_part.recommended_actions),
        "final_assessment": llm_part.final_assessment,
        "narrative_available": narrative_available,
        "saved": True,
    }
    return {"report": report, "llm_unreachable": llm_unreachable}


def _save_log(state: AgentState) -> AgentState:
    try:
        log_id = _insert_log(state["report"])
    except sqlite3.Error:
        # The report is finished and paid for: return it even if it can't be stored.
        logger.exception("report.save_failed")
        return {"report": {**state["report"], "saved": False}}
    history_store.save(log_id)
    return {}


def _insert_log(r: dict) -> int:
    with get_connection() as conn:
        return conn.execute(
            """
            INSERT INTO investigation_logs
                (transaction_id, risk_score, risk_level, flagged, review_required,
                 suspicious_factors, policy_references, recommended_actions, final_assessment,
                 narrative_available)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                r["transaction_id"],
                r["risk_score"],
                r["risk_level"],
                int(r["flagged"]),
                int(r["review_required"]),
                json.dumps(r["suspicious_factors"]),
                json.dumps(r["policy_references"]),
                json.dumps(r["recommended_actions"]),
                r["final_assessment"],
                int(r["narrative_available"]),
            ),
        ).lastrowid


def build_fraud_agent():
    graph = StateGraph(AgentState)
    graph.add_node("get_transaction", _get_transaction)
    graph.add_node("score_transaction", _score_transaction)
    graph.add_node("retrieve_policy", _retrieve_policy)
    graph.add_node("generate_report", _generate_report)
    graph.add_node("save_log", _save_log)

    graph.add_edge(START, "get_transaction")
    graph.add_conditional_edges("get_transaction", _branch_after_lookup)
    graph.add_edge("score_transaction", "retrieve_policy")
    graph.add_edge("retrieve_policy", "generate_report")
    graph.add_edge("generate_report", "save_log")
    graph.add_edge("save_log", END)
    return graph.compile()
