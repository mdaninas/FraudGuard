import json

import pytest

from app import history_store
from app.config import settings
from app.database.db import get_connection, init_db
from app.tools.sql_tool import get_investigation_by_id, get_recent_investigations


def _new_database(path, monkeypatch):
    monkeypatch.setattr(settings, "database_url", f"sqlite:///{path}")
    init_db()
    with get_connection() as conn:
        conn.execute("INSERT INTO transactions (transaction_id, transaction_amount) VALUES ('T1', 5)")


def _investigate(text):
    with get_connection() as conn:
        log_id = conn.execute(
            "INSERT INTO investigation_logs (transaction_id, risk_score, risk_level, flagged, "
            "review_required, suspicious_factors, final_assessment) "
            "VALUES ('T1', 80, 'High', 1, 1, '[\"Sinyal\"]', ?)",
            (text,),
        ).lastrowid
    history_store.save(log_id)
    return log_id


@pytest.fixture
def storage(tmp_path, monkeypatch):
    mount = tmp_path / "mount"
    mount.mkdir()
    monkeypatch.setattr(settings, "history_dir", mount / "investigations")
    monkeypatch.setattr(history_store, "_last_write_failed", False)
    _new_database(tmp_path / "first.db", monkeypatch)
    return mount / "investigations"


def test_history_survives_a_new_container(storage, tmp_path, monkeypatch):
    _investigate("Pertama")
    second = _investigate("Kedua · é")
    before = get_investigation_by_id(second)

    _new_database(tmp_path / "second.db", monkeypatch)
    assert history_store.restore() == 2
    assert get_investigation_by_id(second) == before
    assert history_store.restore() == 0  # A plain restart adds nothing.
    assert _investigate("Ketiga") == second + 1
    assert history_store.status() == "persistent"


def test_reports_with_the_same_number_are_both_kept(storage, tmp_path, monkeypatch):
    _investigate("Lama")
    _new_database(tmp_path / "second.db", monkeypatch)
    with get_connection() as conn:
        conn.execute("INSERT INTO transactions (transaction_id, transaction_amount) VALUES ('T2', 5)")
    row = json.loads(next(storage.glob("*.json")).read_text(encoding="utf-8"))
    (storage / "00000001-other.json").write_text(json.dumps({**row, "transaction_id": "T2"}))
    assert history_store.restore() == 2
    assert {r["transaction_id"] for r in get_recent_investigations()} == {"T1", "T2"}


def test_bad_files_do_not_block_the_rest(storage, tmp_path, monkeypatch):
    _investigate("Baik")
    row = json.loads(next(storage.glob("*.json")).read_text(encoding="utf-8"))
    (storage / "broken.json").write_text("{")
    (storage / "partial.json").write_text("{}")
    (storage / "00000009-gone.json").write_text(json.dumps({**row, "id": 9, "transaction_id": "GONE"}))
    _new_database(tmp_path / "second.db", monkeypatch)
    assert history_store.restore() == 1


def test_without_mounted_storage_nothing_is_written(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "history_dir", tmp_path / "missing" / "investigations")
    _new_database(tmp_path / "first.db", monkeypatch)
    _investigate("Sementara")
    assert history_store.status() == "temporary"
    assert history_store.restore() == 0
    assert not (tmp_path / "missing").exists()


def test_failed_write_is_reported_not_raised(storage, monkeypatch):
    storage.write_text("a file where the folder should be")
    _investigate("Tetap tersimpan di SQLite")
    assert history_store.status() == "error"
    assert len(get_recent_investigations()) == 1
