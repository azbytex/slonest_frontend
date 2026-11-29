/**
 * Smoke test Slonest — jalankan sebelum deploy atau sebelum demo.
 *
 *   npm run test:smoke -w slonest-pwa                      # ke http://localhost:3000
 *   BASE_URL=https://slonest.example.com npm run test:smoke -w slonest-pwa
 *   SMOKE_FAMILIES=100 npm run test:smoke -w slonest-pwa   # uji beban lebih besar
 *
 * Menguji: health, keamanan kunci keluarga, pairing, alur lengkap sampai simpan
 * kenangan, ketahanan terhadap payload aneh & request raksasa, dan sambung ulang.
 * Semua kenangan yang dibuat tes dihapus lagi di akhir.
 */
import { randomBytes } from 'node:crypto';
import { io } from 'socket.io-client';

const BASE = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const FAMILIES = Number.parseInt(process.env.SMOKE_FAMILIES || '20', 10);

let failures = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!cond) failures += 1;
};
const sockets = [];
const createdKeys = [];
const conn = () => {
  const s = io(BASE, { path: '/socket.io', transports: ['websocket'], forceNew: true, reconnection: false });
  sockets.push(s);
  return s;
};
const emit = (s, ev, payload) =>
  new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timeout ${ev}`)), 15000);
    s.emit(ev, payload, (res) => {
      clearTimeout(t);
      resolve(res);
    });
  });
const waitFor = (s, ev, pred = () => true, ms = 15000) =>
  new Promise((resolve, reject) => {
    const handler = (x) => {
      if (pred(x)) {
        clearTimeout(t);
        s.off(ev, handler);
        resolve(x);
      }
    };
    const t = setTimeout(() => {
      s.off(ev, handler);
      reject(new Error(`timeout menunggu ${ev}`));
    }, ms);
    s.on(ev, handler);
  });
const api = (path, { key, method = 'GET', body, headers = {} } = {}) =>
  fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(key ? { 'X-Slonest-Family': key } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  }).then(async (r) => ({ status: r.status, json: await r.json().catch(() => null) }));
const newKey = () => {
  const key = randomBytes(16).toString('hex');
  createdKeys.push(key);
  return key;
};
const median = (arr) => [...arr].sort((a, b) => a - b)[Math.floor(arr.length / 2)];
const PHOTO = `data:image/jpeg;base64,${randomBytes(110 * 1024).toString('base64')}`;

async function runFamily(i, timings) {
  const t0 = Date.now();
  const key = newKey();
  const ibu = conn();
  const anak = conn();
  const room = await emit(ibu, 'room:create', { familyKey: key });
  const joined = await emit(anak, 'room:join', { code: room.code, role: 'anak' });
  if (!joined?.ok || joined.familyKey !== key) throw new Error('pairing gagal');

  const ketuk = waitFor(anak, 'room:state', (s) => s.phase === 'ketuk');
  ibu.emit('phase:ketuk', { code: room.code });
  await ketuk;
  const beralih = waitFor(anak, 'room:state', (s) => s.phase === 'beralih');
  ibu.emit('phase:reda', { code: room.code });
  ibu.emit('phase:beralih', { code: room.code });
  await beralih;

  const storyRes = await fetch(`${BASE}/api/story`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ objectName: 'Buku' }),
  });
  const storyText = (await storyRes.text()).trim();
  if (!storyText) throw new Error('cerita kosong');

  // Alur asli aplikasi: foto dikirim SEKALI lewat preview, lalu "Simpan" memakai ulang foto itu
  const ibuGotPreview = waitFor(ibu, 'room:state', (s) => s.currentStory?.id?.startsWith('preview-'), 30000);
  anak.emit('story:preview', { code: room.code, objectName: 'Buku', photoDataUrl: PHOTO, storyText, chatQuestion: 'q' });
  await ibuGotPreview;

  const id = `story-smoke-${i}-${Date.now()}`;
  const ibuGotSaved = waitFor(ibu, 'room:state', (s) => s.phase === 'simpan' && s.currentStory?.id === id, 30000);
  const ack = await emit(anak, 'story:synced', { id, code: room.code, objectName: 'Buku', storyText, chatQuestion: 'q', photoFromPreview: true });
  if (!ack?.saved) throw new Error(`simpan lewat socket gagal (${ack?.error || 'saved=false'})`);
  const savedState = await ibuGotSaved;
  if (savedState.currentStory.photoDataUrl !== PHOTO) throw new Error('foto preview tidak terpakai saat simpan');
  const list = await api('/api/memories', { key });
  if (list.json?.memories?.length !== 1) throw new Error('kenangan tidak terlihat oleh keluarganya');
  if (list.json.memories[0].photoDataUrl !== PHOTO) throw new Error('foto di database tidak sama');
  timings.push(Date.now() - t0);
}

async function main() {
  console.log(`Smoke test ke ${BASE} (${FAMILIES} keluarga bersamaan)\n`);

  // 1. Health
  const health = await api('/api/health').catch(() => ({ status: 0 }));
  ok(health.status === 200 && health.json?.database === 'ok', `server & database sehat (/api/health ${health.status}, database: ${health.json?.database ?? '-'})`);

  // 2. Keamanan API
  ok((await api('/api/memories')).status === 401, 'GET /api/memories tanpa kunci ditolak (401)');
  ok((await api('/api/memories?all=1', { method: 'DELETE' })).status === 401, 'hapus-semua tanpa kunci ditolak (401)');
  ok((await api('/api/push/send', { method: 'POST', body: {} })).status === 401, 'kirim notifikasi tanpa kunci ditolak (401)');
  const keyA = newKey();
  const keyB = newKey();
  const savedA = await api('/api/memories', { key: keyA, method: 'POST', body: { id: `story-smoke-a-${Date.now()}`, objectName: 'Bola', storyText: 'A', photoDataUrl: '/landing/step_04_simpan.webp' } });
  ok(savedA.status === 200, 'keluarga A bisa menyimpan kenangan');
  ok((await api('/api/memories', { key: keyB })).json?.memories?.length === 0, 'keluarga B tidak melihat kenangan keluarga A');
  const huge = 'x'.repeat(5 * 1024 * 1024);
  const bigRes = await api('/api/memories', { key: keyA, method: 'POST', body: { objectName: 'x', storyText: 'y', photoDataUrl: huge } }).catch(() => ({ status: 0 }));
  ok(bigRes.status === 413, `request raksasa (5 MB) ditolak tanpa diproses (status ${bigRes.status})`);

  // 3. Alur lengkap, banyak keluarga bersamaan
  const timings = [];
  const start = Date.now();
  const results = await Promise.allSettled(Array.from({ length: FAMILIES }, (_, i) => runFamily(i, timings)));
  const failed = results.filter((r) => r.status === 'rejected');
  ok(failed.length === 0, `${FAMILIES} keluarga pairing -> cerita -> simpan bersamaan: ${FAMILIES - failed.length} sukses${failed.length ? `, gagal: ${failed[0].reason.message}` : ''}`);
  if (timings.length) console.log(`      median ${median(timings)} ms per keluarga, total ${((Date.now() - start) / 1000).toFixed(1)} dtk`);

  // 3b. Server belum punya foto preview (mis. baru restart): minta HP Anak kirim foto
  {
    const key = newKey();
    const ibu = conn();
    const anak = conn();
    const room = await emit(ibu, 'room:create', { familyKey: key });
    await emit(anak, 'room:join', { code: room.code, role: 'anak' });
    const noPreview = await emit(anak, 'story:synced', { id: `story-smoke-np-${Date.now()}`, code: room.code, objectName: 'Buku', storyText: 'x', photoFromPreview: true });
    const withPhoto = await emit(anak, 'story:synced', { id: `story-smoke-np-${Date.now()}`, code: room.code, objectName: 'Buku', storyText: 'x', photoDataUrl: PHOTO });
    ok(noPreview?.needPhoto === true && withPhoto?.saved === true, 'tanpa foto preview: server minta foto, lalu tersimpan setelah foto dikirim');
  }

  // 4. Payload aneh tidak menjatuhkan server
  const evil = conn();
  const created = await emit(evil, 'room:create', { preferredCode: 1234, familyKey: newKey() });
  evil.emit('phase:ketuk', { code: created?.code, message: 12345 });
  evil.emit('room:settings', null);
  evil.emit('story:synced', 'bukan-objek');
  await new Promise((r) => setTimeout(r, 500));
  const alive = (await api('/api/health').catch(() => ({ status: 0 }))).status;
  ok(created?.ok && alive === 200, 'payload aneh (angka, null, string) tidak menjatuhkan server');

  // 5. Sambung ulang (WiFi putus-sambung)
  const key = newKey();
  const ibu = conn();
  const anakLama = conn();
  const room = await emit(ibu, 'room:create', { familyKey: key });
  await emit(anakLama, 'room:join', { code: room.code, role: 'anak' });
  const anakBaru = conn();
  const resync = await emit(anakBaru, 'room:sync', { code: room.code, role: 'anak' });
  anakLama.disconnect();
  await new Promise((r) => setTimeout(r, 500));
  const after = await emit(ibu, 'room:sync', { code: room.code, role: 'ibu' });
  ok(resync?.ok && after?.state?.anakConnected === true, 'HP Anak yang tersambung ulang tetap terhitung tersambung');
}

try {
  await main();
} catch (err) {
  failures += 1;
  console.log(`FAIL  tes berhenti: ${err.message}`);
} finally {
  sockets.forEach((s) => s.close());
  await Promise.all(createdKeys.map((key) => api('/api/memories?all=1', { key, method: 'DELETE' }).catch(() => null)));
  console.log(`\n${failures === 0 ? 'SEMUA LOLOS' : `${failures} TES GAGAL`} (data tes sudah dibersihkan)`);
  process.exit(failures === 0 ? 0 : 1);
}
