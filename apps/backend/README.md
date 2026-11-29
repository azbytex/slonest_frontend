# @slonest/backend

Backend Slonest (Node.js 22, JavaScript ESM): REST API + Socket.IO realtime untuk sinkronisasi 2 layar Ibu dan Anak, dengan PostgreSQL untuk Buku Kenangan.

| Bagian | Pilihan |
|---|---|
| HTTP | Fastify 5 (`@fastify/helmet`, `@fastify/cors`, `@fastify/sensible`) |
| Realtime | Socket.IO 4, nama event dari `@slonest/contracts` |
| Database | PostgreSQL + Drizzle ORM, migrasi SQL di `drizzle/` |
| Konfigurasi | Zod (`src/config/env.js`): server menolak start jika env tidak valid |
| Logging | Pino (pretty di development, JSON di production) |
| Test | Vitest + `app.inject()` + `socket.io-client` |

## Menjalankan

```powershell
Copy-Item .env.example .env
npm run infra:up                       # di root: PostgreSQL + Ollama via Docker
npm run db:migrate -w @slonest/backend
npm run dev -w @slonest/backend        # http://localhost:4000
```

## Endpoint

| Rute | Fungsi |
|---|---|
| `GET /health/live` | Proses hidup |
| `GET /health/ready` | Siap melayani; 503 jika PostgreSQL tidak bisa dihubungi |
| `/socket.io` | Socket.IO (event: lihat `packages/contracts/src/events.js`) |

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Dev server dengan reload (`node --watch`) |
| `npm start` | Jalankan server (tanpa build step) |
| `npm run test` | Test |
| `npm run lint` | ESLint |
| `npm run db:generate` | Buat migrasi baru dari perubahan `src/db/schema.js` |
| `npm run db:migrate` | Terapkan migrasi ke database |

## Struktur

```
src/
  server.js            Entry point: load env, listen, graceful shutdown (SIGINT/SIGTERM)
  app.js               buildApp(env): daftar plugin & rute (dipakai juga oleh test)
  config/env.js        Skema env (Zod)
  plugins/db.js        Pool pg + Drizzle -> app.db, app.pg
  plugins/socket.js    Socket.IO -> app.io
  db/schema.js         Tabel Drizzle (memories)
  modules/<fitur>/     Rute REST per fitur (health; berikutnya memories, push, ...)
  realtime/            Handler Socket.IO (room 2 layar)
drizzle/               Migrasi SQL hasil drizzle-kit
test/
```

## Status migrasi dari frontend

Logika room (`room:*`, `phase:*`, `ketuk:nego`, `emergency:*`, `story:*`), `/api/memories`, dan `/api/push/*` masih berjalan di `apps/frontend` (`server.mjs` + API routes) dan belum diubah. Backend ini baru berisi fondasinya. Tabel `memories` dan nama event Socket.IO sudah disamakan, jadi logika itu bisa dipindah per modul tanpa mengubah kontrak.

Migrasi awal memakai `CREATE TABLE IF NOT EXISTS`, jadi aman dijalankan pada database yang tabelnya sudah dibuat oleh frontend.
