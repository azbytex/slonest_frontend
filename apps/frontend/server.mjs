import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import nextEnv from '@next/env';
import next from 'next';
import { Server as SocketIOServer } from 'socket.io';
import { closeDb, initDb, insertSavedMemory } from './src/lib/db.js';
import { familyIdFromKey } from './src/lib/familyAuth.js';
import { checkPhoto, normalizeMemoryEntry } from './src/lib/memoryEntry.js';
import { STORY_OPTIONS, buildStoryPrompt, msSinceOllamaUsed } from './src/lib/storyPrompt.js';
import { sendFamilyPush } from './src/lib/pushSender.js';

// Muat .env / .env.production sebelum membaca process.env di bawah.
// Tanpa ini PORT, TRUST_PROXY, dll. dari file .env diabaikan (Next baru
// memuatnya saat app.prepare()).
nextEnv.loadEnvConfig(process.cwd(), process.env.NODE_ENV !== 'production');

const dev = process.env.NODE_ENV !== 'production';
const bindHost = process.env.BIND_HOST || undefined;
const port = Number.parseInt(process.env.PORT || '3000', 10);

const app = next({ dev, dir: '.', hostname: bindHost || '0.0.0.0', port });
const handle = app.getRequestHandler();

/** @type {Map<string, any>} */
const rooms = new Map();
/** @type {Map<string, NodeJS.Timeout>} */
const negoTimers = new Map();
/** @type {Map<string, NodeJS.Timeout>} */
const redaTimers = new Map();

function generateUniqueCode() {
  for (let i = 0; i < 50; i += 1) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    if (!rooms.has(code)) return code;
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

// ── Batas tebak kode room ────────────────────────────────────────────────
// Kode 4 digit hanya 9000 kemungkinan, jadi percobaan yang gagal dibatasi dua lapis:
// - per koneksi (ketat): satu HP yang salah terus diblokir sendiri
// - per IP (longgar): banyak orang di WiFi venue yang sama (satu IP publik) tetap
//   bisa pairing, tapi pemindaian ribuan kode tetap butuh berjam-jam
// Di belakang reverse proxy (Nginx/Caddy) set TRUST_PROXY=1 agar IP
// asli dibaca dari X-Forwarded-For; tanpa itu semua klien terlihat satu IP.
const SOCKET_JOIN_FAIL_LIMIT = 8;
const JOIN_FAIL_LIMIT = Number.parseInt(process.env.JOIN_FAIL_LIMIT || '300', 10);
const JOIN_FAIL_WINDOW_MS = 10 * 60 * 1000;
const trustProxy = process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true';
/** @type {Map<string, { count: number, resetAt: number }>} */
const joinFailures = new Map();

function clientIp(socket) {
  if (trustProxy) {
    const forwarded = socket.handshake.headers['x-forwarded-for'];
    const first = String(Array.isArray(forwarded) ? forwarded[0] : forwarded || '')
      .split(',')[0]
      .trim();
    if (first) return first;
  }
  return socket.handshake.address || 'unknown';
}

function isJoinBlocked(socket, ip) {
  if ((socket.data.joinFails || 0) >= SOCKET_JOIN_FAIL_LIMIT) return true;
  const entry = joinFailures.get(ip);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    joinFailures.delete(ip);
    return false;
  }
  return entry.count >= JOIN_FAIL_LIMIT;
}

