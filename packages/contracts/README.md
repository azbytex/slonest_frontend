# @slonest/contracts

Satu sumber kebenaran untuk kontrak antar-aplikasi di monorepo Slonest (JavaScript ESM, tanpa build step):

- `SOCKET_EVENTS`: nama event Socket.IO 2 layar (Tabel 4.3 dokumen konsep). Nama event dan bentuk payload diambil dari `apps/frontend/server.mjs` yang sudah berjalan.
- Skema Zod: `roomCodeSchema`, `roomSettingsSchema`, `storySchema`, `phaseSchema`, `roleSchema`, `storyRequestSchema` (body `POST /v1/story` ke AI service). Pakai `schema.safeParse(payload)` untuk validasi payload dari klien.
- Typedef JSDoc: `RoomState`, `Story`, `RoomSettings`, `Phase`, `Role`, `Ack`, `SocketData`, untuk autocomplete di editor.

```js
import { SOCKET_EVENTS, roomCodeSchema } from '@slonest/contracts';

/** @type {import('@slonest/contracts').RoomState} */
let state;
```
