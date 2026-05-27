"""One-time bootstrap setelah fresh deploy: load CSV ke SQLite + ingest policy ke ChromaDB
+ train ML classifier.

Idempotent — boleh dijalankan berulang kali (data akan di-replace, model dilatih ulang).

Run:
    uv run python -m scripts.bootstrap
"""

from app.database.load_dataset import load_dataset
from app.rag.ingest_documents import ingest
from scripts.train_classifier import train


def main() -> None:
    rows = load_dataset()
    chunks = ingest()
    result = train()
    m = result["metrics"]
    print(
        f"bootstrap selesai: {rows} rows, {chunks} policy chunks, "
        f"ml f1={m['f1']} recall={m['recall']} precision={m['precision']}"
    )


if __name__ == "__main__":
    main()
