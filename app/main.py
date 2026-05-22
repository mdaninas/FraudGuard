from functools import lru_cache

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

from app.config import settings
from app.evaluation import evaluate_flagging
from app.schemas.response_schema import PublicTransaction
from app.tools.risk_scoring_tool import calculate_risk_score
from app.tools.sql_tool import get_top_transactions, get_transaction_by_id

app = FastAPI(
    title="FraudGuard AI",
    description="Agentic fraud investigation assistant.",
    version="0.1.0",
)

limiter = Limiter(key_func=get_remote_address)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def require_api_key(x_api_key: str | None = Header(None)) -> None:
    if not settings.api_key:
        return None
    if x_api_key != settings.api_key:
        raise HTTPException(status_code=401, detail="Invalid or missing API key")
    return None


@lru_cache(maxsize=1)
def _get_agent():
    from app.agents.fraud_agent import build_fraud_agent

    return build_fraud_agent()


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/transactions/{transaction_id}", response_model=PublicTransaction)
def get_transaction(transaction_id: str) -> dict:
    tx = get_transaction_by_id(transaction_id)
    if tx is None:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return tx


@app.get("/transactions/suspicious/top")
def list_suspicious(limit: int = Query(10, ge=1, le=100)) -> list[dict]:
    rows = get_top_transactions(limit=limit)
    result = []
    for row in rows:
        row.pop("fraud_flag", None)
        result.append({**row, "risk": calculate_risk_score(row)})
    return result


@app.post("/investigate/{transaction_id}")
@limiter.limit("10/minute")
def investigate(
    request: Request,
    transaction_id: str,
    _: None = Depends(require_api_key),
) -> dict:
    agent = _get_agent()
    final_state = agent.invoke({"transaction_id": transaction_id})
    if final_state.get("error"):
        raise HTTPException(status_code=404, detail=final_state["error"])
    return final_state["report"]


@app.post("/evaluate")
def evaluate(threshold: int = Query(70, ge=1, le=100)) -> dict:
    return evaluate_flagging(threshold=threshold)
