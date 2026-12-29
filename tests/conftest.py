"""Run tests against temporary state, without credentials or a prior bootstrap."""

import os

import pytest

# Settings is imported during collection. Never use a developer's LLM key.
os.environ["ANTHROPIC_API_KEY"] = "dummy-key-for-tests"


@pytest.fixture(scope="session")
def seeded_database(tmp_path_factory):
    from app.config import settings
    from app.database.load_dataset import load_dataset

    db_path = tmp_path_factory.mktemp("dataset") / "test.db"
    with pytest.MonkeyPatch.context() as patch:
        patch.setattr(settings, "database_url", f"sqlite:///{db_path}")
        load_dataset()
    return db_path


@pytest.fixture(autouse=True)
def test_state(monkeypatch, seeded_database):
    from app.config import settings
    from app.evaluation import clear_caches

    monkeypatch.setattr(settings, "database_url", f"sqlite:///{seeded_database}")
    monkeypatch.setattr(settings, "api_key", "")
    monkeypatch.setattr(settings, "auto_bootstrap", False)
    monkeypatch.setattr(settings, "history_dir", None)

    def no_live_llm():
        raise AssertionError("Tests must mock the LLM; live calls are disabled")

    monkeypatch.setattr("app.tools.report_tool._build_llm", no_live_llm)
    clear_caches()
    yield
    clear_caches()
