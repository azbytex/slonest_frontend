import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import next from 'next';
import { Server as SocketIOServer } from 'socket.io';
import { initDb } from './src/lib/db.js';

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
    phase: 'pairing',
    phaseBeforeDark: 'connected',
    ibuConnected: false,
    anakConnected: false,
    darkModeActive: false,
    darkAcked: false,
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
  });

  io.on('connection', (socket) => {
    socket.on('room:create', (payload, callback) => {
      const requested = payload?.preferredCode?.trim();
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

    socket.on('room:join', (payload, callback) => {
      const code = String(payload?.code || '').trim();
      const role = payload?.role === 'ibu' ? 'ibu' : 'anak';

      if (!/^\d{4}$/.test(code)) {
        if (typeof callback === 'function') {
          callback({ ok: false, error: 'Masukkan kode 4 digit yang valid.' });
        }
        return;
      }

      const room = rooms.get(code);
      if (!room) {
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

    socket.on('room:sync', (payload, callback) => {
      const code = String(payload?.code || '').trim();
      const role = payload?.role === 'ibu' ? 'ibu' : 'anak';
      const room = rooms.get(code);
      if (!room) {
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

    socket.on('room:settings', (payload, callback) => {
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

    socket.on('phase:ketuk', (payload) => {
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
        payload?.message?.trim() ||
        'Ibu mengajak istirahat sebentar. Tuntaskan satu tontonan dengan tenang.';
      room.lastEvent = 'phase:ketuk';

      const state = serializeRoom(room);
      io.to(code).emit('phase:ketuk', { message: room.parentNote, state });
      io.to(code).emit('room:state', state);
    });

    socket.on('ketuk:nego', (payload) => {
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

    socket.on('phase:reda', (payload) => {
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

    socket.on('emergency:dark', (payload) => {
      const code = String(payload?.code || socket.data.roomCode || '').trim();
      const room = rooms.get(code);
      if (!room) return;

      const active = Boolean(payload?.active);
      if (active) {
        clearNegoTimer(code);
        clearRedaTimer(code);
      }
      if (active && !room.darkModeActive && room.phase !== 'emergency_dark') {
        room.phaseBeforeDark = room.phase;
      }
      room.darkModeActive = active;
      if (!active) room.darkAcked = false;
      room.phase = active ? 'emergency_dark' : room.phaseBeforeDark || 'connected';
      room.lastEvent = 'emergency:dark';

      const state = serializeRoom(room);
      io.to(code).emit('emergency:dark', { active, state });
      io.to(code).emit('room:state', state);
    });

    socket.on('emergency:ack', (payload) => {
      const code = String(payload?.code || socket.data.roomCode || '').trim();
      const room = rooms.get(code);
      if (!room) return;

      room.darkAcked = true;
      room.lastEvent = 'emergency:ack';
      const state = serializeRoom(room);
      io.to(code).emit('room:state', state);
    });

    socket.on('phase:beralih', (payload) => {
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

    socket.on('story:preview', (payload) => {
      const code = String(payload?.code || socket.data.roomCode || '').trim();
      const room = rooms.get(code);
      if (!room) return;

      const story = {
        id: `preview-${Date.now()}`,
        objectName: String(payload?.objectName || 'Benda di Rumah'),
        photoDataUrl: String(payload?.photoDataUrl || '/images/step_03_beralih.png'),
        storyText: String(payload?.storyText || ''),
        chatQuestion: String(payload?.chatQuestion || ''),
        createdAt: new Date().toISOString(),
      };

      room.currentStory = story;
      room.lastEvent = 'story:preview';

      const state = serializeRoom(room);
      io.to(code).emit('story:preview', { story, state });
      io.to(code).emit('room:state', state);
    });

    socket.on('story:synced', (payload) => {
      const code = String(payload?.code || socket.data.roomCode || '').trim();
      const room = rooms.get(code);
      if (!room) return;

      const storyId = String(payload?.id || '').trim() || `story-${Date.now()}`;
      const story = {
        id: storyId,
        objectName: String(payload?.objectName || 'Benda di Rumah'),
        photoDataUrl: String(payload?.photoDataUrl || '/images/step_04_simpan.png'),
        storyText: String(payload?.storyText || ''),
        chatQuestion: String(payload?.chatQuestion || 'Ceritakan bagian paling seru hari ini sama Ibu yuk!'),
        createdAt: String(payload?.createdAt || '') || new Date().toISOString(),
      };

      room.currentStory = story;
      room.memories = [];
      room.darkModeActive = false;
      room.phase = 'simpan';
      room.phaseBeforeDark = 'simpan';
      room.lastEvent = 'story:synced';

      const state = serializeRoom(room);
      io.to(code).emit('story:synced', { story, state });
      io.to(code).emit('room:state', state);
      io.to(code).emit('memories:sync', { type: 'upsert', story });
    });

    socket.on('memory:clear', (payload) => {
      const code = String(payload?.code || socket.data.roomCode || '').trim();
      const room = rooms.get(code);
      if (!room) return;
      room.memories = [];
      room.currentStory = null;
      room.lastEvent = 'memory:delete';
      io.to(code).emit('room:state', serializeRoom(room));
      io.to(code).emit('memories:sync', { type: 'clear' });
    });

    socket.on('memory:delete', (payload) => {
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

    socket.on('room:reset', (payload) => {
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

    socket.on('disconnect', () => {
      const code = socket.data.roomCode;
      const role = socket.data.role;
      if (!code || !rooms.has(code)) return;
      const room = rooms.get(code);
      if (role === 'ibu') room.ibuConnected = false;
      if (role === 'anak') room.anakConnected = false;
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
});

