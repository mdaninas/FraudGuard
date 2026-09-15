"""Load the banking_transactions.csv into the `transactions` SQLite table.

Run:
    uv run python -m app.database.load_dataset
"""

from pathlib import Path

import pandas as pd

from app.config import PROJECT_ROOT
from app.database.db import get_connection, init_db


def _resolve_csv_path() -> Path:
    """Return the dataset CSV path.

    Falls back to seed/ when data/ is overlaid by an empty persistent volume
    (deployment scenario). Local dev hits the primary path.
    """
    primary = PROJECT_ROOT / "data" / "banking_transactions.csv"
    if primary.exists():
        return primary
    seed = PROJECT_ROOT / "seed" / "banking_transactions.csv"
    if seed.exists():
        return seed
    raise FileNotFoundError(
        "banking_transactions.csv tidak ditemukan di data/ maupun seed/. "
        "Untuk lokal: pastikan dataset Kaggle ada di data/. "
        "Untuk Docker: pastikan COPY data/banking_transactions.csv di Dockerfile."
    )


def load_dataset() -> int:
    init_db()
    df = pd.read_csv(_resolve_csv_path())

    if df["fraud_flag"].dtype == object:
        df["fraud_flag"] = df["fraud_flag"].astype(str).str.strip().str.upper().map({"TRUE": 1, "FALSE": 0})

    df["transaction_id"] = df["transaction_id"].astype(str)

    with get_connection() as conn:
        columns = ", ".join(df.columns)
        placeholders = ", ".join(["?"] * len(df.columns))
        updates = ", ".join(
            f"{col} = excluded.{col}" for col in df.columns if col != "transaction_id"
        )
        # Keep existing rows referenced by investigation logs. Replacing or
        # deleting them breaks foreign keys once an investigation is saved.
        stmt = (
            f"INSERT INTO transactions ({columns}) VALUES ({placeholders}) "
            f"ON CONFLICT(transaction_id) DO UPDATE SET {updates}"
        )
        conn.executemany(stmt, df.values.tolist())

    from app.evaluation import clear_caches

    clear_caches()
    return len(df)


if __name__ == "__main__":
    n = load_dataset()
    print(f"Loaded {n} rows into the transactions table.")
