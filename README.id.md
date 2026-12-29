# FraudGuard

[![CI](https://github.com/mdaninas/FraudGuard/actions/workflows/ci.yml/badge.svg)](https://github.com/mdaninas/FraudGuard/actions/workflows/ci.yml)
[![Lisensi: MIT](https://img.shields.io/badge/lisensi-MIT-blue.svg)](LICENSE)

FraudGuard menginvestigasi transaksi bank. Masukkan ID transaksi, lalu aplikasi
menghitung risikonya dengan aturan yang mudah dibaca, mencari kebijakan internal
yang berlaku, dan meminta Claude menulis laporan singkat untuk analis.

**[Coba demo langsung](https://huggingface.co/spaces/mdaninas1999/FraudGuard)** ·
[Read in English](README.md)

![Laporan investigasi berisi skor risiko, sinyal yang terpicu, dan tindakan yang disarankan](docs/images/laporan.svg)

## Fitur

- **Investigasi** transaksi: skor, sinyal penyebabnya, kutipan kebijakan,
  tindakan yang disarankan, dan ringkasan, dalam bahasa Indonesia atau Inggris.
- **Daftar pantauan** berisi transaksi yang paling mencurigakan.
- **Evaluasi** yang membandingkan mesin aturan dengan model RandomForest pada
  ambang berapa pun, memakai transaksi yang tidak dipakai untuk menyetel keduanya.
- **Riwayat** laporan yang tetap ada setelah aplikasi di-deploy ulang.

## Cara kerja

```mermaid
flowchart LR
    A[ID transaksi] --> B[Cari di SQLite]
    B --> C[Hitung skor dengan aturan]
    C --> D[Cari kebijakan di ChromaDB]
    D --> E[Claude menulis draf laporan]
    E --> F[Periksa setiap klaim]
    F --> G[Simpan dan tampilkan]
```

**LLM tidak pernah memutuskan apakah sebuah transaksi termasuk fraud.** Skor dan
penandaannya berasal dari Python biasa, jadi input yang sama selalu menghasilkan
keputusan yang sama dan setiap poin bisa ditelusuri ke baris kodenya. Claude hanya
menjelaskan hasilnya, dengan tiga pengaman:

1. Claude hanya menerima sinyal yang terpicu, bukan nilai mentah sinyal lainnya.
2. Teks kebijakan disalin oleh kode dari dokumen aslinya. Claude hanya memilih
   bagian mana yang berlaku.
3. Angka dan sinyal dalam tulisannya dicocokkan dengan data. Klaim yang tidak
   didukung diminta ulang sekali, lalu dihapus.

Kalau Claude tidak bisa dihubungi, skor, sinyal, dan kutipan kebijakan tetap tampil.

## Hasil

Diukur pada 2.000 transaksi uji dari total 10.000:

| | Aturan (skor ≥ 70) | Model ML (≥ 50) | Hanya `anomaly_score` ≥ 0,60 |
| --- | --- | --- | --- |
| Presisi | 0,73 | 0,68 | 0,73 |
| Recall | 0,90 | 0,94 | 0,90 |
| F1 | 0,80 | 0,79 | 0,80 |

Kolom terakhir perlu diakui apa adanya. Di dataset sintetis ini, `anomaly_score`
membawa hampir semua informasi, jadi kedua mesin tidak jelas mengungguli satu aturan
sederhana pada kolom itu. Deteksi yang lebih baik butuh data yang lebih kaya, bukan
model yang lebih besar. Keputusan memakai mesin aturan karena hasilnya hampir setara dan
bisa dibaca baris per baris.

## Teknologi

| Bagian | Dibuat dengan |
| --- | --- |
| Backend | Python 3.12, FastAPI, LangGraph, SQLite |
| AI | Claude Sonnet 5.6, ChromaDB untuk pencarian kebijakan, scikit-learn |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, TanStack Query |
| Kualitas | pytest, Vitest, ESLint, GitHub Actions |
| Hosting | Docker di Hugging Face Spaces |

## Menjalankan di komputer sendiri

Yang dibutuhkan: [Python 3.12 dengan uv](https://docs.astral.sh/uv/), Node 22 atau
lebih baru, dan [API key Anthropic](https://platform.claude.com/).

```bash
git clone https://github.com/mdaninas/FraudGuard.git
cd FraudGuard
cp .env.example .env        # lalu isi ANTHROPIC_API_KEY di .env

uv sync
uv run python -m scripts.bootstrap
uv run uvicorn app.main:app --port 8000
```

Langkah bootstrap memuat dataset, mengindeks kebijakan, dan melatih model ML. Saat
pertama kali dijalankan, model embedding sekitar 80 MB akan diunduh.

Di terminal kedua:

```bash
cd frontend
npm install
npm run dev
```

Buka <http://localhost:5173>. Dokumentasi API ada di <http://localhost:8000/docs>.

<details>
<summary>Menjalankan dengan Docker</summary>

```bash
cp .env.example .env        # lalu isi ANTHROPIC_API_KEY di .env
docker compose run --rm bootstrap
docker compose up --build
```

Buka <http://localhost:8000>.

</details>

### Contoh transaksi

| ID | Yang ditunjukkan |
| --- | --- |
| `1000028` | Risiko tinggi, dan memang fraud |
| `1000205` | Risiko tinggi, tetapi bukan fraud (salah tandai) |
| `1000443` | Risiko sedang, perlu ditinjau |
| `1000001` | Risiko rendah, lolos |
| `1000431` | Risiko rendah, padahal fraud (terlewat) |

Konfigurasi, daftar endpoint API, struktur proyek, dan cara deploy dijelaskan di
[README berbahasa Inggris](README.md#configuration).

## Tes

```bash
uv run pytest
cd frontend && npm run lint && npm test && npm run build
```

Tes memakai database sementara dan tidak pernah memanggil Claude.

## Keterbatasan

- Datasetnya sintetis, jadi hasilnya tidak berlaku untuk transaksi nyata.
- Demo ini publik dan tidak punya akun pengguna. Jangan pakai data nasabah.
- Batas harian disimpan di memori dan kembali nol saat aplikasi dimulai ulang.
- Dokumen kebijakannya hanya contoh singkat yang ditulis untuk proyek ini.

## Lisensi

Kode tersedia dengan [Lisensi MIT](LICENSE). Dataset transaksi berasal dari Kaggle
dan mengikuti ketentuannya sendiri.

## Pembuat

Muhammad Dani Nasution ·
[LinkedIn](https://www.linkedin.com/in/muhammad-dani-nasution) ·
[Instagram](https://www.instagram.com/danasty29)
