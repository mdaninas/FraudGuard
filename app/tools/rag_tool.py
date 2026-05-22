"""RAG tool: fetch policy context relevant to a list of risk reasons."""

from app.rag.retriever import retrieve_policy_context


def retrieve_policy_for_reasons(reasons: list[str], k_per_reason: int = 2) -> list[dict]:
    if not reasons:
        return []

    seen: set[tuple[str, str]] = set()
    aggregated: list[dict] = []
    for reason in reasons:
        for snippet in retrieve_policy_context(reason, k=k_per_reason):
            key = (snippet["source"], snippet["text"])
            if key in seen:
                continue
            seen.add(key)
            aggregated.append(snippet)
    return aggregated
