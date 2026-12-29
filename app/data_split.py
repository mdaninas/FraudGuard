"""The one train/test split shared by training, calibration and evaluation."""

from sklearn.model_selection import train_test_split

TEST_SIZE = 0.2
RANDOM_STATE = 42

# Row order decides the split, so every reader must use this query.
ORDERED_ROWS_SQL = "SELECT * FROM transactions ORDER BY transaction_id"


def split_indices(labels) -> tuple[list[int], list[int]]:
    """Return (train, test) row positions, stratified by the fraud label."""
    return train_test_split(
        list(range(len(labels))),
        test_size=TEST_SIZE,
        random_state=RANDOM_STATE,
        stratify=labels,
    )
