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
Tests       pytest (25), tsc --noEmit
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

10.000 baris, threshold 70:

```
Accuracy  0.893
Precision 0.809
Recall    0.186
F1        0.303

TN 8694   FP   55
FN 1018   TP  233
```

Presisi bagus. Recall terbatas karena cuma satu feature yang punya signal,
sisanya hampir random. Datasetnya sebagian synthetic, jadi mesin aturan
tidak bisa narik signal yang memang tidak ada.

Halaman Evaluasi di UI punya slider threshold supaya trade-off-nya
kelihatan. Step berikutnya yang masuk akal: trained classifier di atas
feature yang sama, sambil tetap pertahankan path rule-based untuk
explainability.

### Cara jalankan

Butuh Python 3.12 dengan [uv](https://docs.astral.sh/uv/), Node 20+, dan
Anthropic API key.

```powershell
# Backend
uv sync
copy .env.example .env                       # paste ANTHROPIC_API_KEY
uv run python -m app.database.load_dataset   # 10000 baris → SQLite
uv run python -m app.rag.ingest_documents    # markdown → ChromaDB (sekali, download ~80MB)
uv run uvicorn app.main:app --host 127.0.0.1 --port 8000

# Frontend (terminal baru)
cd frontend
npm install
npm run dev
```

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
| `POST` | `/evaluate?threshold=70` | Precision, recall, F1, confusion matrix |

### Catatan frontend

- **Theme**: Tailwind v4 `@theme inline` dengan dua palet (light default).
  Class `.dark` di `<html>` ganti CSS variable. Initial state di-set inline
  script di `index.html` biar tidak ada flash.
- **i18n**: hook kecil (`useT()`) + dictionary flat di `lib/i18n.ts`. Tidak
  pakai `i18next`. English dan Indonesia.
- **API state**: TanStack Query. Dev proxy di `vite.config.ts` forward
  `/api/*` ke `localhost:8000`, jadi tidak ada CORS ribet.
- **Tidak pakai component library**. Risk badge, score ring, anomaly bar,
  tabel, card semua bikin sendiri pakai Tailwind utility. Tidak ada shadcn,
  MUI, dst.

### Test

```powershell
uv run pytest -v
```

25 test, semua pass dalam ~7 detik. LLM di-mock di `tests/test_api.py` jadi
suite jalan offline dan tidak makan biaya.

Coverage: scoring rule (8), SQL layer dengan temp DB (4), RAG dengan temp
ChromaDB (4), API via TestClient (6), evaluation (3).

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

- Belum ada auth. Untuk production minimal butuh JWT + RBAC sebelum
  `investigation_logs` bisa dipakai sebagai audit trail.
- ChromaDB jalan in-process. Untuk yang serius, ganti Qdrant atau pgvector +
  embedding model hosted.
- Output LLM selalu English walaupun UI Indonesia. Tinggal wiring bahasa ke
  system prompt, belum saya kerjakan.
- Belum ada CI. Workflow yang jalanin `pytest` dan `tsc --noEmit` di setiap
  PR adalah gap yang jelas.
- Dataset dari Kaggle dan policy markdown-nya pendek. Dengan dokumen
  kebijakan yang lebih panjang, cerita kualitas RAG-nya beda.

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
Tests       pytest (25), tsc --noEmit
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

On 10,000 rows at threshold 70:

```
Accuracy  0.893
Precision 0.809
Recall    0.186
F1        0.303

TN 8694   FP   55
FN 1018   TP  233
```

Precision is good. Recall is bounded because only one feature carries
signal; the rest are noise. The dataset is partially synthetic, and a
rules engine cannot extract signal that isn't there.

The Evaluation page in the UI has a threshold slider so the trade-off is
visible. The natural next step is a trained classifier on top of the same
features, keeping the rules path for explainability.

### Run it

You need Python 3.12 with [uv](https://docs.astral.sh/uv/), Node 20+, and
an Anthropic API key.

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
| `POST` | `/evaluate?threshold=70` | Precision, recall, F1, confusion matrix |

### Frontend notes

- **Theme**: Tailwind v4 `@theme inline` with two palettes (light is
  default). The `.dark` class on `<html>` swaps CSS variables. Initial
  state is applied by an inline script in `index.html` to prevent flash.
- **i18n**: a small `useT()` hook plus a flat dictionary in `lib/i18n.ts`.
  No `i18next`. English and Indonesian.
- **API state**: TanStack Query. The dev proxy in `vite.config.ts`
  forwards `/api/*` to `localhost:8000`, so no CORS dance.
- **No component library**. Risk badges, score ring, anomaly bars, table,
  cards: all hand-built with Tailwind utilities. No shadcn, no MUI.

### Tests

```powershell
uv run pytest -v
```

25 tests, all pass in ~7 seconds. The LLM is mocked in `tests/test_api.py`
so the suite runs offline and costs nothing.

Coverage: scoring rules (8), SQL layer with isolated temp DB (4), RAG with
isolated temp ChromaDB (4), API via TestClient (6), evaluation (3).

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

- No auth. A real deployment needs JWT + RBAC before the
  `investigation_logs` table can be treated as an audit trail.
- ChromaDB runs in-process. For anything serious, Qdrant or pgvector with
  a hosted embedding model.
- LLM output is always English even when the UI is in Indonesian. Wiring
  the language through to the system prompt is a small change I haven't
  done yet.
- No CI. A workflow that runs `pytest` and `tsc --noEmit` on every PR is
  the obvious gap.
- The dataset is from Kaggle and the policy markdown files are short. With
  longer real policy documents, the RAG quality story would change.

---

## About / Tentang

Muhammad Dani Nasution.
[LinkedIn](https://www.linkedin.com/in/muhammad-dani-nasution) ·
[Instagram](https://www.instagram.com/danasty29)
