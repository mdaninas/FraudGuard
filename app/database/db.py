import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

from app.config import settings

SCHEMA_PATH = Path(__file__).resolve().parent / "schema.sql"


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    settings.sqlite_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(settings.sqlite_path)
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    with get_connection() as conn:
        conn.executescript(SCHEMA_PATH.read_text(encoding="utf-8"))
    upgrade_db()


def upgrade_db() -> None:
    """Add columns that databases created by an older version don't have yet."""
    with get_connection() as conn:
        columns = {row["name"] for row in conn.execute("PRAGMA table_info(investigation_logs)")}
        if columns and "narrative_available" not in columns:
            conn.execute(
                "ALTER TABLE investigation_logs "
                "ADD COLUMN narrative_available INTEGER NOT NULL DEFAULT 1"
            )
