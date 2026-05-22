# FraudGuard

A fraud investigation tool for banking transactions. You give it a transaction
ID, it runs scoring rules, pulls the relevant policy paragraphs from internal
documents, asks Claude to write the investigation note, and returns a JSON
report.

The point of the project is the boundary between the parts: scoring stays in
Python, the LLM only writes prose.

```
Backend     Python 3.12, FastAPI, LangGraph, ChromaDB, SQLite, Claude Sonnet 4.6
Frontend    React 18, Vite, TypeScript, Tailwind v4
Tests       pytest (25), tsc --noEmit
```

## How it runs

```
POST /investigate/1000028
   │
   ▼
get_transaction   → SQLite row
score_transaction → rules engine sets risk_score, risk_level, flagged
retrieve_policy   → ChromaDB returns 3-5 matching AML/KYC/SOP snippets
generate_report   → Claude fills policy_references, actions, summary
save_log          → investigation_logs table
   │
   ▼
JSON
```

The graph is in `app/agents/fraud_agent.py`. Five nodes, fixed order, one
conditional branch when the transaction isn't found.

## Why the LLM doesn't pick the flag

I wanted a setup where the decision part of the system is reviewable line by
line. Concretely:

- `risk_score`, `risk_level`, `flagged`, `review_required` come from
  `app/tools/risk_scoring_tool.py`. Pure Python, no model, no temperature.
- `policy_references`, `recommended_actions`, `final_assessment` come from
  Claude via `with_structured_output(LLMReportPart)` in
  `app/tools/report_tool.py`. The Pydantic schema simply has no field that
  could override scoring.
- The system prompt tells the LLM to ground every claim in the provided
  policy snippets and to omit anything it cannot ground.

Same input always produces the same flag. The LLM's job is to make the report
readable.

## Risk scoring

Twelve rules, weights calibrated against the actual data after I noticed the
blueprint assumed scales that didn't match the dataset:

- `device_risk_score` and `transaction_velocity_score` are 0–100 in the
  Kaggle data, not 0–1. Threshold is `>= 75`.
- `login_attempts`, `failed_transactions_last_30d`, `geo_distance_km`,
  `account_age_days`, amount/balance ratio: percentile thresholds (p75 or
  p90).
- `anomaly_score` is the only feature meaningfully correlated with
  `fraud_flag` (~0.67). Two tiers: `>= 0.75` adds 40, `>= 0.50` adds 20.
  Other features cap at 5–15 each.

Bands stay as the brief intended: Low under 40, Medium 40–69, High 70+.

## Evaluation

On 10,000 rows at threshold 70:

```
Accuracy  0.893
Precision 0.809
Recall    0.186
F1        0.303

TN 8694   FP   55
FN 1018   TP  233
```

Precision is good. Recall is bounded because only one feature in this dataset
carries signal — the rest are essentially noise. The dataset is partially
synthetic and a rules engine cannot extract signal that isn't there.

The evaluation page in the UI has a threshold slider, so the trade-off is
visible. The next obvious step is a trained classifier on top of the same
features; the rules path stays for explainability.

## Run it

You need Python 3.12 with [uv](https://docs.astral.sh/uv/), Node 20+, and an
Anthropic API key.

```powershell
# Backend
uv sync
copy .env.example .env                       # paste ANTHROPIC_API_KEY
uv run python -m app.database.load_dataset   # 10,000 rows → SQLite
uv run python -m app.rag.ingest_documents    # markdown → ChromaDB (first run downloads ~80MB)
uv run uvicorn app.main:app --host 127.0.0.1 --port 8000

# Frontend (new terminal)
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>. Swagger is at <http://localhost:8000/docs>.

### Sample transaction IDs

| ID | What it shows |
| --- | --- |
| `1000028` | High risk, actually fraud. Full report with policy citations. |
| `1000205` | High risk, not fraud. A false positive. |
| `1000015` | Medium risk, actually fraud. Goes to review queue, not flagged. |
| `1000001` | Low risk, not fraud. Cleared. |
| `1000033` | Low risk, but actually fraud. The model misses this one. |

### With Docker

```powershell
docker compose up --build
docker compose run --rm app uv run python -m app.database.load_dataset
docker compose run --rm app uv run python -m app.rag.ingest_documents
```

`./data` and `./chroma_db` are bind-mounted so state survives container
restarts.

## API

| Method | Path | What |
| --- | --- | --- |
| `GET`  | `/health` | Liveness |
| `GET`  | `/transactions/{id}` | Raw row |
| `GET`  | `/transactions/suspicious/top?limit=N` | Top-N ranked + scored |
| `POST` | `/investigate/{id}` | Full agent run |
| `POST` | `/evaluate?threshold=70` | Precision, recall, F1, confusion matrix |

## Frontend notes

A few details worth mentioning since they're not the default React experience:

- **Theme** uses Tailwind v4 `@theme inline` with two palettes (light is the
  default). The `.dark` class on `<html>` flips CSS variables. Initial state
  is applied by an inline script in `index.html` so there's no flash.
- **i18n** is a small custom hook (`useT()`) plus a flat dictionary in
  `lib/i18n.ts`. No `i18next` dependency. English and Indonesian.
- **API state** via TanStack Query. The dev proxy in `vite.config.ts`
  forwards `/api/*` to `localhost:8000` so there's no CORS dance.
- **No component library**. Risk badges, score ring, anomaly bars, table,
  cards are all hand-built with Tailwind utilities. No shadcn, no MUI.

## Tests

```powershell
uv run pytest -v
```

25 tests, all pass in ~7 seconds. The LLM is replaced with a fake in
`tests/test_api.py` so the suite runs offline and costs nothing.

The test files cover scoring rules (8), the SQL layer with an isolated temp
DB (4), RAG with an isolated temp ChromaDB (4), the API via TestClient (6),
and evaluation (3).

## Project layout

```
app/
  agents/fraud_agent.py         LangGraph workflow
  database/                     SQLite, schema, loader
  rag/                          ChromaDB ingest + retriever
  tools/                        sql, risk_scoring, rag, report
  schemas/response_schema.py    Pydantic models
  evaluation.py                 Metrics module + CLI
  config.py                     pydantic-settings
  main.py                       FastAPI
docs/                           AML, KYC, SOP markdown
data/banking_transactions.csv   Kaggle dataset
frontend/src/                   React app
tests/                          pytest
```

## What's missing

- No auth. A real deployment needs at least JWT and role-based access
  before the `investigation_logs` table can be trusted as an audit trail.
- ChromaDB runs in-process. For anything serious, Qdrant or pgvector and a
  hosted embedding model.
- LLM output is always English even when the UI is in Indonesian. Wiring the
  language through to the system prompt is a small change I haven't done yet.
- No CI. A workflow that runs `pytest` and `tsc --noEmit` on each PR is the
  obvious gap.
- The dataset is from Kaggle and the policy markdown files are short
  paraphrases. With longer policy documents the RAG quality story changes.

## About

I'm Muhammad Dani Nasution. I built this to learn agentic AI patterns by
shipping something larger than a notebook: scoring discipline, RAG grounding,
structured LLM output, honest evaluation, and a UI that doesn't oversell what
the system can do.

[LinkedIn](https://www.linkedin.com/in/muhammad-dani-nasution) ·
[Instagram](https://www.instagram.com/danasty29)
