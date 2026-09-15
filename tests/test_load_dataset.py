from app.config import settings
from app.database.db import get_connection
from app.database.load_dataset import load_dataset


def test_reload_preserves_history_and_clears_cached_scores(tmp_path, monkeypatch):
    from app.evaluation import _scored_rule

    monkeypatch.setattr(settings, "database_url", f"sqlite:///{tmp_path / 'reload.db'}")
    assert load_dataset() == 10_000
    with get_connection() as conn:
        conn.execute(
            "INSERT INTO investigation_logs "
            "(transaction_id, risk_score, risk_level, flagged, review_required, final_assessment) "
            "VALUES ('1000001', 0, 'Low', 0, 0, 'Original assessment')"
        )
        conn.execute("UPDATE transactions SET transaction_amount = -1 WHERE transaction_id = '1000001'")
    _scored_rule()
    assert _scored_rule.cache_info().currsize == 1
    assert load_dataset() == 10_000
    assert _scored_rule.cache_info().currsize == 0
    with get_connection() as conn:
        assert conn.execute("SELECT COUNT(*) FROM transactions").fetchone()[0] == 10_000
        assert conn.execute("SELECT final_assessment FROM investigation_logs").fetchone()[0] == "Original assessment"
        assert conn.execute("SELECT transaction_amount FROM transactions WHERE transaction_id = '1000001'").fetchone()[0] >= 0
