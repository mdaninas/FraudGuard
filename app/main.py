import secrets
import sqlite3
import threading
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path
from typing import Literal

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

from app import history_store
from app.config import settings
from app.database.db import get_connection
from app.evaluation import DatasetNotLoaded, evaluate_flagging
from app.frontend import mount_frontend
from app.tools import ml_classifier
from app.lifespan import lifespan
from app.logging_config import logger, setup_logging
from app.middleware import request_id_middleware, security_headers_middleware
from app.routers.investigations import router as investigations_router
from app.schemas.response_schema import InvestigationReport, PublicTransaction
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

app.middleware("http")(security_headers_middleware)
app.middleware("http")(request_id_middleware)


@app.exception_handler(sqlite3.OperationalError)
@app.exception_handler(DatasetNotLoaded)
def database_not_ready(request: Request, exc: Exception) -> JSONResponse:
    logger.error("database.not_ready", extra={"path": request.url.path, "reason": str(exc)})
    return JSONResponse(
        status_code=503, content={"detail": "The database is not ready. Try again shortly."}
    )


@app.exception_handler(ml_classifier.MLModelNotTrained)
def model_not_ready(request: Request, exc: Exception) -> JSONResponse:
    logger.error("model.not_ready", extra={"reason": str(exc)})
    return JSONResponse(
        status_code=503,
        content={"detail": "ML model not trained. Run `python -m scripts.train_classifier`."},
    )

app.include_router(investigations_router)


def require_api_key(x_api_key: str | None = Header(None)) -> None:
    if not settings.api_key:
        return None
    if not secrets.compare_digest((x_api_key or "").encode(), settings.api_key.encode()):
        raise HTTPException(status_code=401, detail="Invalid or missing API key")
    return None


class _DailyInvestigateCap:
    """In-memory daily call counter untuk /investigate.

    Reset otomatis tiap UTC day. Per-process state (single uvicorn worker assumed
    untuk free tier deploy). Thread-safe untuk multi-thread di dalam 1 worker.
    """

    def __init__(self, cap_per_day: int) -> None:
        self._cap = cap_per_day
        self._lock = threading.Lock()
        self._date = datetime.now(timezone.utc).date()
        self._count = 0

    def check_and_increment(self) -> tuple[bool, int, int]:
        with self._lock:
            today = datetime.now(timezone.utc).date()
            if today != self._date:
                self._date = today
                self._count = 0
            if self._count >= self._cap:
                return False, self._count, self._cap
            self._count += 1
            return True, self._count, self._cap

    def refund(self) -> None:
        with self._lock:
            self._count = max(0, self._count - 1)


_cost_cap = _DailyInvestigateCap(cap_per_day=settings.daily_investigate_cap)


@lru_cache(maxsize=1)
def _get_agent():
    from app.agents.fraud_agent import build_fraud_agent

    return build_fraud_agent()


def _check_db() -> str:
    try:
        with get_connection() as conn:
            row = conn.execute("SELECT 1 FROM transactions LIMIT 1").fetchone()
        return "ok" if row else "empty"
    except Exception as exc:
        return f"error: {type(exc).__name__}"


def _check_chroma() -> str:
    try:
        from app.rag.ingest_documents import get_collection

        return "ok" if get_collection().count() else "empty"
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
        "history": history_store.status(),
    }


@app.get(
    "/transactions/{transaction_id}",
    response_model=PublicTransaction,
    tags=["transactions"],
)
def get_transaction(transaction_id: str) -> dict:
    tx = get_transaction_by_id(transaction_id.strip())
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


@app.post("/investigate/{transaction_id}", response_model=InvestigationReport, tags=["investigation"])
@limiter.limit("10/minute")
def investigate(
    request: Request,
    transaction_id: str,
    language: Literal["en", "id"] = Query("en"),
    _: None = Depends(require_api_key),
) -> dict:
    transaction_id = transaction_id.strip()
    if get_transaction_by_id(transaction_id) is None:
        raise HTTPException(status_code=404, detail="Transaction not found")
    ok, used, cap = _cost_cap.check_and_increment()
    if not ok:
        raise HTTPException(
            status_code=429,
            detail=(
                f"Daily investigation limit reached ({used}/{cap}). "
                "It resets at 00:00 UTC."
            ),
        )
    agent = _get_agent()
    final_state = agent.invoke({"transaction_id": transaction_id, "language": language})
    if final_state.get("llm_unreachable"):
        _cost_cap.refund()
    if final_state.get("error"):
        raise HTTPException(status_code=404, detail=final_state["error"])
    return final_state["report"]


@app.post("/evaluate", tags=["evaluation"])
@limiter.limit("120/minute")
def evaluate(
    request: Request,
    threshold: int = Query(70, ge=1, le=100),
    engine: Literal["rule", "ml"] = Query("rule"),
    split: Literal["test", "full"] = Query("test"),
) -> dict:
    return evaluate_flagging(threshold=threshold, engine=engine, split=split)


# --- Frontend serving (single-container production mode, mis. HF Spaces) ---
#
# Saat frontend/dist/ tersedia (di-build oleh Dockerfile stage 1), FastAPI
# serve aset Vite di /assets/* dan fallback ke index.html untuk path lain.
# React Router handle client-side routing dari sana.
#
# Catch-all GET tidak konflik dengan POST routes (/investigate, /evaluate)
# karena Starlette match per-method. GET routes backend (/health, /transactions/*,
# /investigations) sudah terdaftar lebih dulu, jadi tetap menang.
#
# Saat dev (frontend run via `npm run dev` di port lain), block ini skip.
_FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"
mount_frontend(app, _FRONTEND_DIST)
