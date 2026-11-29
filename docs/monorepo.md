<div align="center">

<img src="../apps/frontend/public/icons/icon-512.png" alt="Slonest" width="120" />

# Slonest

**Slow the scroll, bring out their best.**

Web app anti-doomscrolling dua layar untuk Ibu dan anak usia 6–12 tahun.
*Techcomfest 2027 · Sub-Tema 3: Smart Lifestyle & Digital Wellbeing (SDG 3)*

</div>

---

## Monorepo

| Workspace | Stack | Port | Isi |
|---|---|---|---|
| [`apps/frontend`](../apps/frontend) | Next.js 15, React 19, Tailwind, PWA | 3000 | Landing page, Mode Ibu/Anak, `/simulasi`, Buku Kenangan. Saat ini juga masih menjalankan Socket.IO dan API route. Lihat [README utama](../README.md). |
| [`apps/backend`](../apps/backend) | Fastify 5, Socket.IO, Drizzle + PostgreSQL, JavaScript (ESM) | 4000 | REST API + realtime room 2 layar |
| [`apps/ai`](../apps/ai) | FastAPI, Ollama (`qwen2.5:3b`), Python 3.12, uv | 8000 | Generasi cerita (streaming + circuit breaker 6 detik), ekspor YOLOv8n ONNX |
| [`packages/contracts`](../packages/contracts) | JavaScript + Zod + JSDoc | – | Kontrak event Socket.IO & tipe data bersama |

```mermaid
flowchart LR
  FE["apps/frontend<br/>Next.js PWA<br/>YOLOv8n di browser"] -- Socket.IO / REST --> BE["apps/backend<br/>Fastify + Socket.IO"]
  BE -- SQL --> PG[(PostgreSQL)]
  BE -- "POST /v1/story" --> AI["apps/ai<br/>FastAPI"]
  AI -- stream --> OL[Ollama<br/>qwen2.5:3b]
  C["packages/contracts"] -.-> FE
  C -.-> BE
```

Tooling: **npm workspaces** + **Turborepo** (task graph & cache), ESLint + Prettier (JavaScript), Ruff + mypy + pytest (Python).

## Prasyarat

- Node.js **22.12+** (lihat `.nvmrc`), npm 10
- Python 3.12+ dan [uv](https://docs.astral.sh/uv/) untuk `apps/ai` (`winget install astral-sh.uv`)
- Docker (PostgreSQL & Ollama)

## Mulai

```powershell
npm install
cd apps/ai; uv sync; cd ../..

Copy-Item apps/frontend/.env.example apps/frontend/.env
Copy-Item apps/backend/.env.example  apps/backend/.env
Copy-Item apps/ai/.env.example       apps/ai/.env

npm run infra:up                        # PostgreSQL + Ollama
docker exec slonest-ollama ollama pull qwen2.5:3b
```

| Perintah (root) | Fungsi |
|---|---|
| `npm run dev` | Jalankan semua aplikasi |
| `npm run dev:frontend` / `dev:backend` / `dev:ai` | Jalankan satu aplikasi |
| `npm run build` | Build frontend (backend & contracts berjalan langsung tanpa build) |
| `npm run test` / `lint` / `typecheck` | Cek kualitas di semua workspace |
| `npm run infra:up` / `infra:down` | PostgreSQL + Ollama via Docker Compose |
| `docker compose --profile apps up -d --build` | Infra + backend + AI dalam container |

Perintah untuk satu workspace: `npm run <script> -w <nama>`, contoh `npm run test -w @slonest/backend`.

## Struktur

```
apps/
  frontend/        Next.js PWA (landing page, Mode Ibu/Anak, simulasi)
  backend/         Fastify + Socket.IO + Drizzle
  ai/              FastAPI + Ollama, skrip ekspor YOLO
packages/
  contracts/       Kontrak Socket.IO & tipe bersama
docker-compose.yml PostgreSQL, Ollama (+ backend & ai via profile "apps")
turbo.json         Pipeline task Turborepo
eslint.config.mjs  Konfigurasi ESLint bersama
```

## Status

Frontend dipindah ke `apps/frontend` tanpa perubahan isi dan tetap berjalan mandiri (`server.mjs` + API route). Backend dan AI service sudah punya fondasi, health check, dan test. Pemindahan logika room, `/api/memories`, `/api/push`, dan `/api/story` dari frontend ke backend/AI menjadi langkah berikutnya.
