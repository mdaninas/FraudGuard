"""LangGraph fraud investigation workflow.

Fixed flow (MVP):
    get_transaction -> score_transaction -> retrieve_policy -> generate_report -> save_log
"""

import json
from typing import Literal, TypedDict

from langgraph.graph import END, START, StateGraph

from app.database.db import get_connection
from app.tools.rag_tool import retrieve_policy_for_reasons
from app.tools.report_tool import LLMReportPart, generate_report
from app.tools.risk_scoring_tool import calculate_risk_score
from app.tools.sql_tool import get_transaction_by_id


class AgentState(TypedDict, total=False):
    transaction_id: str
    language: Literal["en", "id"]
    transaction: dict | None
    risk_result: dict
    policy_snippets: list[dict]
    report: dict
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
    return {"policy_snippets": retrieve_policy_for_reasons(reasons) if reasons else []}


def _generate_report(state: AgentState) -> AgentState:
    risk = state["risk_result"]
    snippets = state.get("policy_snippets", [])
    language = state.get("language", "en")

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
        llm_part = generate_report(
            transaction=state["transaction"],
            risk_result=risk,
            policy_snippets=snippets,
            language=language,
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
    }
    return {"report": report}


def _save_log(state: AgentState) -> AgentState:
    r = state["report"]
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO investigation_logs
                (transaction_id, risk_score, risk_level, flagged, review_required,
                 suspicious_factors, policy_references, recommended_actions, final_assessment)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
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
            ),
        )
    return {}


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
