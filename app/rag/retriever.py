"""Retrieve policy snippets from ChromaDB."""

from app.rag.ingest_documents import get_collection


def retrieve_policy_context(query: str, k: int = 3) -> list[dict]:
    collection = get_collection()
    results = collection.query(query_texts=[query], n_results=k)
    docs = (results.get("documents") or [[]])[0]
    metas = (results.get("metadatas") or [[]])[0]
    return [
        {"text": doc, "source": (meta or {}).get("source", "unknown")}
        for doc, meta in zip(docs, metas)
    ]