function recordJoinFailure(socket, ip) {
  socket.data.joinFails = (socket.data.joinFails || 0) + 1;
  const now = Date.now();
  const entry = joinFailures.get(ip);
  if (!entry || now > entry.resetAt) {
    joinFailures.set(ip, { count: 1, resetAt: now + JOIN_FAIL_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of joinFailures) {
    if (now > entry.resetAt) joinFailures.delete(ip);
  }
}, JOIN_FAIL_WINDOW_MS).unref();

const TOO_MANY_ATTEMPTS = 'Terlalu banyak percobaan kode. Tunggu beberapa menit lalu coba lagi ya.';

// ── Notifikasi push ke HP Anak (tetap muncul saat anak membuka TikTok/YouTube) ──
const PUSH_MESSAGES = {
  ketuk: (room) => ({
    type: 'ketuk',
    title: 'Ketukan lembut dari Ibu',
    body: room.parentNote || 'Ibu mengajak istirahat sebentar. Yuk buka Slonest.',
    url: '/anak',
  }),
  gelap: (room) => {
    const minutes = room.darkStartedAt ? Math.max(1, Math.round((Date.now() - room.darkStartedAt) / 60000)) : 0;
    return room.darkReminderCount > 0
      ? {
          type: 'gelap',
          title: 'Ibu masih menunggu',
          body: `Sudah ${minutes} menit sejak Ibu minta layar istirahat. Buka Slonest dan ketuk "Mengerti" ya.`,
          url: '/anak',
        }
      : {
          type: 'gelap',
          title: 'Ibu minta layar istirahat',
          body: 'Yuk taruh HP-nya sekarang. Buka Slonest dan ketuk "Mengerti" ya.',
          url: '/anak',
        };
  },
};

// ── Pengingat Mode Gelap ─────────────────────────────────────────────────
// Selama Mode Gelap aktif dan anak belum menekan "Mengerti", notifikasi dikirim
// ulang berkala (tidak cukup digeser sekali). Dibatasi agar tidak jadi spam.
const DARK_REMINDER_MS = Math.max(30, Number.parseInt(process.env.DARK_REMINDER_SEC || '90', 10) || 90) * 1000;
const DARK_REMINDER_MAX = Math.max(1, Number.parseInt(process.env.DARK_REMINDER_MAX || '10', 10) || 10);
/** @type {Map<string, NodeJS.Timeout>} */
const darkTimers = new Map();

function clearDarkReminder(code) {
  const existing = darkTimers.get(code);
  if (existing) {
    clearInterval(existing);
    darkTimers.delete(code);
  }
}

function startDarkReminder(io, code) {
  clearDarkReminder(code);
  const timer = setInterval(() => {
    const room = rooms.get(code);
    if (!room || !room.darkModeActive || room.darkAcked || room.darkReminderCount >= DARK_REMINDER_MAX) {
      clearDarkReminder(code);
      return;
    }
    room.darkReminderCount += 1;
    const familyId = familyIdFromKey(room.familyKey);
    if (!familyId) return;
    sendFamilyPush(familyId, { ...PUSH_MESSAGES.gelap(room), roomCode: code }, 'anak')
      .then((result) => io.to(code).emit('dark:reminder', { count: room.darkReminderCount, sent: result.sent }))
      .catch((err) => console.error('[push] pengingat gagal:', err.message));
  }, DARK_REMINDER_MS);
  darkTimers.set(code, timer);
}

/**
 * Kirim notifikasi ke semua HP Anak di keluarga room ini, lalu laporkan hasilnya
 * ke HP Ibu yang memicu (agar Ibu tahu notifikasi benar-benar sampai).
 */
function notifyAnak(room, kind, ibuSocket) {
  const familyId = familyIdFromKey(room.familyKey);
  if (!familyId) return;
  const payload = { ...PUSH_MESSAGES[kind](room), roomCode: room.code };
  sendFamilyPush(familyId, payload, 'anak')
    .then((result) => ibuSocket?.emit('push:result', { kind, ...result }))
    .catch((err) => {
      console.error('[push]', err.message);
      ibuSocket?.emit('push:result', { kind, configured: true, total: 0, sent: 0, error: true });
    });
}

const FAMILY_KEY_PATTERN = /^[a-f0-9]{32}$/;

/** Kunci keluarga dari HP Ibu; dibuat baru jika tidak valid. Tidak pernah ikut room:state. */
function resolveFamilyKey(candidate) {
  const key = typeof candidate === 'string' ? candidate.trim().toLowerCase() : '';
  return FAMILY_KEY_PATTERN.test(key) ? key : randomBytes(16).toString('hex');
}

function createInitialRoom(code, familyKey) {
  return {
    code,
    familyKey,
    lastActiveAt: Date.now(),
    phase: 'pairing',
    phaseBeforeDark: 'connected',
    ibuConnected: false,
    anakConnected: false,
    darkModeActive: false,
    darkAcked: false,
    darkStartedAt: null,
    darkAckedAt: null,
    darkReminderCount: 0,
    negoUsed: false,
    negoRemainingSec: 0,
    redaRemainingSec: 120,
    settings: {
      redaDurationMin: 2,
      negoAllowed: true,
      localDetectionEnabled: true,
    },
    parentNote: 'Ibu mengajak istirahat sebentar. Tuntaskan satu tontonan dengan tenang.',
    lastEvent: 'room:create',
    currentStory: null,
    memories: [],
  };
}

function serializeRoom(room) {
  return {
    code: room.code,
    phase: room.phase,
    ibuConnected: room.ibuConnected,
    anakConnected: room.anakConnected,
    darkModeActive: room.darkModeActive,
    darkAcked: room.darkAcked,
    darkStartedAt: room.darkStartedAt,
    darkAckedAt: room.darkAckedAt,
    darkReminderCount: room.darkReminderCount,
    negoUsed: room.negoUsed,
    negoRemainingSec: room.negoRemainingSec,
    redaRemainingSec: room.redaRemainingSec,
    settings: { ...room.settings },
    parentNote: room.parentNote,
    lastEvent: room.lastEvent,
    currentStory: room.currentStory,
    memories: room.memories,
  };
}

function clearNegoTimer(code) {
  const existing = negoTimers.get(code);
  if (existing) {
    clearInterval(existing);
    negoTimers.delete(code);
  }
}

function clearRedaTimer(code) {
  const existing = redaTimers.get(code);
  if (existing) {
    clearInterval(existing);
    redaTimers.delete(code);
  }
}

function startRedaCountdown(io, code, room) {
  clearNegoTimer(code);
  clearRedaTimer(code);
  room.redaRemainingSec = (room.settings?.redaDurationMin || 2) * 60;
  const timer = setInterval(() => {
    const current = rooms.get(code);
    if (!current || current.phase !== 'reda') {
      clearRedaTimer(code);
      return;
    }
    current.redaRemainingSec = Math.max(0, current.redaRemainingSec - 1);
    io.to(code).emit('reda:tick', { remainingSec: current.redaRemainingSec });

    if (current.redaRemainingSec <= 0) {
      clearRedaTimer(code);
      current.phase = 'beralih';
      current.phaseBeforeDark = 'beralih';
      current.lastEvent = 'phase:beralih';
      const nextState = serializeRoom(current);
      io.to(code).emit('phase:beralih', { state: nextState });
      io.to(code).emit('room:state', nextState);
    }
  }, 1000);
  redaTimers.set(code, timer);
}

// ── Pembersihan room ─────────────────────────────────────────────────────
// Room hanya ada di memori. Room tanpa koneksi yang menganggur lebih dari
// ROOM_IDLE_MINUTES dihapus agar RAM tidak terus naik saat demo seharian.
const ROOM_IDLE_MS = Number.parseInt(process.env.ROOM_IDLE_MINUTES || '60', 10) * 60 * 1000;
const ROOM_SWEEP_MS = 5 * 60 * 1000;

function sweepIdleRooms(io) {
  const now = Date.now();
  let removed = 0;
  for (const [code, room] of rooms) {
    const connected = io.sockets.adapter.rooms.get(code)?.size || 0;
    if (connected === 0 && now - (room.lastActiveAt || 0) > ROOM_IDLE_MS) {
      clearNegoTimer(code);
      clearRedaTimer(code);
      clearDarkReminder(code);
      rooms.delete(code);
      removed += 1;
    }
  }
  if (removed > 0) {
    console.log(`> Membersihkan ${removed} room menganggur (tersisa ${rooms.size}).`);
  }
}

/** Apakah masih ada koneksi lain dengan peran yang sama di room ini? */
function roleStillConnected(io, code, role, exceptSocketId) {
  const ids = io.sockets.adapter.rooms.get(code);
  if (!ids) return false;
  for (const id of ids) {
    if (id === exceptSocketId) continue;
    if (io.sockets.sockets.get(id)?.data.role === role) return true;
  }
  return false;
}

process.on('unhandledRejection', (err) => {
  console.error('[unhandledRejection]', err);
});

app.prepare().then(async () => {
  try {
    await initDb();
    console.log('> PostgreSQL siap (tabel memories terverifikasi).');
  } catch (err) {
    console.warn('> Peringatan: gagal koneksi PostgreSQL saat startup, akan dicoba ulang saat request API:', err.message);
  }

  const httpServer = createServer((req, res) => {
    handle(req, res);
  });

  const io = new SocketIOServer(httpServer, {
    path: '/socket.io',
    addTrailingSlash: false,
    // Foto dikecilkan di HP (~100-300 KB), tapi beri ruang untuk foto cadangan
    maxHttpBufferSize: 4 * 1024 * 1024,
  });

  setInterval(() => sweepIdleRooms(io), ROOM_SWEEP_MS).unref();

  io.on('connection', (socket) => {
    // Satu handler yang error tidak boleh menjatuhkan server untuk semua orang
    const on = (event, handler) => {
      socket.on(event, (...args) => {
        const fail = (err) => {
          console.error(`[socket ${event}]`, err);
          const callback = args[args.length - 1];
          if (typeof callback === 'function') {
            try {
              callback({ ok: false, error: 'Ada gangguan kecil, coba lagi ya.' });
            } catch {
              // ignore
            }
          }
        };
        try {
          const result = handler(...args);
          // Handler async (mis. simpan ke database): tangkap error-nya juga
          if (result && typeof result.then === 'function') result.catch(fail);
        } catch (err) {
          fail(err);
        } finally {
          const room = rooms.get(socket.data.roomCode);
          if (room) room.lastActiveAt = Date.now();
        }
      });
    };

    on('room:create', (payload, callback) => {
      const requested = typeof payload?.preferredCode === 'string' ? payload.preferredCode.trim() : '';
      const code = requested && /^\d{4}$/.test(requested) && !rooms.has(requested)
        ? requested
        : generateUniqueCode();

      const familyKey = resolveFamilyKey(payload?.familyKey);
      const room = createInitialRoom(code, familyKey);
      room.ibuConnected = true;
      rooms.set(code, room);

      socket.join(code);
      socket.data.roomCode = code;
      socket.data.role = 'ibu';

      const state = serializeRoom(room);
      socket.emit('room:created', { code, state, familyKey });
      socket.emit('room:state', state);
      if (typeof callback === 'function') {
        callback({ ok: true, code, state, familyKey });
      }
    });

    on('room:join', (payload, callback) => {
      const code = String(payload?.code || '').trim();
      const role = payload?.role === 'ibu' ? 'ibu' : 'anak';

      if (!/^\d{4}$/.test(code)) {
        if (typeof callback === 'function') {
          callback({ ok: false, error: 'Masukkan kode 4 digit yang valid.' });
        }
        return;
      }

      const ip = clientIp(socket);
      if (isJoinBlocked(socket, ip)) {
        if (typeof callback === 'function') {
          callback({ ok: false, error: TOO_MANY_ATTEMPTS });
        }
        return;
      }

      const room = rooms.get(code);
      if (!room) {
        recordJoinFailure(socket, ip);
        if (typeof callback === 'function') {
          callback({ ok: false, error: 'Kode tidak ditemukan. Periksa kembali angka di HP Ibu ya.' });
        }
        return;
      }

      socket.join(code);
      socket.data.roomCode = code;
      socket.data.role = role;

      if (role === 'ibu') room.ibuConnected = true;
      if (role === 'anak') room.anakConnected = true;

      if (room.ibuConnected && room.anakConnected && room.phase === 'pairing') {
        room.phase = 'connected';
      }
      room.lastEvent = 'room:join';

      const state = serializeRoom(room);
      io.to(code).emit('room:joined', { code, role, state });
      io.to(code).emit('room:state', state);
      if (typeof callback === 'function') {
        callback({ ok: true, code, state, familyKey: room.familyKey });
      }
    });

    on('room:sync', (payload, callback) => {
      const code = String(payload?.code || '').trim();
      const role = payload?.role === 'ibu' ? 'ibu' : 'anak';
      const ip = clientIp(socket);
      if (isJoinBlocked(socket, ip)) {
        if (typeof callback === 'function') {
          callback({ ok: false, error: TOO_MANY_ATTEMPTS });
        }
        return;
      }
      const room = rooms.get(code);
      if (!room) {
        recordJoinFailure(socket, ip);
        if (typeof callback === 'function') {
          callback({ ok: false, error: 'Room belum dibuat.' });
        }
        return;
      }

      socket.join(code);
      socket.data.roomCode = code;
      socket.data.role = role;
      if (role === 'ibu') room.ibuConnected = true;
      if (role === 'anak') room.anakConnected = true;

      const state = serializeRoom(room);
      io.to(code).emit('room:state', state);
      if (typeof callback === 'function') {
        callback({ ok: true, code, state, familyKey: room.familyKey });
      }
    });

    on('room:settings', (payload, callback) => {
      const code = String(payload?.code || socket.data.roomCode || '').trim();
      const room = rooms.get(code);
      if (!room) {
        if (typeof callback === 'function') {
          callback({ ok: false, error: 'Room belum dibuat.' });
        }
        return;
      }

      const nextDur = payload?.settings?.redaDurationMin;
      if (nextDur === 1 || nextDur === 2 || nextDur === 3) {
        room.settings.redaDurationMin = nextDur;
        if (room.phase === 'pairing' || room.phase === 'connected' || room.phase === 'ketuk') {
          room.redaRemainingSec = nextDur * 60;
        }
      }
      if (typeof payload?.settings?.negoAllowed === 'boolean') {
        room.settings.negoAllowed = payload.settings.negoAllowed;
      }
      if (typeof payload?.settings?.localDetectionEnabled === 'boolean') {
        room.settings.localDetectionEnabled = payload.settings.localDetectionEnabled;
      }
      room.lastEvent = 'room:settings';

      const state = serializeRoom(room);
      io.to(code).emit('room:settings', { settings: state.settings, state });
      io.to(code).emit('room:state', state);
      if (typeof callback === 'function') {
        callback({ ok: true, code, state });
      }
    });

    on('phase:ketuk', (payload) => {
      const code = String(payload?.code || socket.data.roomCode || '').trim();
      const room = rooms.get(code);
      if (!room) return;

      clearNegoTimer(code);
      clearRedaTimer(code);
      room.darkModeActive = false;
      room.darkAcked = false;
      room.phase = 'ketuk';
      room.phaseBeforeDark = 'ketuk';
      room.redaRemainingSec = (room.settings?.redaDurationMin || 2) * 60;
      room.parentNote =
        (typeof payload?.message === 'string' ? payload.message.trim().slice(0, 200) : '') ||
        'Ibu mengajak istirahat sebentar. Tuntaskan satu tontonan dengan tenang.';
      room.lastEvent = 'phase:ketuk';

      const state = serializeRoom(room);
      io.to(code).emit('phase:ketuk', { message: room.parentNote, state });
      io.to(code).emit('room:state', state);
      if (socket.data.role === 'ibu') notifyAnak(room, 'ketuk', socket);
    });

    on('ketuk:nego', (payload) => {
      const code = String(payload?.code || socket.data.roomCode || '').trim();
      const room = rooms.get(code);
      if (!room || room.negoUsed || !room.settings?.negoAllowed) return;

      clearNegoTimer(code);
      clearRedaTimer(code);
      room.negoUsed = true;
      room.darkModeActive = false;
      room.darkAcked = false;
      room.phase = 'nego';
      room.phaseBeforeDark = 'nego';
      room.negoRemainingSec = 120;
      room.lastEvent = 'ketuk:nego';

      const state = serializeRoom(room);
      io.to(code).emit('ketuk:nego', { remainingSec: 120, state });
      io.to(code).emit('room:state', state);

      const timer = setInterval(() => {
        const current = rooms.get(code);
        if (!current || current.phase !== 'nego') {
          clearNegoTimer(code);
          return;
        }
        current.negoRemainingSec = Math.max(0, current.negoRemainingSec - 1);
        io.to(code).emit('nego:tick', { remainingSec: current.negoRemainingSec });

        if (current.negoRemainingSec <= 0) {
          clearNegoTimer(code);
          current.phase = 'reda';
          current.phaseBeforeDark = 'reda';
          current.lastEvent = 'phase:reda';
          startRedaCountdown(io, code, current);
          const nextState = serializeRoom(current);
          io.to(code).emit('phase:reda', { state: nextState });
          io.to(code).emit('room:state', nextState);
        }
      }, 1000);

      negoTimers.set(code, timer);
    });

    on('phase:reda', (payload) => {
      const code = String(payload?.code || socket.data.roomCode || '').trim();
      const room = rooms.get(code);
      if (!room) return;

      clearNegoTimer(code);
      clearRedaTimer(code);
      room.negoRemainingSec = 0;
      room.darkModeActive = false;
      room.darkAcked = false;
      room.phase = 'reda';
      room.phaseBeforeDark = 'reda';
      room.lastEvent = 'phase:reda';
      startRedaCountdown(io, code, room);

      const state = serializeRoom(room);
      io.to(code).emit('phase:reda', { state });
      io.to(code).emit('room:state', state);
    });

    on('emergency:dark', (payload) => {
      const code = String(payload?.code || socket.data.roomCode || '').trim();
      const room = rooms.get(code);
      if (!room) return;

      const active = Boolean(payload?.active);
      const turningOn = active && !room.darkModeActive;
      if (active) {
        clearNegoTimer(code);
        clearRedaTimer(code);
      }
      if (active && !room.darkModeActive && room.phase !== 'emergency_dark') {
        room.phaseBeforeDark = room.phase;
      }
      if (turningOn) {
        room.darkStartedAt = Date.now();
        room.darkAckedAt = null;
        room.darkReminderCount = 0;
      }
      if (turningOn && socket.data.role === 'ibu') notifyAnak(room, 'gelap', socket);
      room.darkModeActive = active;
      if (!active) {
        room.darkAcked = false;
        room.darkStartedAt = null;
        room.darkAckedAt = null;
        room.darkReminderCount = 0;
        clearDarkReminder(code);
      }
      room.phase = active ? 'emergency_dark' : room.phaseBeforeDark || 'connected';
      room.lastEvent = 'emergency:dark';

      const state = serializeRoom(room);
      io.to(code).emit('emergency:dark', { active, state });
      io.to(code).emit('room:state', state);
      // Ingatkan ulang berkala sampai anak menekan "Mengerti"
      if (turningOn && socket.data.role === 'ibu') startDarkReminder(io, code);
    });

    on('emergency:ack', (payload) => {
      const code = String(payload?.code || socket.data.roomCode || '').trim();
      const room = rooms.get(code);
      if (!room) return;

      if (!room.darkModeActive) return;
      if (!room.darkAcked) room.darkAckedAt = Date.now();
      room.darkAcked = true;
      room.lastEvent = 'emergency:ack';
      // Anak sudah merespons: hentikan pengingat
      clearDarkReminder(code);
      const state = serializeRoom(room);
      io.to(code).emit('room:state', state);
    });

    on('phase:beralih', (payload) => {
      const code = String(payload?.code || socket.data.roomCode || '').trim();
      const room = rooms.get(code);
      if (!room) return;

      clearNegoTimer(code);
      clearRedaTimer(code);
      room.negoRemainingSec = 0;
      room.redaRemainingSec = 0;
      room.darkModeActive = false;
      room.darkAcked = false;
      room.phase = 'beralih';
      room.phaseBeforeDark = 'beralih';
      room.lastEvent = 'phase:beralih';

      const state = serializeRoom(room);
      io.to(code).emit('phase:beralih', { state });
      io.to(code).emit('room:state', state);
    });

    on('story:preview', (payload) => {
      const code = String(payload?.code || socket.data.roomCode || '').trim();
      const room = rooms.get(code);
      if (!room) return;

      const photoDataUrl =
        typeof payload?.photoDataUrl === 'string' && payload.photoDataUrl
          ? payload.photoDataUrl
          : '/landing/step_03_beralih.webp';
      if (checkPhoto(photoDataUrl)) return;

      const story = {
        id: `preview-${Date.now()}`,
        objectName: String(payload?.objectName || 'Benda di Rumah').slice(0, 120),
        photoDataUrl,
        storyText: String(payload?.storyText || '').slice(0, 4000),
        chatQuestion: String(payload?.chatQuestion || '').slice(0, 4000),
        createdAt: new Date().toISOString(),
      };

      room.currentStory = story;
      room.lastEvent = 'story:preview';

      // Satu kiriman saja (room:state); foto ini dipakai ulang saat "Simpan"
      io.to(code).emit('room:state', serializeRoom(room));
    });

    // Simpan kenangan: foto cukup dikirim sekali. Kalau HP Anak menandai
    // `photoFromPreview`, server memakai foto dari `story:preview` sebelumnya.
    // Balasan: { ok, saved } — jika saved=false, HP Anak menyimpan lewat HTTP.
    on('story:synced', async (payload, callback) => {
      const reply = typeof callback === 'function' ? callback : () => {};
      const code = String(payload?.code || socket.data.roomCode || '').trim();
      const room = rooms.get(code);
      if (!room) {
        reply({ ok: false, saved: false, error: 'Room tidak ditemukan.' });
        return;
      }

      let photoDataUrl = payload?.photoDataUrl;
      if (!photoDataUrl && payload?.photoFromPreview) {
        const preview = room.currentStory;
        if (!preview?.id?.startsWith('preview-') || !preview.photoDataUrl) {
          // Server tidak punya foto preview (mis. baru restart): minta kirim foto
          reply({ ok: false, saved: false, needPhoto: true });
          return;
        }
        photoDataUrl = preview.photoDataUrl;
      }

      const checked = normalizeMemoryEntry({ ...payload, photoDataUrl, roomCode: code });
      if (!checked.ok) {
        reply({ ok: false, saved: false, error: checked.error });
        return;
      }
      const story = checked.entry;

      room.currentStory = story;
      room.memories = [];
      room.darkModeActive = false;
      room.phase = 'simpan';
      room.phaseBeforeDark = 'simpan';
      room.lastEvent = 'story:synced';
      // HP Ibu menambahkan kenangan dari room:state ini (satu kiriman foto)
      io.to(code).emit('room:state', serializeRoom(room));

      let saved = false;
      const familyId = familyIdFromKey(room.familyKey);
      if (familyId) {
        try {
          saved = Boolean(await insertSavedMemory(familyId, story));
        } catch (err) {
          console.error('[story:synced] gagal menyimpan ke database:', err.message);
        }
      }
      reply({ ok: true, saved });
    });

    on('memory:clear', (payload) => {
      const code = String(payload?.code || socket.data.roomCode || '').trim();
      const room = rooms.get(code);
      if (!room) return;
      room.memories = [];
      room.currentStory = null;
      room.lastEvent = 'memory:delete';
      io.to(code).emit('room:state', serializeRoom(room));
      io.to(code).emit('memories:sync', { type: 'clear' });
    });

    on('memory:delete', (payload) => {
      const code = String(payload?.code || socket.data.roomCode || '').trim();
      const id = String(payload?.id || '').trim();
      if (!id) return;
      const room = rooms.get(code);
      if (!room) return;
      room.memories = room.memories.filter((m) => m.id !== id);
      if (room.currentStory?.id === id) {
        room.currentStory = room.memories[0] || null;
      }
      room.lastEvent = 'memory:delete';
      io.to(code).emit('room:state', serializeRoom(room));
      io.to(code).emit('memories:sync', { type: 'delete', id });
    });

    on('room:reset', (payload) => {
      const code = String(payload?.code || socket.data.roomCode || '').trim();
      const room = rooms.get(code);
      if (!room) return;

      clearNegoTimer(code);
      clearRedaTimer(code);
      const keepPaired = payload?.keepPaired !== false;
      if (!keepPaired) {
        room.anakConnected = false;
      }
      room.phase = keepPaired && room.ibuConnected && room.anakConnected ? 'connected' : 'pairing';
      room.phaseBeforeDark = room.phase;
      room.darkModeActive = false;
      room.darkAcked = false;
      room.negoUsed = false;
      room.negoRemainingSec = 0;
      room.redaRemainingSec = (room.settings?.redaDurationMin || 2) * 60;
      room.currentStory = null;
      room.lastEvent = 'room:reset';

      const state = serializeRoom(room);
      io.to(code).emit('room:state', state);
    });

    on('disconnect', () => {
      const code = socket.data.roomCode;
      const role = socket.data.role;
      if (!code || !rooms.has(code)) return;
      const room = rooms.get(code);
      // Saat HP sudah tersambung ulang lewat koneksi baru, jangan tandai terputus
      if (roleStillConnected(io, code, role, socket.id)) return;
      if (role === 'ibu') room.ibuConnected = false;
      if (role === 'anak') room.anakConnected = false;
      room.lastActiveAt = Date.now();
      io.to(code).emit('room:state', serializeRoom(room));
    });
  });

  const onListening = () => {
    const addr = httpServer.address();
    const hostLabel = typeof addr === 'object' && addr ? addr.address : bindHost || 'dual-stack';
    console.log(`> Slonest PWA & Socket.IO siap di http://localhost:${port} (bind ${hostLabel}:${port})`);
  };

  if (bindHost) {
    httpServer.listen(port, bindHost, onListening);
  } else {
    httpServer.listen(port, onListening);
  }

  // Pemanasan model AI: muat ke RAM saat start & cek berkala, TANPA batas 6 detik.
  // Di CPU, memuat model butuh ~6 detik; kalau hanya dimuat oleh permintaan cerita
  // (yang dibatalkan setelah 6 detik), model tidak pernah sempat tinggal di RAM.
  const ollamaBase = (process.env.OLLAMA_URL || '').replace(/\/+$/, '');
  const WARM_INTERVAL_MS = 4 * 60 * 1000;
  if (ollamaBase) {
    let warming = false;
    let ollamaWarmLogged = false;
    const warmOllama = async () => {
      if (warming) return;
      // AI baru saja dipakai anak: model & awalan prompt pasti masih hangat,
      // jangan berebut CPU dengan cerita yang sedang dibuat
      if (ollamaWarmLogged && msSinceOllamaUsed() < WARM_INTERVAL_MS) return;
      warming = true;
      try {
        const res = await fetch(`${ollamaBase}/api/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          // Memuat model sekaligus "menghafal" awalan prompt cerita (opsi sama
          // dengan /api/story), cukup 1 token agar cepat selesai
          body: JSON.stringify({
            model: process.env.OLLAMA_MODEL || 'qwen2.5:3b',
            prompt: buildStoryPrompt('Buku'),
            stream: false,
            keep_alive: -1,
            options: { ...STORY_OPTIONS, num_predict: 1 },
          }),
          signal: AbortSignal.timeout(180000),
        });
        await res.text();
        if (res.ok && !ollamaWarmLogged) {
          ollamaWarmLogged = true;
          console.log('> Model AI siap di RAM.');
        }
      } catch {
        // Ollama belum siap / model belum diunduh: dicoba lagi di putaran berikutnya
      } finally {
        warming = false;
      }
    };
    setTimeout(warmOllama, 3000).unref();
    setInterval(warmOllama, WARM_INTERVAL_MS).unref();
  }

  // Mati dengan rapi saat restart/deploy (PM2, Docker, systemd kirim SIGTERM)
  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`> ${signal} diterima, menutup server...`);
    for (const code of rooms.keys()) {
      clearNegoTimer(code);
      clearRedaTimer(code);
      clearDarkReminder(code);
    }
    const forceExit = setTimeout(() => process.exit(0), 8000);
    forceExit.unref();
    io.close(() => {
      closeDb()
        .catch(() => {})
        .finally(() => process.exit(0));
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
});

