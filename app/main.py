from functools import lru_cache

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from app.evaluation import evaluate_flagging
from app.tools.risk_scoring_tool import calculate_risk_score
from app.tools.sql_tool import get_top_transactions, get_transaction_by_id

app = FastAPI(
    title="FraudGuard AI",
    description="Agentic fraud investigation assistant.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@lru_cache(maxsize=1)
def _get_agent():
    from app.agents.fraud_agent import build_fraud_agent

    return build_fraud_agent()


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/transactions/{transaction_id}")
def get_transaction(transaction_id: str) -> dict:
    tx = get_transaction_by_id(transaction_id)
    if tx is None:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return tx


@app.get("/transactions/suspicious/top")
def list_suspicious(limit: int = Query(10, ge=1, le=100)) -> list[dict]:
    rows = get_top_transactions(limit=limit)
    return [{**row, "risk": calculate_risk_score(row)} for row in rows]


@app.post("/investigate/{transaction_id}")
def investigate(transaction_id: str) -> dict:
    agent = _get_agent()
    final_state = agent.invoke({"transaction_id": transaction_id})
    if final_state.get("error"):
        raise HTTPException(status_code=404, detail=final_state["error"])
    return final_state["report"]


@app.post("/evaluate")
def evaluate(threshold: int = Query(70, ge=1, le=100)) -> dict:
    return evaluate_flagging(threshold=threshold)
