---
sdk: docker
app_port: 8000
---

# FraudGuard

[![CI](https://github.com/mdaninas/FraudGuard/actions/workflows/ci.yml/badge.svg)](https://github.com/mdaninas/FraudGuard/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

FraudGuard investigates bank transactions. Give it a transaction ID and it
scores the risk with readable rules, finds the internal policies that apply,
and has Claude write a short report for the analyst.

**[Try the live demo](https://huggingface.co/spaces/mdaninas1999/FraudGuard)** ·
[Baca dalam Bahasa Indonesia](README.id.md)

![An investigation report with the risk score, the signals that fired, and recommended actions](docs/images/report.svg)

## What it does

- **Investigate** a transaction and get a score, the signals behind it, policy
  quotes, recommended actions, and a summary, in English or Indonesian.
- **Watchlist** of the most suspicious transactions.
- **Evaluation** page that compares the rules with a RandomForest model at any
  threshold, on transactions neither was tuned on.
- **History** of saved reports, which survives redeploys.

## How it works

```mermaid
flowchart LR
    A[Transaction ID] --> B[Look up in SQLite]
    B --> C[Score with rules]
    C --> D[Find policies in ChromaDB]
    D --> E[Claude drafts the report]
    E --> F[Check every claim]
    F --> G[Save and show]
```

**The LLM never decides whether a transaction is fraud.** The score and the flag
come from plain Python, so the same input always gives the same decision and
each point can be traced to a line of code. Claude only explains the result, and
it is kept honest in three ways:

1. It sees only the signals that fired, not the raw values of the others.
2. Policy text is copied from the source document by code. Claude only picks
   which passage applies.
3. Numbers and signals in its text are checked against the input. Unsupported
   claims are retried once, then removed.

If Claude is unreachable, the score, signals, and policy quotes are still shown.

## Results

Measured on 2,000 held-out transactions out of 10,000:

| | Rules (score ≥ 70) | ML model (≥ 50) | `anomaly_score` ≥ 0.60 alone |
| --- | --- | --- | --- |
| Precision | 0.73 | 0.68 | 0.73 |
| Recall | 0.90 | 0.94 | 0.90 |
| F1 | 0.80 | 0.79 | 0.80 |

The last column is the honest part. In this synthetic dataset, `anomaly_score`
carries nearly all the information, so neither engine clearly beats a one-line rule on
that column. Better detection needs richer data, not a bigger model. The rules
make the decision because they perform about the same and can be read line by line.

## Tech stack

| Part | Built with |
| --- | --- |
| Backend | Python 3.12, FastAPI, LangGraph, SQLite |
| AI | Claude Sonnet 5.6, ChromaDB for policy search, scikit-learn |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, TanStack Query |
| Quality | pytest, Vitest, ESLint, GitHub Actions |
| Hosting | Docker on Hugging Face Spaces |

## Run it locally

You need [Python 3.12 with uv](https://docs.astral.sh/uv/), Node 22 or newer, and
an [Anthropic API key](https://platform.claude.com/).

```bash
git clone https://github.com/mdaninas/FraudGuard.git
cd FraudGuard
cp .env.example .env        # then set ANTHROPIC_API_KEY in .env

uv sync
uv run python -m scripts.bootstrap
uv run uvicorn app.main:app --port 8000
```

The bootstrap step loads the dataset, indexes the policies, and trains the ML
model. Its first run downloads an embedding model of about 80 MB.

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>. API documentation is at <http://localhost:8000/docs>.

<details>
<summary>Run it with Docker instead</summary>

```bash
cp .env.example .env        # then set ANTHROPIC_API_KEY in .env
docker compose run --rm bootstrap
docker compose up --build
```

Open <http://localhost:8000>.

</details>

### Transactions to try

| ID | What it shows |
| --- | --- |
| `1000028` | High risk, and really fraud |
| `1000205` | High risk, but not fraud: a false positive |
| `1000443` | Medium risk, sent for review |
| `1000001` | Low risk, cleared |
| `1000431` | Low risk, but really fraud: a miss |

## Configuration

Set these in `.env`, or as variables on the host. Only the API key is required.

| Variable | Default | Purpose |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | | Key for the Claude API |
| `ANTHROPIC_MODEL` | `claude-sonnet-5-6` | Model that writes the reports |
| `DAILY_INVESTIGATE_CAP` | `200` | Investigations allowed per day |
| `API_KEY` | empty | If set, `/investigate` requires it in `X-API-Key`. The web interface does not send it |
| `AUTO_BOOTSTRAP` | `false` | Prepare the data on first start |
| `HISTORY_DIR` | empty | Folder on persistent storage for the history |
| `CORS_ORIGINS` | local dev | Allowed origins if the frontend is hosted elsewhere |

## API

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Status of the database, policies, and history |
| `GET` | `/transactions/{id}` | One transaction |
| `GET` | `/transactions/suspicious/top?limit=10` | Most suspicious transactions |
| `POST` | `/investigate/{id}?language=en` | Run an investigation (`en` or `id`) |
| `GET` | `/investigations?limit=20` | Saved reports |
| `GET` | `/investigations/{log_id}` | One saved report |
| `POST` | `/evaluate?threshold=70&engine=rule` | Metrics (`rule` or `ml`, optional `split=full`) |

## Tests

```bash
uv run pytest
cd frontend && npm run lint && npm test && npm run build
```

Tests use a temporary database and never call Claude.

## Project structure

```
app/
  agents/       investigation workflow (LangGraph)
  tools/        risk rules, report writing and checks, ML model, SQL
  rag/          policy indexing and search
  routers/      history endpoints
  evaluation.py metrics for both engines
  main.py       FastAPI app
frontend/src/   React interface
docs/           AML, KYC, and SOP policies
data/           dataset
scripts/        data setup and model training
tests/          backend tests
```

## Deployment

Pushing to `master` runs the tests, then deploys to Hugging Face Spaces. Add
`[skip deploy]` to the commit message to skip the deploy.

<details>
<summary>Set up your own Space</summary>

1. Create a Space with the **Docker** SDK on the free CPU hardware.
2. In the Space settings, add the secret `ANTHROPIC_API_KEY` and the variable
   `AUTO_BOOTSTRAP` = `true`.
3. To keep the history across deploys, mount a private
   [storage bucket](https://huggingface.co/new-bucket) at `/data` with read-write
   access. `/health` then shows `"history": "persistent"`.
4. In the GitHub repository, add the secrets `HF_USERNAME` and `HF_TOKEN` (with
   write access), and set `HF_SPACE` in `.github/workflows/ci.yml`.

</details>

## Limitations

- The dataset is synthetic, so the results don't carry over to real transactions.
- The demo is public and has no user accounts. Don't use it with customer data.
- The daily limit is kept in memory and resets when the app restarts.
- The policy documents are short samples written for this project.

## License

The code is available under the [MIT License](LICENSE). The transaction dataset
comes from Kaggle and keeps its own terms.

## Author

Muhammad Dani Nasution ·
[LinkedIn](https://www.linkedin.com/in/muhammad-dani-nasution) ·
[Instagram](https://www.instagram.com/danasty29)
