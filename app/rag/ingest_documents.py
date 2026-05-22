"""Ingest AML/KYC/Fraud SOP policy markdown files into ChromaDB.

Run:
    uv run python -m app.rag.ingest_documents

Re-running is idempotent (existing chunks for the collection are wiped first).
"""

import re
from functools import lru_cache

import chromadb
from chromadb.config import Settings as ChromaSettings
from chromadb.utils import embedding_functions

from app.config import PROJECT_ROOT, settings

DOCS_DIR = PROJECT_ROOT / "docs"
COLLECTION_NAME = "fraudguard_policies"

_SOURCE_LABELS = {
    "AML_policy": "AML Policy",
    "KYC_guideline": "KYC Guideline",
    "fraud_investigation_SOP": "Fraud Investigation SOP",
}


def _chunk_markdown(text: str) -> list[str]:
    chunks: list[str] = []
    for block in re.split(r"\n\s*\n", text):
        block = block.strip()
        if not block:
            continue
        if block.startswith("#") and "\n" not in block:
            continue
        chunks.append(block)
    return chunks


@lru_cache(maxsize=1)
def get_client() -> chromadb.api.ClientAPI:
    settings.chroma_persist_dir.mkdir(parents=True, exist_ok=True)
    return chromadb.PersistentClient(
        path=str(settings.chroma_persist_dir),
        settings=ChromaSettings(anonymized_telemetry=False),
    )


@lru_cache(maxsize=1)
def get_collection() -> chromadb.api.models.Collection.Collection:
    client = get_client()
    ef = embedding_functions.DefaultEmbeddingFunction()
    return client.get_or_create_collection(name=COLLECTION_NAME, embedding_function=ef)


def ingest() -> int:
    collection = get_collection()

    existing = collection.get()
    if existing["ids"]:
        collection.delete(ids=existing["ids"])

    documents: list[str] = []
    metadatas: list[dict] = []
    ids: list[str] = []
    for md_file in sorted(DOCS_DIR.glob("*.md")):
        source_label = _SOURCE_LABELS.get(md_file.stem, md_file.stem)
        for i, chunk in enumerate(_chunk_markdown(md_file.read_text(encoding="utf-8"))):
            ids.append(f"{md_file.stem}_{i}")
            documents.append(chunk)
            metadatas.append({"source": source_label, "chunk_index": i})

    if documents:
        collection.add(documents=documents, metadatas=metadatas, ids=ids)
    return len(documents)


if __name__ == "__main__":
    n = ingest()
    print(f"Ingested {n} policy chunks into ChromaDB at {settings.chroma_persist_dir}")
