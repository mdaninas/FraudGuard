---
sdk: docker
app_port: 8000
---

# FraudGuard

**Live:** <https://huggingface.co/spaces/mdaninas1999/FraudGuard>

> [Bahasa Indonesia](#-bahasa-indonesia) · [English](#-english)

---

## 🇮🇩 Bahasa Indonesia

Tool investigasi fraud transaksi bank. Diberi ID transaksi, sistem
menjalankan scoring berbasis rule, mengambil paragraf kebijakan yang
relevan dari dokumen internal melalui RAG, lalu Claude menyusun laporan
investigasi. Output berformat JSON.

Bagian yang memutuskan "ini fraud atau bukan" tetap di Python. LLM
hanya menulis narasi.

```
Backend     Python 3.12, FastAPI, LangGraph, ChromaDB, SQLite, Claude Sonnet 5.6
Frontend    React 19, Vite, TypeScript, Tailwind v4
Tests       pytest (88 backend), vitest (30 frontend)
```

### Cara kerjanya

```
POST /investigate/1000028
   │
   ▼
get_transaction   → ambil baris dari SQLite
score_transaction → rule engine set risk_score, risk_level, flagged
retrieve_policy   → ChromaDB cari 3-5 snippet AML/KYC/SOP yang cocok
generate_report   → Claude pilih kutipan, tulis actions + summary, lalu dicek
save_log          → catat ke investigation_logs
   │
   ▼
JSON
```

Graph didefinisikan di `app/agents/fraud_agent.py`. Lima node, urutan
tetap, satu cabang kondisional jika transaksi tidak ditemukan.

### Kenapa LLM tidak memutuskan flag

Bagian yang memutuskan flag sengaja dipisah dari LLM agar bisa di-review
per baris kode:

- `risk_score`, `risk_level`, `flagged`, `review_required` berasal dari
  `app/tools/risk_scoring_tool.py`. Python murni, tanpa model, tanpa
  temperature.
- Claude hanya menjelaskan keputusan itu. Claude menerima sinyal yang
  terpicu, bukan nilai mentah sinyal yang tidak terpicu.
- Kutipan kebijakan disalin oleh kode dari dokumen aslinya. Claude hanya
  memilih nomor kutipan dan sinyal yang terkait.
- `app/tools/report_tool.py` memeriksa angka dan sinyal yang disebut di
  narasi. Klaim yang tidak didukung diminta ulang sekali, lalu dibuang.
- Jika Claude tidak bisa dihubungi, skor, sinyal, dan kutipan kebijakan
  tetap tampil, dan jatah harian dikembalikan.

Input yang sama selalu menghasilkan flag yang sama. Tugas LLM hanya
menyusun laporan yang readable.

### Risk scoring

Dua belas sinyal. Bobotnya dikalibrasi pada data latih (80%), lalu dicek
pada data uji:

- `anomaly_score` membawa hampir semua informasi (korelasi ~0.67 ke
  `fraud_flag`), sehingga menentukan band: `>= 0.75` memberi 80 poin,
  `>= 0.60` memberi 70, `>= 0.50` memberi 45, `>= 0.40` memberi 25.
- Sebelas sinyal lain punya lift sekitar 1.0, artinya hampir tidak
  membedakan fraud. Masing-masing hanya 2 poin sebagai konteks untuk
  analis, dan tidak bisa menandai transaksi tanpa `anomaly_score` tinggi.
- `device_risk_score` dan `transaction_velocity_score` di dataset Kaggle
  ini berskala 0–100, bukan 0–1. Threshold menggunakan `>= 75`.

Band: Low di bawah 40, Medium 40–69, High 70 ke atas.

### Hasil evaluasi

Halaman Evaluasi (`/evaluate`) membandingkan dua mesin scoring:
**rule-based** (deterministik, 12 sinyal) dan **ML classifier**
(RandomForest). Metrik dihitung pada 2.000 transaksi uji yang tidak
dipakai untuk mengatur keduanya. Tambahkan `split=full` di API untuk
seluruh 10.000 baris.

```
                Rule (T=70)   ML (T=50)   anomaly_score >= 0.60
Precision       0.730         0.720       0.730
Recall          0.896         0.904       0.896
F1              0.804         0.801       0.804
```

Kolom terakhir adalah pembanding: satu aturan sederhana pada satu kolom.
Kedua mesin kurang lebih setara dengannya, karena di dataset sintetis ini
kolom lain hampir tidak menambah informasi. ML dengan T=70 mencapai F1 0.83
pada data uji ini, tetapi cross-validation pada data latih memberi 0.78
(pembanding: 0.79), jadi selisih itu belum bisa dianggap keunggulan. Mesin aturan
dipakai untuk keputusan karena bisa dibaca baris per baris.

**LLM tidak menyentuh keputusan flag**. Baik rule maupun ML, output
`flagged` tetap deterministik dan dapat ditrace ke kode.

### Cara jalankan

Membutuhkan Python 3.12 dengan [uv](https://docs.astral.sh/uv/), Node
20+, dan Anthropic API key.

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

`scripts.bootstrap` menjalankan tiga step: load 10.000 baris ke SQLite,
ingest markdown ke ChromaDB (download ~80MB embedding model pada run
pertama), dan train RandomForest classifier (~10 detik). Idempotent.
Aman dijalankan ulang.

Buka <http://localhost:5173>. Swagger di <http://localhost:8000/docs>.

### Deploy ke HuggingFace Spaces (single container, free)

Dockerfile sudah multi-stage: stage 1 build frontend Vite, stage 2 jadi
Python runtime yang serve API plus static dist. Single container, single
URL, tidak perlu CORS atau split deploy.

Langkah:

1. Push repo ke GitHub.
2. Buka <https://huggingface.co/new-space> → pilih **Docker** SDK,
   visibility **Public**, hardware **CPU basic (free)**.
3. Di tab **Settings → Variables and secrets**:
   - Secret: `ANTHROPIC_API_KEY` = key dari Anthropic console
   - Variable: `AUTO_BOOTSTRAP` = `true` (wajib — agar SQLite + ChromaDB
     + ML model ter-generate saat first boot)
   - Variable (opsional): `DAILY_INVESTIGATE_CAP` = `200` (default)
   - Agar riwayat tidak hilang saat deploy: buat bucket private di
     <https://huggingface.co/new-bucket>, lalu pasang di **Settings** Space
     dengan mount path `/data` dan akses read-write. `/health` akan
     menampilkan `"history": "persistent"`.
4. Di tab **Files**, link repo GitHub atau push manual via `git push hf`.
5. HF Spaces auto-build dari `Dockerfile`. Build pertama ~5–8 menit
   (frontend npm install + python deps + embedding warmup). Boot
   berikutnya ~30 detik (termasuk auto-bootstrap).

YAML frontmatter di README atas (`sdk: docker`, `app_port: 8000`)
dipakai HF Spaces untuk metadata Space — di GitHub tidak terlihat.

### CI/CD

`.github/workflows/ci.yml` jalan saat push ke `main`/`master`: backend
pytest, frontend lint, test, dan build, lalu (kalau dua-duanya hijau) auto-push ke HF
Space yang trigger Docker rebuild. Tambahkan `[skip deploy]` di pesan
commit untuk lewati deploy job — berguna saat fix typo docs.

Secrets yang dipakai: `HF_USERNAME` dan `HF_TOKEN` (Write) di GitHub
repo secrets.

### Production build (split deploy alternatif)

Untuk split deploy (backend di Railway/Fly, frontend di Vercel/Netlify),
set `VITE_API_BASE` ke URL backend saat build frontend:

```bash
cd frontend
cp .env.example .env.local
# Edit .env.local — set VITE_API_BASE=https://your-backend.example.com
npm run build                   # output di frontend/dist/
```

Deploy `frontend/dist/` ke static host. Untuk backend, set
`CORS_ORIGINS` ke URL frontend.

### Contoh transaction ID

| ID | Skenario |
| --- | --- |
| `1000028` | Risiko tinggi, fraud aktual. Laporan lengkap dengan kutipan kebijakan. |
| `1000205` | Risiko tinggi, bukan fraud. False positive. |
| `1000443` | Risiko sedang, fraud aktual. Masuk review queue, belum flagged. |
| `1000001` | Risiko rendah, bukan fraud. Langsung clear. |
| `1000431` | Risiko rendah, fraud aktual. Tidak terdeteksi. |

### Menggunakan Docker

```powershell
docker compose up --build
docker compose run --rm app uv run python -m app.database.load_dataset
docker compose run --rm app uv run python -m app.rag.ingest_documents
```

`./data` dan `./chroma_db` di-bind mount agar state persist saat
container restart.

### API

| Method | Path | Fungsi |
| --- | --- | --- |
| `GET`  | `/health` | Liveness check |
| `GET`  | `/transactions/{id}` | Data mentah transaksi |
| `GET`  | `/transactions/suspicious/top?limit=N` | Top-N transaksi diurut + di-skor |
| `POST` | `/investigate/{id}?language=en\|id` | Jalankan agent; bahasa default `en` |
| `GET` | `/investigations?limit=N` | Riwayat investigasi, waktu UTC |
| `GET` | `/investigations/{log_id}` | Baca laporan tersimpan tanpa memanggil LLM |
| `POST` | `/evaluate?threshold=70&engine=rule\|ml&split=test\|full` | Precision, recall, F1, confusion matrix untuk engine terpilih |

### Catatan frontend

- **Design language**: latar netral terang (`#f7f7f8`), kartu putih
  bersudut bulat dengan bayangan tipis, satu font (Plus Jakarta Sans),
  banner biru `#2f5be0`, dan satu titik kuning `#ffb84d` yang berulang di
  logo, ikon, dan banner. Ikon digambar sendiri di `Icon.tsx`. Hijau dan
  merah hanya dipakai untuk tingkat risiko dan hasil evaluasi.
- **Theme**: Tailwind v4 `@theme inline` dengan light sebagai default
  dan dark sebagai variant. Class `.dark` pada `<html>`
  menukar CSS variable. Initial state diterapkan inline script di
  `index.html` untuk mencegah flash.
- **i18n**: hook ringan (`useT()`) plus dictionary flat di
  `lib/i18n.ts`. Tidak menggunakan `i18next`. Mendukung English dan
  Indonesia, toggle persist ke localStorage.
- **API state**: TanStack Query. Dev proxy di `vite.config.ts`
  meneruskan `/api/*` ke `localhost:8000`, sehingga tidak perlu setup
  CORS.
- **Tanpa component library**. Risk badge berupa flat colored block,
  score ditampilkan sebagai angka 168px tanpa ring, tabel dengan header
  hitam pekat dan row hover highlighter kuning, slider dengan risk-zone
  marker — semua dibangun manual menggunakan Tailwind utility. Tidak
  ada shadcn, MUI, atau sejenisnya.

### Test

```powershell
uv run pytest -v
```

88 tes backend dan 30 tes frontend. Jalankan frontend dengan:

```powershell
cd frontend
npm run lint
npm test
npm run build
```

Pytest menyiapkan dataset dalam SQLite sementara. API key dummy disediakan
oleh fixture dan panggilan LLM asli diblokir. Tidak perlu bootstrap manual;
tes RAG dapat mengunduh model embedding pada eksekusi pertama. Coverage
mencakup pembacaan laporan tersimpan, bahasa laporan, pemuatan ulang dataset,
path traversal, serta alur halaman investigasi, riwayat, dan evaluasi.

### Struktur proyek

```
app/
  agents/fraud_agent.py         workflow LangGraph
  database/                     SQLite, schema, loader
  rag/                          ChromaDB ingest + retriever
  tools/                        sql, risk_scoring, rag, report, ml_classifier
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

API key opsional baru melindungi `/investigate`; belum ada login pengguna,
role, atau identitas analis pada log. Endpoint transaksi dan riwayat masih
publik. Batas harian masih per-process dan reset saat restart. ChromaDB masih single-instance dan
dataset sintetis belum mewakili transaksi produksi.

Narasi laporan kini mengikuti bahasa UI (`en`/`id`). Faktor risiko dan nama
sumber kebijakan tetap mengikuti mesin aturan/dokumen asli. Riwayat membuka
laporan tersimpan sesuai ID log, tanpa membuat investigasi baru.

Catatan perbaikan dan prioritas berikutnya:
[review teknis 15 September 2026](docs/reviews/2026-09-15.md).

---

## 🇬🇧 English

A fraud investigation tool for banking transactions. Given a transaction
ID, the system runs rule-based scoring, retrieves relevant policy
paragraphs from internal documents via RAG, then Claude composes the
investigation note. Output is JSON.

The part that decides "fraud or not" stays in Python. The LLM only
writes prose.

```
Backend     Python 3.12, FastAPI, LangGraph, ChromaDB, SQLite, Claude Sonnet 5.6
Frontend    React 19, Vite, TypeScript, Tailwind v4
Tests       pytest (88 backend), vitest (30 frontend)
```

### How it works

```
POST /investigate/1000028
   │
   ▼
get_transaction   → fetch row from SQLite
score_transaction → rules engine sets risk_score, risk_level, flagged
retrieve_policy   → ChromaDB returns 3-5 matching AML/KYC/SOP snippets
generate_report   → Claude picks quotes, writes actions + summary, then checked
save_log          → insert into investigation_logs
   │
   ▼
JSON
```

The graph is defined in `app/agents/fraud_agent.py`. Five nodes, fixed
order, one conditional branch when the transaction is missing.

### Why the LLM doesn't pick the flag

The deciding part of the system is deliberately separated from the LLM
so it can be reviewed line by line:

- `risk_score`, `risk_level`, `flagged`, `review_required` come from
  `app/tools/risk_scoring_tool.py`. Plain Python, no model, no
  temperature.
- Claude only explains that decision. It receives the signals that fired,
  not the raw values of the ones that didn't.
- Policy quotes are copied by code from the source documents. Claude only
  picks the quote number and the signals it relates to.
- `app/tools/report_tool.py` checks the numbers and signals the narrative
  mentions. Unsupported claims are retried once, then removed.
- If Claude is unreachable, the score, signals, and policy quotes are still
  shown, and the daily allowance is refunded.

The same input always produces the same flag. The LLM's job is limited
to composing a readable report.

### Risk scoring

Twelve signals. Weights are calibrated on the training rows (80%), then
checked on held-out rows:

- `anomaly_score` carries nearly all the information (correlation ~0.67
  with `fraud_flag`), so it sets the band: `>= 0.75` gives 80 points,
  `>= 0.60` gives 70, `>= 0.50` gives 45, `>= 0.40` gives 25.
- The other eleven signals have a lift of about 1.0, so they barely
  separate fraud. Each adds only 2 points as context for the analyst, and
  they cannot flag a transaction without a high `anomaly_score`.
- `device_risk_score` and `transaction_velocity_score` in this Kaggle
  dataset are 0–100, not 0–1. Threshold is `>= 75`.

Bands: Low under 40, Medium 40–69, High 70+.

### Evaluation

The Evaluation page (`/evaluate`) compares two scoring engines:
**rule-based** (deterministic, 12 signals) and an **ML classifier**
(RandomForest). Metrics cover 2,000 held-out transactions that neither
was tuned on. Pass `split=full` to the API for all 10,000 rows.

```
                Rule (T=70)   ML (T=50)   anomaly_score >= 0.60
Precision       0.730         0.720       0.730
Recall          0.896         0.904       0.896
F1              0.804         0.801       0.804
```

The last column is a baseline: one simple rule on one column. Both engines
roughly match it, because the other columns add almost no information in
this synthetic dataset. ML at T=70 reaches F1 0.83 on these rows, but
cross-validation on the training rows gives 0.78 (baseline: 0.79), so that
gap is not evidence of a better model. The rules engine makes the decision
because it can be read line by line.

**The LLM does not touch the flag decision**. Whether rule or ML is used,
`flagged` remains deterministic and traceable to code.

### Run it

Requires Python 3.12 with [uv](https://docs.astral.sh/uv/), Node 20+,
and an Anthropic API key.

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
run), and train a RandomForest classifier (~10 seconds). Idempotent.
Safe to re-run.

Open <http://localhost:5173>. Swagger at <http://localhost:8000/docs>.

### Deploy to HuggingFace Spaces (single container, free)

The Dockerfile is multi-stage: stage 1 builds the Vite frontend, stage 2
is the Python runtime that serves both the API and the static dist.
Single container, single URL, no CORS, no split deploy.

Steps:

1. Push the repo to GitHub.
2. Open <https://huggingface.co/new-space> → select **Docker** SDK,
   visibility **Public**, hardware **CPU basic (free)**.
3. Under **Settings → Variables and secrets**:
   - Secret: `ANTHROPIC_API_KEY` = key from the Anthropic console
   - Variable: `AUTO_BOOTSTRAP` = `true` (required — so SQLite +
     ChromaDB + ML model regenerate on first boot)
   - Variable (optional): `DAILY_INVESTIGATE_CAP` = `200` (default)
   - To keep history across deploys: create a private bucket at
     <https://huggingface.co/new-bucket>, then attach it in the Space
     **Settings** with mount path `/data` and read-write access. `/health`
     then shows `"history": "persistent"`.
4. Under **Files**, link the GitHub repo or `git push hf` manually.
5. HF Spaces auto-builds from `Dockerfile`. First build takes ~5–8
   minutes (frontend npm install + python deps + embedding warmup).
   Subsequent boots take ~30 seconds (including auto-bootstrap).

The YAML frontmatter at the top of this README (`sdk: docker`,
`app_port: 8000`) is consumed by HF Spaces as Space metadata — GitHub
hides it.

### CI/CD

`.github/workflows/ci.yml` runs on push to `main`/`master`: backend
pytest, frontend lint, tests, and build, then (if both green) auto-pushes to the HF
Space, which triggers a Docker rebuild. Add `[skip deploy]` in the
commit message to skip the deploy job — useful for docs-only fixes.

Secrets used: `HF_USERNAME` and `HF_TOKEN` (Write) in the GitHub repo
secrets.

### Production build (split deploy alternative)

For a split deploy (backend on Railway/Fly, frontend on Vercel/Netlify),
set `VITE_API_BASE` to the backend URL at build time:

```bash
cd frontend
cp .env.example .env.local
# Edit .env.local — set VITE_API_BASE=https://your-backend.example.com
npm run build                   # output in frontend/dist/
```

Deploy `frontend/dist/` to any static host. For the backend, set
`CORS_ORIGINS` to the frontend URL.

### Sample transaction IDs

| ID | Scenario |
| --- | --- |
| `1000028` | High risk, actual fraud. Full report with policy citations. |
| `1000205` | High risk, not fraud. A false positive. |
| `1000443` | Medium risk, actual fraud. Routed to review queue, not flagged. |
| `1000001` | Low risk, not fraud. Cleared. |
| `1000431` | Low risk, actual fraud. Missed. |

### With Docker

```powershell
docker compose up --build
docker compose run --rm app uv run python -m app.database.load_dataset
docker compose run --rm app uv run python -m app.rag.ingest_documents
```

`./data` and `./chroma_db` are bind-mounted so state persists across
container restarts.

### API

| Method | Path | What |
| --- | --- | --- |
| `GET`  | `/health` | Liveness |
| `GET`  | `/transactions/{id}` | Raw row |
| `GET`  | `/transactions/suspicious/top?limit=N` | Top-N ranked + scored |
| `POST` | `/investigate/{id}?language=en\|id` | Full agent run; default language `en` |
| `GET` | `/investigations?limit=N` | Investigation history, UTC timestamps |
| `GET` | `/investigations/{log_id}` | Read a saved report without an LLM call |
| `POST` | `/evaluate?threshold=70&engine=rule\|ml&split=test\|full` | Precision, recall, F1, confusion matrix for the chosen engine |

### Frontend notes

- **Design language**: light neutral background (`#f7f7f8`), white
  rounded cards with a soft shadow, one typeface (Plus Jakarta Sans), a
  blue banner `#2f5be0`, and one amber point `#ffb84d` repeated in the
  logo, icons, and banners. Icons are drawn in `Icon.tsx`. Green and red
  are reserved for risk levels and evaluation outcomes.
- **Theme**: Tailwind v4 `@theme inline` with light as the default
  and dark as a variant. The `.dark` class on `<html>`
  swaps CSS variables. Initial state is applied by an inline script in
  `index.html` to prevent flash.
- **i18n**: a small `useT()` hook plus a flat dictionary in
  `lib/i18n.ts`. No `i18next`. English and Indonesian, toggle persists
  to localStorage.
- **API state**: TanStack Query. The dev proxy in `vite.config.ts`
  forwards `/api/*` to `localhost:8000`, so no CORS setup is needed.
- **No component library**. Risk badge as a flat colored block, score as
  a 168px number (no ring), tables with solid black headers and
  highlighter-yellow row hover, slider with risk-zone markers — all
  hand-built with Tailwind utilities. No shadcn, no MUI.

### Tests

```powershell
uv run pytest -v
```

88 backend tests and 30 frontend tests. For the frontend:

```powershell
cd frontend
npm run lint
npm test
npm run build
```

Pytest loads the dataset into temporary SQLite state, supplies a dummy API
key, and blocks live LLM calls. No manual bootstrap is required; RAG tests
may download the embedding model on the first run. Coverage includes saved
reports, report language, dataset reloads, path traversal, and investigation,
history, and evaluation page flows.

### Project layout

```
app/
  agents/fraud_agent.py         LangGraph workflow
  database/                     SQLite, schema, loader
  rag/                          ChromaDB ingest + retriever
  tools/                        sql, risk_scoring, rag, report, ml_classifier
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

The optional API key only protects `/investigate`; user login, roles, and
analyst identity in logs are not implemented. Transaction and history
endpoints remain public. The daily allowance is per-process and resets on
restart. ChromaDB is single-instance and the
synthetic dataset is not representative of production transactions.

Report narratives now follow the UI language (`en`/`id`). Risk factors and
policy source names retain their original wording. History reads the saved
report by log ID without starting another investigation.

See the [technical review dated 15 September 2026](docs/reviews/2026-09-15.md)
for implemented fixes and the remaining priorities.

---

## About / Tentang

Muhammad Dani Nasution.
[LinkedIn](https://www.linkedin.com/in/muhammad-dani-nasution) ·
[Instagram](https://www.instagram.com/danasty29)
