"""Load the banking_transactions.csv into the `transactions` SQLite table.

Run:
    uv run python -m app.database.load_dataset
"""

import pandas as pd

from app.config import PROJECT_ROOT
from app.database.db import get_connection, init_db

CSV_PATH = PROJECT_ROOT / "data" / "banking_transactions.csv"


def load_dataset() -> int:
    init_db()
    df = pd.read_csv(CSV_PATH)

    if df["fraud_flag"].dtype == object:
        df["fraud_flag"] = df["fraud_flag"].astype(str).str.strip().str.upper().map({"TRUE": 1, "FALSE": 0})

    df["transaction_id"] = df["transaction_id"].astype(str)

    with get_connection() as conn:
        conn.execute("DELETE FROM transactions")
        columns = ", ".join(df.columns)
        placeholders = ", ".join(["?"] * len(df.columns))
        stmt = f"INSERT INTO transactions ({columns}) VALUES ({placeholders})"
        conn.executemany(stmt, df.values.tolist())

    return len(df)


if __name__ == "__main__":
    n = load_dataset()
    print(f"Loaded {n} rows into the transactions table.")
