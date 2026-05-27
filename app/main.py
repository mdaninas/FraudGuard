from functools import lru_cache

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

from app.config import settings
from app.database.db import get_connection
from app.evaluation import evaluate_flagging
from app.tools import ml_classifier
from app.lifespan import lifespan
from app.logging_config import setup_logging
from app.middleware import request_id_middleware
from app.routers.investigations import router as investigations_router
from app.schemas.response_schema import PublicTransaction
from app.tools.risk_scoring_tool import calculate_risk_score
from app.tools.sql_tool import get_top_transactions, get_transaction_by_id

setup_logging()

app = FastAPI(
    title="FraudGuard AI",
    description="Agentic fraud investigation assistant.",
    version="0.1.0",
    openapi_tags=[
        {"name": "system", "description": "Service health & ops."},
        {"name": "transactions", "description": "Read-only transaction lookups."},
        {"name": "investigation", "description": "Agentic fraud investigation."},
        {"name": "evaluation", "description": "Offline metrics on the scoring engine."},
    ],
    lifespan=lifespan,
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

app.middleware("http")(request_id_middleware)

app.include_router(investigations_router)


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


def _check_db() -> str:
    try:
        with get_connection() as conn:
            conn.execute("SELECT 1 FROM transactions LIMIT 1").fetchone()
        return "ok"
    except Exception as exc:
        return f"error: {type(exc).__name__}"


def _check_chroma() -> str:
    try:
        from app.rag.ingest_documents import get_collection

        get_collection().count()
        return "ok"
    except Exception as exc:
        return f"error: {type(exc).__name__}"


@app.get("/health", tags=["system"])
def health(response: Response) -> dict[str, str]:
    db_status = _check_db()
    chroma_status = _check_chroma()
    overall_ok = db_status == "ok" and chroma_status == "ok"
    if not overall_ok:
        response.status_code = 503
    return {
        "status": "ok" if overall_ok else "degraded",
        "db": db_status,
        "chroma": chroma_status,
    }


@app.get(
    "/transactions/{transaction_id}",
    response_model=PublicTransaction,
    tags=["transactions"],
)
def get_transaction(transaction_id: str) -> dict:
    tx = get_transaction_by_id(transaction_id)
    if tx is None:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return tx


@app.get("/transactions/suspicious/top", tags=["transactions"])
def list_suspicious(limit: int = Query(10, ge=1, le=100)) -> list[dict]:
    rows = get_top_transactions(limit=limit)
    result = []
    for row in rows:
        row.pop("fraud_flag", None)
        result.append({**row, "risk": calculate_risk_score(row)})
    return result


@app.post("/investigate/{transaction_id}", tags=["investigation"])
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


@app.post("/evaluate", tags=["evaluation"])
def evaluate(
    threshold: int = Query(70, ge=1, le=100),
    engine: str = Query("rule", pattern="^(rule|ml)$"),
) -> dict:
    if engine == "ml" and not ml_classifier.is_trained():
        raise HTTPException(
            status_code=503,
            detail="ML model not trained. Run `python -m scripts.train_classifier`.",
        )
    return evaluate_flagging(threshold=threshold, engine=engine)  # type: ignore[arg-type]
