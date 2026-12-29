"""Keep investigation history when the container, and its SQLite file, is replaced.

Each investigation is also written as one JSON file under HISTORY_DIR, normally a
mounted Hugging Face Storage Bucket. SQLite itself can't live there: a mounted
bucket suits whole files written once, not a database that is edited in place.
On startup the files are loaded back into SQLite.
"""

import json
import logging
import sqlite3
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from app.config import settings
from app.database.db import get_connection

logger = logging.getLogger("fraudguard")

_COLUMNS = (
    "id",
    "transaction_id",
    "risk_score",
    "risk_level",
    "flagged",
    "review_required",
    "suspicious_factors",
    "policy_references",
    "recommended_actions",
    "final_assessment",
    "narrative_available",
    "created_at",
)
_INSERT = (
    f"INSERT INTO investigation_logs ({', '.join(_COLUMNS)}) "
    f"VALUES ({', '.join('?' * len(_COLUMNS))})"
)

_last_write_failed = False


def _directory() -> Path | None:
    """The history folder, or None when no storage is mounted there."""
    directory = settings.history_dir
    return directory if directory and directory.parent.is_dir() else None


def status() -> str:
    if _directory() is None:
        return "temporary"
    return "error" if _last_write_failed else "persistent"


def save(log_id: int) -> None:
    """Copy one saved investigation to storage. Never fails the investigation."""
    global _last_write_failed
    directory = _directory()
    if directory is None:
        return
    try:
        with get_connection() as conn:
            row = conn.execute(
                f"SELECT {', '.join(_COLUMNS)} FROM investigation_logs WHERE id = ?", (log_id,)
            ).fetchone()
        directory.mkdir(exist_ok=True)
        # The random part keeps two overlapping containers from sharing a name.
        path = directory / f"{log_id:08d}-{uuid.uuid4().hex[:8]}.json"
        path.write_text(json.dumps(dict(row), ensure_ascii=False), encoding="utf-8")
        _last_write_failed = False
    except Exception:
        _last_write_failed = True
        logger.exception("history.save_failed", extra={"log_id": log_id})


def _read(path: Path) -> dict | None:
    try:
        row = json.loads(path.read_text(encoding="utf-8"))
        return {column: row[column] for column in _COLUMNS}
    except (OSError, ValueError, KeyError, TypeError):
        logger.warning("history.unreadable_file", extra={"file": path.name})
        return None


def restore() -> int:
    """Load stored investigations that SQLite doesn't have. Returns how many."""
    directory = _directory()
    if directory is None or not directory.is_dir():
        return 0
    with ThreadPoolExecutor(max_workers=16) as pool:
        rows = [row for row in pool.map(_read, sorted(directory.glob("*.json"))) if row]

    restored = 0
    with get_connection() as conn:
        known = {
            row["id"]: (row["transaction_id"], row["created_at"])
            for row in conn.execute("SELECT id, transaction_id, created_at FROM investigation_logs")
        }
        clashes = []
        for row in rows:
            if row["id"] not in known:
                restored += _insert(conn, row)
                known[row["id"]] = (row["transaction_id"], row["created_at"])
            elif known[row["id"]] != (row["transaction_id"], row["created_at"]):
                clashes.append(row)
        # Two containers used the same number during a deploy: keep both reports.
        for row in clashes:
            restored += _insert(conn, {**row, "id": None})
    return restored


def _insert(conn: sqlite3.Connection, row: dict) -> int:
    try:
        conn.execute(_INSERT, [row[column] for column in _COLUMNS])
        return 1
    except sqlite3.IntegrityError:
        # For example, its transaction is no longer in the dataset.
        logger.warning("history.skipped", extra={"transaction_id": row["transaction_id"]})
        return 0
