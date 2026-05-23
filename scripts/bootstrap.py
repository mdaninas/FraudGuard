"""One-time bootstrap setelah fresh deploy: load CSV ke SQLite + ingest policy ke ChromaDB.

Idempotent — boleh dijalankan berulang kali (data akan di-replace).

Run:
    uv run python -m scripts.bootstrap
"""

from app.database.load_dataset import load_dataset
from app.rag.ingest_documents import ingest


def main() -> None:
    rows = load_dataset()
    chunks = ingest()
    print(f"bootstrap selesai: {rows} rows, {chunks} policy chunks")


if __name__ == "__main__":
    main()
