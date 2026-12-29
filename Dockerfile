# ---------- Stage 1: build frontend (Vite + React) ----------
FROM node:24-slim AS frontend-build

WORKDIR /build

COPY frontend/package.json frontend/package-lock.json* ./
RUN npm ci

COPY frontend/ ./

# Saat single-container deploy (HF Spaces), frontend & backend di origin yang
# sama, jadi pakai relative root ("") sebagai API base — bukan "/api" (default
# dev). Vite picks up VITE_* env saat build.
ENV VITE_API_BASE=""
RUN npm run build
# Output: /build/dist/


# ---------- Stage 2: python runtime ----------
FROM python:3.12-slim

COPY --from=ghcr.io/astral-sh/uv:0.5.11 /uv /uvx /bin/

ENV UV_LINK_MODE=copy \
    UV_COMPILE_BYTECODE=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

# Riwayat investigasi permanen: aktif otomatis kalau storage di-mount di /data
# (HF Spaces: Settings > Storage Buckets). Tanpa mount, riwayat hanya di SQLite.
ENV HISTORY_DIR=/data/investigations

# Percayai X-Forwarded-For hanya dari proxy di jaringan privat, supaya rate limit
# dihitung per pengunjung dan bukan per proxy.
ENV FORWARDED_ALLOW_IPS="127.0.0.1,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16"

WORKDIR /app

COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-install-project --no-dev

COPY app/ app/
COPY docs/ docs/
COPY scripts/ scripts/

# CSV dataset di-bake ke dua lokasi:
# - data/ untuk pemakaian normal (tanpa volume mount)
# - seed/ sebagai fallback ketika /app/data di-overlay oleh empty persistent volume
#   (kasus Railway/Fly/HF Spaces dengan storage attached)
COPY data/banking_transactions.csv data/banking_transactions.csv
COPY data/banking_transactions.csv seed/banking_transactions.csv

# Frontend dist dari stage 1, di-mount oleh FastAPI saat startup.
COPY --from=frontend-build /build/dist /app/frontend/dist

RUN uv sync --frozen --no-dev

RUN useradd --create-home --uid 1000 appuser \
    && chown -R appuser:appuser /app

RUN HOME=/home/appuser uv run python -c "from chromadb.utils.embedding_functions import DefaultEmbeddingFunction; DefaultEmbeddingFunction()(['warmup'])" \
    && chown -R appuser:appuser /home/appuser/.cache

USER appuser

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health')" || exit 1

CMD ["uv", "run", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
