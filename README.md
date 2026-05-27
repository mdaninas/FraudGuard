# FraudGuard

> [Bahasa Indonesia](#-bahasa-indonesia) · [English](#-english)

---

## 🇮🇩 Bahasa Indonesia

Tool investigasi fraud transaksi bank. Kasih ID transaksi, sistem jalankan
scoring berbasis rule, ambil paragraf kebijakan yang relevan dari dokumen
internal pakai RAG, lalu Claude tulis laporan investigasinya. Output JSON.

Intinya di **pemisahan tanggung jawab**: bagian yang memutuskan "ini fraud
atau bukan" tetap di Python. LLM cuma nulis narasi.

```
Backend     Python 3.12, FastAPI, LangGraph, ChromaDB, SQLite, Claude Sonnet 4.6
Frontend    React 18, Vite, TypeScript, Tailwind v4
Tests       pytest (30+ backend), vitest (baseline frontend)
```

### Cara kerjanya

```
POST /investigate/1000028
   │
   ▼
get_transaction   → ambil baris dari SQLite
score_transaction → mesin aturan set risk_score, risk_level, flagged
retrieve_policy   → ChromaDB cari 3-5 snippet AML/KYC/SOP yang cocok
generate_report   → Claude isi policy_references, actions, summary
save_log          → catat ke investigation_logs
   │
   ▼
JSON
```

Graph-nya di `app/agents/fraud_agent.py`. Lima node, urutan tetap, satu
cabang kondisional kalau transaksi tidak ditemukan.

### Kenapa LLM tidak yang memutuskan flag

Saya pengen bagian "memutuskan"-nya bisa di-review per baris kode:

- `risk_score`, `risk_level`, `flagged`, `review_required` dari
  `app/tools/risk_scoring_tool.py`. Python murni, tanpa model, tanpa
  temperature.
- `policy_references`, `recommended_actions`, `final_assessment` dari Claude
  lewat `with_structured_output(LLMReportPart)` di
  `app/tools/report_tool.py`. Pydantic schema-nya memang sengaja tidak punya
  field yang bisa override scoring.
- System prompt minta LLM ground setiap klaim ke snippet kebijakan yang
  dikasih. Kalau tidak ada bukti policy, harus skip.

Input yang sama selalu ngeluarin flag yang sama. Tugas LLM cuma bikin
laporannya enak dibaca.

### Risk scoring

Dua belas rule, bobotnya saya kalibrasi setelah lihat distribusi dataset:

- `device_risk_score` dan `transaction_velocity_score` di data Kaggle ini
  skalanya 0–100, bukan 0–1. Threshold pakai `>= 75`.
- `login_attempts`, `failed_transactions_last_30d`, `geo_distance_km`,
  `account_age_days`, rasio amount/balance: threshold pakai percentile (p75
  atau p90).
- `anomaly_score` satu-satunya feature yang korelasinya kuat ke `fraud_flag`
  (~0.67). Dia dapat bobot dominan: `>= 0.75` tambah 40, `>= 0.50` tambah 20.
  Feature lain cuma 5–15 masing-masing.

Band tetap mengikuti brief: Low di bawah 40, Medium 40–69, High 70 ke atas.

### Hasil evaluasi

Ada dua mesin scoring yang bisa di-toggle di halaman Evaluasi (`/evaluate`):
**rule-based** (deterministik, 12 aturan) dan **ML classifier**
(RandomForest, dilatih di feature yang sama plus dua kolom kategorikal
yang tidak dipakai rule).

Full-set, 10.000 baris:

```
                Rule (T=70)     ML (T=50)
Accuracy        0.893           0.956
Precision       0.809           0.752
Recall          0.186           0.963
F1              0.303           0.844
```

Held-out test set (2.000 baris, 20% stratified split) untuk ML:
F1 0.80, Recall 0.90, ROC-AUC 0.98 — masih kuat di data yang belum
pernah dilihat model.

Yang terjadi: rule engine bertahan di presisi tinggi karena threshold-nya
konservatif, tapi recall terjepit karena cuma `anomaly_score` yang
benar-benar punya signal. Model RandomForest belajar bahwa
`payment_channel` dan `authentication_type` juga sedikit memberi
informasi setelah feature utama habis, jadi recall melompat dari 0.19 ke
0.96 dengan trade-off presisi turun 6 poin.

Keduanya tetap tunduk ke aturan yang sama: **LLM tidak menyentuh
keputusan flag**. Mau pakai rule atau ML, output `flagged` tetap
deterministik dan bisa di-trace ke kode.

### Cara jalankan

Butuh Python 3.12 dengan [uv](https://docs.astral.sh/uv/), Node 20+, dan
Anthropic API key.

```powershell
# Backend
uv sync
copy .env.example .env                       # paste ANTHROPIC_API_KEY
uv run python -m scripts.bootstrap           # load CSV + ingest RAG + train ML model
uv run uvicorn app.main:app --host 127.0.0.1 --port 8000

# Frontend (terminal baru)
cd frontend
npm install
npm run dev
```

`scripts.bootstrap` jalan tiga step: load 10000 baris ke SQLite, ingest
markdown ke ChromaDB (download ~80MB embedding model pertama kali), dan
train RandomForest classifier (~10 detik). Idempotent — boleh dijalankan
ulang.

Buka <http://localhost:5173>. Swagger di <http://localhost:8000/docs>.

### Production build

Saat dev, frontend pakai Vite proxy. Saat build production, set `VITE_API_BASE` ke URL backend:

```bash
cd frontend
cp .env.example .env.local      # atau .env.production
# Edit .env.local — set VITE_API_BASE=https://your-backend.example.com
npm run build                   # output di frontend/dist/
```

Deploy `frontend/dist/` ke static host (Vercel, Netlify, Cloudflare Pages, GitHub Pages, dst).

### Contoh transaction ID

| ID | Skenario |
| --- | --- |
| `1000028` | Risiko tinggi, memang fraud. Laporan lengkap dengan kutipan kebijakan. |
| `1000205` | Risiko tinggi, ternyata bukan fraud. False positive. |
| `1000015` | Risiko sedang, memang fraud. Masuk review queue, belum flagged. |
| `1000001` | Risiko rendah, bukan fraud. Langsung clear. |
| `1000033` | Risiko rendah, tapi ternyata fraud. Model kelewatan. |

### Pakai Docker

```powershell
docker compose up --build
docker compose run --rm app uv run python -m app.database.load_dataset
docker compose run --rm app uv run python -m app.rag.ingest_documents
```

`./data` dan `./chroma_db` di-bind mount supaya state tidak hilang waktu
container restart.

### API

| Method | Path | Fungsi |
| --- | --- | --- |
| `GET`  | `/health` | Liveness check |
| `GET`  | `/transactions/{id}` | Data mentah transaksi |
| `GET`  | `/transactions/suspicious/top?limit=N` | Top-N transaksi diurut + di-skor |
| `POST` | `/investigate/{id}` | Jalankan full agent |
| `POST` | `/evaluate?threshold=70&engine=rule\|ml` | Precision, recall, F1, confusion matrix for the chosen engine |

### Catatan frontend

- **Design language**: Dossier — Swiss grid, ink black di kertas newsprint
  (`#ecebe7`), Inter Tight extrabold untuk display, JetBrains Mono untuk
  meta/label, satu accent orange `#ff5b1f` dipakai irit untuk pointer.
  Tidak ada radius, tidak ada shadow. Border 1.5px solid hitam.
- **Theme**: Tailwind v4 `@theme inline` dengan light default (paper) dan
  dark sebagai inverted (paper terbalik). Class `.dark` di `<html>` ganti
  CSS variable. Initial state di-set inline script di `index.html` biar
  tidak ada flash.
- **i18n**: hook kecil (`useT()`) + dictionary flat di `lib/i18n.ts`. Tidak
  pakai `i18next`. English dan Indonesia, toggle persist ke localStorage.
- **API state**: TanStack Query. Dev proxy di `vite.config.ts` forward
  `/api/*` ke `localhost:8000`, jadi tidak ada CORS ribet.
- **Tidak pakai component library**. Risk badge flat colored block, score
  angka raksasa (168px) tanpa ring, tabel header hitam pekat dengan row
  hover highlighter kuning, slider zone-marked, semua bikin sendiri pakai
  Tailwind utility. Tidak ada shadcn, MUI, dst.

### Test

```powershell
uv run pytest -v
```

30 test backend, semua pass dalam ~10 detik. LLM di-mock di
`tests/test_api.py` jadi suite jalan offline dan tidak makan biaya. Frontend
ada baseline test (utils, i18n, RiskBadge, InvestigateForm) tapi belum
cover semua page.

### Struktur proyek

```
app/
  agents/fraud_agent.py         workflow LangGraph
  database/                     SQLite, schema, loader
  rag/                          ChromaDB ingest + retriever
  tools/                        sql, risk_scoring, rag, report
  schemas/response_schema.py    Pydantic models
  evaluation.py                 metrik + CLI
  config.py                     pydantic-settings
  main.py                       FastAPI
docs/                           AML, KYC, SOP markdown
data/banking_transactions.csv   dataset Kaggle
frontend/src/                   React app
tests/                          pytest
```

### Belum ada / next

Auth belum ada, jadi `investigation_logs` belum bisa beneran dipakai sebagai
audit trail. ChromaDB masih in-process, sekali instance saja — Qdrant atau
pgvector kalau mau scale. Output LLM masih English walaupun UI Indonesia
karena prompt-nya English, belum saya wiring bahasanya. Dataset Kaggle juga
artificial banget, jadi cerita kualitas RAG-nya akan beda kalau pakai
dokumen kebijakan asli.

---

## 🇬🇧 English

A fraud investigation tool for banking transactions. Give it a transaction
ID; the system runs rule-based scoring, pulls relevant policy paragraphs
from internal documents via RAG, and Claude writes the investigation note.
Output is JSON.

The point is **separation of responsibility**: the part that decides "fraud
or not" stays in Python. The LLM only writes prose.

```
Backend     Python 3.12, FastAPI, LangGraph, ChromaDB, SQLite, Claude Sonnet 4.6
Frontend    React 18, Vite, TypeScript, Tailwind v4
Tests       pytest (30+ backend), vitest (baseline frontend)
```

### How it works

```
POST /investigate/1000028
   │
   ▼
get_transaction   → fetch row from SQLite
score_transaction → rules engine sets risk_score, risk_level, flagged
retrieve_policy   → ChromaDB returns 3-5 matching AML/KYC/SOP snippets
generate_report   → Claude fills policy_references, actions, summary
save_log          → insert into investigation_logs
   │
   ▼
JSON
```

The graph lives in `app/agents/fraud_agent.py`. Five nodes, fixed order,
one conditional branch when the transaction is missing.

### Why the LLM doesn't pick the flag

I wanted the deciding part of the system reviewable line by line:

- `risk_score`, `risk_level`, `flagged`, `review_required` come from
  `app/tools/risk_scoring_tool.py`. Plain Python, no model, no temperature.
- `policy_references`, `recommended_actions`, `final_assessment` come from
  Claude via `with_structured_output(LLMReportPart)` in
  `app/tools/report_tool.py`. The Pydantic schema simply has no field that
  could override scoring.
- The system prompt requires the LLM to ground every claim in the provided
  policy snippets. Anything it cannot ground, it skips.

Same input always produces the same flag. The LLM's job is to make the
report readable.

### Risk scoring

Twelve rules, weights calibrated after looking at the data distribution:

- `device_risk_score` and `transaction_velocity_score` in this Kaggle
  dataset are 0–100, not 0–1. Threshold is `>= 75`.
- `login_attempts`, `failed_transactions_last_30d`, `geo_distance_km`,
  `account_age_days`, amount/balance ratio: percentile thresholds (p75 or
  p90).
- `anomaly_score` is the only feature with meaningful correlation to
  `fraud_flag` (~0.67). It carries the dominant weight: `>= 0.75` adds 40,
  `>= 0.50` adds 20. Other features max out at 5–15 each.

Bands stay as the brief intended: Low under 40, Medium 40–69, High 70+.

### Evaluation

The Evaluation page (`/evaluate`) toggles between two scoring engines:
**rule-based** (deterministic, 12 hand-written rules) and **ML
classifier** (RandomForest trained on the same features plus the two
categorical columns the rule engine ignores).

Full-set, 10,000 rows:

```
                Rule (T=70)     ML (T=50)
Accuracy        0.893           0.956
Precision       0.809           0.752
Recall          0.186           0.963
F1              0.303           0.844
```

Held-out test set (2,000 rows, 20% stratified split) for the ML model:
F1 0.80, Recall 0.90, ROC-AUC 0.98 — still strong on unseen data.

What's happening: the rule engine holds high precision because its
thresholds are conservative, but recall is bounded — only `anomaly_score`
carries real signal in this dataset. RandomForest learns that
`payment_channel` and `authentication_type` carry residual information
once the dominant feature is exhausted, so recall jumps from 0.19 to 0.96
at the cost of 6 precision points.

Both engines obey the same contract: **the LLM does not touch the flag
decision**. Whether you use rule or ML, `flagged` is deterministic and
traceable back to code.

### Run it

You need Python 3.12 with [uv](https://docs.astral.sh/uv/), Node 20+, and
an Anthropic API key.

```powershell
# Backend
uv sync
copy .env.example .env                       # paste ANTHROPIC_API_KEY
uv run python -m scripts.bootstrap           # load CSV + ingest RAG + train ML model
uv run uvicorn app.main:app --host 127.0.0.1 --port 8000

# Frontend (new terminal)
cd frontend
npm install
npm run dev
```

`scripts.bootstrap` runs three steps: load 10,000 rows into SQLite,
ingest markdown into ChromaDB (downloads ~80MB embedding model on first
run), and train a RandomForest classifier (~10 seconds). Idempotent —
safe to re-run.

Open <http://localhost:5173>. Swagger at <http://localhost:8000/docs>.

### Production build

In dev the frontend uses the Vite proxy. For a production build, set `VITE_API_BASE` to the backend URL:

```bash
cd frontend
cp .env.example .env.local      # or .env.production
# Edit .env.local — set VITE_API_BASE=https://your-backend.example.com
npm run build                   # output in frontend/dist/
```

Deploy `frontend/dist/` to any static host (Vercel, Netlify, Cloudflare Pages, GitHub Pages, etc.).

### Sample transaction IDs

| ID | What it shows |
| --- | --- |
| `1000028` | High risk, actually fraud. Full report with policy citations. |
| `1000205` | High risk, not fraud. A false positive. |
| `1000015` | Medium risk, actually fraud. Goes to review queue, not flagged. |
| `1000001` | Low risk, not fraud. Cleared. |
| `1000033` | Low risk, actually fraud. The model misses this one. |

### With Docker

```powershell
docker compose up --build
docker compose run --rm app uv run python -m app.database.load_dataset
docker compose run --rm app uv run python -m app.rag.ingest_documents
```

`./data` and `./chroma_db` are bind-mounted so state survives container
restarts.

### API

| Method | Path | What |
| --- | --- | --- |
| `GET`  | `/health` | Liveness |
| `GET`  | `/transactions/{id}` | Raw row |
| `GET`  | `/transactions/suspicious/top?limit=N` | Top-N ranked + scored |
| `POST` | `/investigate/{id}` | Full agent run |
| `POST` | `/evaluate?threshold=70&engine=rule\|ml` | Precision, recall, F1, confusion matrix for the chosen engine |

### Frontend notes

- **Design language**: Dossier — Swiss grid, ink black on newsprint paper
  (`#ecebe7`), Inter Tight extrabold for display, JetBrains Mono for
  meta/labels, a single orange accent `#ff5b1f` used sparingly as a
  pointer. No radius, no shadow. 1.5px solid black borders throughout.
- **Theme**: Tailwind v4 `@theme inline` with light as the default (paper)
  and dark as an inverted variant. The `.dark` class on `<html>` swaps CSS
  variables. Initial state is applied by an inline script in `index.html`
  to prevent flash.
- **i18n**: a small `useT()` hook plus a flat dictionary in `lib/i18n.ts`.
  No `i18next`. English and Indonesian, toggle persists to localStorage.
- **API state**: TanStack Query. The dev proxy in `vite.config.ts`
  forwards `/api/*` to `localhost:8000`, so no CORS dance.
- **No component library**. Risk badge as a flat colored block, score as a
  giant 168px number (no ring), tables with solid black headers and
  highlighter-yellow row hover, slider with risk-zone markers — all
  hand-built with Tailwind utilities. No shadcn, no MUI.

### Tests

```powershell
uv run pytest -v
```

30 backend tests, ~10 seconds. The LLM is mocked in `tests/test_api.py` so
the suite runs offline and costs nothing. Frontend has baseline tests
(utils, i18n, RiskBadge, InvestigateForm) but not full coverage yet.

### Project layout

```
app/
  agents/fraud_agent.py         LangGraph workflow
  database/                     SQLite, schema, loader
  rag/                          ChromaDB ingest + retriever
  tools/                        sql, risk_scoring, rag, report
  schemas/response_schema.py    Pydantic models
  evaluation.py                 Metrics + CLI
  config.py                     pydantic-settings
  main.py                       FastAPI
docs/                           AML, KYC, SOP markdown
data/banking_transactions.csv   Kaggle dataset
frontend/src/                   React app
tests/                          pytest
```

### What's missing

No auth yet, so `investigation_logs` doesn't really count as an audit
trail. ChromaDB still in-process and single-instance — Qdrant or pgvector
if you want to scale. LLM output is English even when the UI is set to
Indonesian; wiring the language through to the prompt is something I
haven't gotten around to. And the dataset is Kaggle, so the RAG story is
artificial until you swap in real policy docs.

---

## About / Tentang

Muhammad Dani Nasution.
[LinkedIn](https://www.linkedin.com/in/muhammad-dani-nasution) ·
[Instagram](https://www.instagram.com/danasty29)
