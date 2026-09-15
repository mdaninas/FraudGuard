"""Tests for the policy RAG layer."""

from pathlib import Path

import pytest

from app.config import settings


@pytest.fixture
def isolated_chroma(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    from app.rag.ingest_documents import get_client, get_collection

    get_collection.cache_clear()
    get_client.cache_clear()
    monkeypatch.setattr(settings, "chroma_persist_dir", tmp_path / "chroma")
    yield
    get_collection.cache_clear()
    get_client.cache_clear()


def test_ingest_indexes_all_policy_files(isolated_chroma) -> None:
    from app.rag.ingest_documents import get_collection, ingest

    chunk_count = ingest()
    assert chunk_count >= 3
    sources = {m["source"] for m in get_collection().get()["metadatas"]}
    assert sources == {"AML Policy", "KYC Guideline", "Fraud Investigation SOP"}


def test_retriever_finds_kyc_for_suspicious_ip_query(isolated_chroma) -> None:
    from app.rag.ingest_documents import ingest
    from app.rag.retriever import retrieve_policy_context

    ingest()
    snippets = retrieve_policy_context("suspicious IP address verification", k=3)
    assert snippets
    assert any(s["source"] == "KYC Guideline" for s in snippets)


def test_rag_tool_deduplicates_across_reasons(isolated_chroma) -> None:
    from app.rag.ingest_documents import ingest
    from app.tools.rag_tool import retrieve_policy_for_reasons

    ingest()
    snippets = retrieve_policy_for_reasons(
        ["Suspicious IP detected", "Suspicious IP detected"],
        k_per_reason=2,
    )
    seen = set()
    for s in snippets:
        key = (s["source"], s["text"])
        assert key not in seen
        seen.add(key)


def test_rag_tool_returns_empty_for_no_reasons(isolated_chroma) -> None:
    from app.tools.rag_tool import retrieve_policy_for_reasons

    assert retrieve_policy_for_reasons([]) == []
