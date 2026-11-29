# @slonest/ai

AI service Slonest (Python, FastAPI). Menangani bagian AI yang berjalan di server:

- **`POST /v1/story`**: cerita mini 3–4 kalimat + baris `PERTANYAAN: ...` dari Ollama (`qwen2.5:3b`), dialirkan kata demi kata sebagai `text/plain`.
- **Circuit breaker 6 detik**: kalau token pertama dari Ollama tidak datang dalam `STORY_TIMEOUT_S`, atau Ollama error, layanan menyajikan cerita cadangan lokal yang memuat nama benda. Klien tidak pernah menerima error 5xx dari endpoint ini.
- **`GET /health/live`** dan **`GET /health/ready`** (`checks.ollama`: `up` / `model_missing` / `down`).
- **`scripts/export_yolo.py`**: ekspor YOLOv8n ke ONNX untuk deteksi benda di browser (frontend).

Deteksi benda tetap berjalan di browser anak (onnxruntime-web), jadi foto tidak pernah dikirim ke server. Layanan ini hanya menerima teks nama benda.

## Prasyarat

- Python 3.12+
- [uv](https://docs.astral.sh/uv/) (`winget install astral-sh.uv` atau `pip install uv`)

## Menjalankan

```powershell
Copy-Item .env.example .env
uv sync
npm run dev -w @slonest/ai      # atau: uv run uvicorn slonest_ai.main:app --reload --port 8000
```

Dokumentasi OpenAPI ada di http://localhost:8000/docs (dimatikan saat `APP_ENV=production`).

```powershell
curl -N -X POST http://localhost:8000/v1/story -H "Content-Type: application/json" -d '{"objectName":"Gelas"}'
```

## Perintah

| Perintah | Fungsi |
|---|---|
| `uv run pytest` | Test (Ollama di-mock, tidak perlu LLM aktif) |
| `uv run ruff check . && uv run ruff format --check .` | Lint + format |
| `uv run mypy` | Type check (strict) |
| `uv run --extra vision python scripts/export_yolo.py` | Ekspor `yolov8n.onnx` ke `apps/frontend/public/models/` |

Semua perintah juga tersedia lewat npm/Turborepo (`npm run test -w @slonest/ai`, `npm run test` di root).

## Struktur

```
src/slonest_ai/
  main.py            create_app(): FastAPI, lifespan (httpx client), CORS, router
  config.py          Settings (pydantic-settings, dibaca dari env / .env)
  api/               Router HTTP: health, story; deps.py untuk dependency injection
  story/
    prompt.py        Prompt cerita untuk anak 6-12 tahun
    service.py       Streaming Ollama + circuit breaker
    fallback.py      Bank cerita cadangan lokal
scripts/export_yolo.py
tests/
```
