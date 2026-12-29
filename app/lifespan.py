"""FastAPI lifespan hook.

Berisi startup logic, termasuk auto-bootstrap opsional untuk fresh deploy
(ketika container baru pertama kali start dengan empty persistent volume).
"""

import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.config import settings

logger = logging.getLogger("fraudguard")


def _needs_bootstrap() -> list[str]:
    """Detect missing state components. Returns list of reasons (empty if all OK)."""
    reasons: list[str] = []

    # SQLite — table exists & populated?
    try:
        from app.database.db import get_connection

        with get_connection() as conn:
            row = conn.execute("SELECT COUNT(*) FROM transactions").fetchone()
            if not row or row[0] == 0:
                reasons.append("tabel transactions kosong")
    except Exception:
        reasons.append("SQLite belum di-init")

    # ChromaDB — collection ada & ada docs?
    try:
        from app.rag.ingest_documents import get_collection

        if get_collection().count() == 0:
            reasons.append("ChromaDB kosong")
    except Exception:
        reasons.append("ChromaDB belum di-init")

    # ML model — file ada?
    try:
        from app.tools.ml_classifier import MODEL_PATH

        if not MODEL_PATH.exists():
            reasons.append("ML model belum di-train")
    except Exception:
        reasons.append("ML model module gagal di-load")

    return reasons


def _run_bootstrap_sync() -> None:
    """Synchronous bootstrap entrypoint. Import di dalam supaya tidak slow startup."""
    from scripts.bootstrap import main

    main()


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("FraudGuard starting up")

    from app.database.db import upgrade_db

    upgrade_db()

    if settings.auto_bootstrap:
        reasons = _needs_bootstrap()
        if reasons:
            logger.warning(
                "Auto-bootstrap diperlukan (%s). Menjalankan scripts.bootstrap "
                "— estimasi 20-40 detik.",
                ", ".join(reasons),
            )
            try:
                await asyncio.to_thread(_run_bootstrap_sync)
                logger.info("Auto-bootstrap selesai")
            except Exception as exc:
                logger.error(
                    "Auto-bootstrap gagal: %s. App tetap start, tetapi /investigate "
                    "dan /evaluate akan return 503 sampai bootstrap berhasil.",
                    exc,
                )
        else:
            logger.info("State lengkap, skip auto-bootstrap")
    else:
        logger.info("auto_bootstrap=False, lewati pengecekan state")

    # After bootstrap: restored reports refer to rows in the transactions table.
    from app import history_store

    try:
        restored = await asyncio.to_thread(history_store.restore)
        logger.info("history.restored", extra={"count": restored, "storage": history_store.status()})
    except Exception:
        logger.exception("history.restore_failed")

    yield
    logger.info("FraudGuard shutting down")
    # FastAPI's lifespan automatically drains in-flight requests
    # before yielding control back here.
