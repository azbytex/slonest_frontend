/**
 * db.js — PostgreSQL client via `pg` Pool
 *
 * Env vars:
 *   DATABASE_URL   postgresql://user:pass@host:5432/dbname   (primary)
 *   PGHOST / PGPORT / PGUSER / PGPASSWORD / PGDATABASE       (fallback individual)
 *
 * Singleton pool stored on globalThis so Next.js hot-reload
 * doesn't exhaust connection limits in development.
 */

import { Pool } from 'pg';

function resolveSslConfig(connectionString) {
  const pgSsl = (process.env.PGSSL || '').toLowerCase();
  const pgSslMode = (process.env.PGSSLMODE || '').toLowerCase();

  if (pgSsl === 'false' || pgSslMode === 'disable') return false;
  if (pgSsl === 'true' || pgSslMode === 'require') {
    return { rejectUnauthorized: false };
  }

  if (connectionString) {
    if (connectionString.includes('sslmode=disable') || connectionString.includes('ssl=false')) {
      return false;
    }
    if (connectionString.includes('sslmode=require') || connectionString.includes('ssl=true')) {
      return { rejectUnauthorized: false };
    }
    try {
      const host = new URL(connectionString).hostname;
      const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === 'postgres';
      if (!isLocal && process.env.NODE_ENV === 'production') {
        return { rejectUnauthorized: false };
      }
    } catch {
      // Ignore malformed URL parsing; fallback to non-SSL
    }
  }

  return false;
}

/** @returns {Pool} */
function getPool() {
  if (globalThis.__slonestPgPool) return globalThis.__slonestPgPool;

  const connectionString = process.env.DATABASE_URL;
  const pool = new Pool(
    connectionString
      ? {
          connectionString,
          ssl: resolveSslConfig(connectionString),
        }
      : {
          host:     process.env.PGHOST     || 'localhost',
          port:     Number(process.env.PGPORT || 5432),
          user:     process.env.PGUSER     || 'slonest',
          password: process.env.PGPASSWORD || 'slonest',
          database: process.env.PGDATABASE || 'slonest',
          ssl:      resolveSslConfig(''),
        }
  );

  pool.on('error', (err) => {
    console.error('[pg pool error]', err.message);
  });

  globalThis.__slonestPgPool = pool;
  return pool;
}

/** Ensures the `memories` table & indexes exist; cached across calls and retried on failure. */
async function ensureSchema() {
  if (!globalThis.__slonestPgInitPromise) {
    globalThis.__slonestPgInitPromise = (async () => {
      const pool = getPool();
      await pool.query(`
        CREATE TABLE IF NOT EXISTS memories (
          id             TEXT PRIMARY KEY,
          room_code      TEXT NOT NULL DEFAULT '',
          object_name    TEXT NOT NULL,
          photo_data_url TEXT NOT NULL,
          story_text     TEXT NOT NULL,
          chat_question  TEXT NOT NULL,
          created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      // family_id = sha256(kunci keluarga). Baris lama tanpa family_id ('')
      // tidak bisa diakses siapa pun lewat API.
      await pool.query(`
        ALTER TABLE memories ADD COLUMN IF NOT EXISTS family_id TEXT NOT NULL DEFAULT '';
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_memories_created_at
        ON memories (created_at DESC);
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_memories_family_created_at
        ON memories (family_id, created_at DESC);
      `);
      // Langganan notifikasi push HP Anak/Ibu. Disimpan di database agar tidak
      // hilang saat server restart / deploy. Satu endpoint = satu browser/HP.
      await pool.query(`
        CREATE TABLE IF NOT EXISTS push_subscriptions (
          endpoint     TEXT PRIMARY KEY,
          family_id    TEXT NOT NULL,
          role         TEXT NOT NULL,
          subscription TEXT NOT NULL,
          updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_push_family_role
        ON push_subscriptions (family_id, role);
      `);
    })().catch((err) => {
      globalThis.__slonestPgInitPromise = null;
      throw err;
    });
  }
  return globalThis.__slonestPgInitPromise;
}

/** Cek cepat untuk /api/health: true jika database menjawab dalam `timeoutMs`. */
export async function checkDb(timeoutMs = 2000) {
  const pool = getPool();
  const timeout = new Promise((_, reject) => {
    setTimeout(() => reject(new Error('timeout')), timeoutMs).unref?.();
  });
  await Promise.race([pool.query('SELECT 1'), timeout]);
  return true;
}

/** Tutup pool saat server dimatikan. */
export async function closeDb() {
  if (globalThis.__slonestPgPool) {
    await globalThis.__slonestPgPool.end();
    globalThis.__slonestPgPool = null;
  }
}

/** Run once at startup — idempotent CREATE TABLE IF NOT EXISTS */
export async function initDb() {
  await ensureSchema();
}

function assertFamilyId(familyId) {
  if (typeof familyId !== 'string' || !familyId) {
    throw new Error('familyId wajib diisi.');
  }
}

/**
 * @param {string} familyId
 * @param {number} limit
 * @returns {Promise<Array>}
 */
export async function listSavedMemories(familyId, limit = 50) {
  assertFamilyId(familyId);
  await ensureSchema();
  const safeLimit = Math.max(1, Math.min(200, Number.parseInt(String(limit), 10) || 50));
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT id, room_code, object_name, photo_data_url, story_text, chat_question, created_at
       FROM memories
      WHERE family_id = $1
      ORDER BY created_at DESC
      LIMIT $2`,
    [familyId, safeLimit]
  );
  return rows.map((r) => ({
    id:           r.id,
    roomCode:     r.room_code,
    objectName:   r.object_name,
    photoDataUrl: r.photo_data_url,
    storyText:    r.story_text,
    chatQuestion: r.chat_question,
    createdAt:    r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at,
  }));
}

/**
 * Upsert — id yang sama menimpa baris lama, tapi hanya milik keluarga yang sama.
 * @param {string} familyId
 * @param {{ id: string, roomCode: string, objectName: string, photoDataUrl: string, storyText: string, chatQuestion: string, createdAt: string }} entry
 * @returns {Promise<typeof entry | null>} null jika id sudah dipakai keluarga lain
 */
export async function insertSavedMemory(familyId, entry) {
  assertFamilyId(familyId);
  await ensureSchema();
  const pool = getPool();
  const { rowCount } = await pool.query(
    `INSERT INTO memories (id, family_id, room_code, object_name, photo_data_url, story_text, chat_question, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (id) DO UPDATE SET
       room_code      = EXCLUDED.room_code,
       object_name    = EXCLUDED.object_name,
       photo_data_url = EXCLUDED.photo_data_url,
       story_text     = EXCLUDED.story_text,
       chat_question  = EXCLUDED.chat_question,
       created_at     = EXCLUDED.created_at
     WHERE memories.family_id = EXCLUDED.family_id`,
    [
      entry.id,
      familyId,
      entry.roomCode,
      entry.objectName,
      entry.photoDataUrl,
      entry.storyText,
      entry.chatQuestion,
      entry.createdAt,
    ]
  );
  return rowCount > 0 ? entry : null;
}

/**
 * @param {string} familyId
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function deleteSavedMemory(familyId, id) {
  assertFamilyId(familyId);
  await ensureSchema();
  const pool = getPool();
  await pool.query('DELETE FROM memories WHERE id = $1 AND family_id = $2', [id, familyId]);
}

/**
 * Hapus semua kenangan milik satu keluarga saja.
 * @param {string} familyId
 * @returns {Promise<void>}
 */
export async function clearAllSavedMemories(familyId) {
  assertFamilyId(familyId);
  await ensureSchema();
  const pool = getPool();
  await pool.query('DELETE FROM memories WHERE family_id = $1', [familyId]);
}

// ── Langganan notifikasi push ────────────────────────────────────────────

/**
 * Simpan/perbarui langganan. Endpoint yang sama pindah ke keluarga terbaru
 * (mis. HP Anak dipasangkan ke keluarga lain).
 * @param {string} familyId
 * @param {'anak' | 'ibu'} role
 * @param {{ endpoint: string, keys: { p256dh: string, auth: string } }} subscription
 */
export async function savePushSubscription(familyId, role, subscription) {
  assertFamilyId(familyId);
  await ensureSchema();
  const pool = getPool();
  await pool.query(
    `INSERT INTO push_subscriptions (endpoint, family_id, role, subscription, updated_at)
     VALUES ($1, $2, $3, $4, NOW())
     ON CONFLICT (endpoint) DO UPDATE SET
       family_id    = EXCLUDED.family_id,
       role         = EXCLUDED.role,
       subscription = EXCLUDED.subscription,
       updated_at   = NOW()`,
    [subscription.endpoint, familyId, role, JSON.stringify(subscription)]
  );
}

/**
 * @param {string} familyId
 * @param {'anak' | 'ibu'} role
 * @returns {Promise<Array<{ endpoint: string, keys: { p256dh: string, auth: string } }>>}
 */
export async function listPushSubscriptions(familyId, role) {
  assertFamilyId(familyId);
  await ensureSchema();
  const pool = getPool();
  const { rows } = await pool.query(
    'SELECT subscription FROM push_subscriptions WHERE family_id = $1 AND role = $2',
    [familyId, role]
  );
  return rows
    .map((r) => {
      try {
        return JSON.parse(r.subscription);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

/** Hapus langganan yang sudah tidak berlaku (push service menjawab 404/410). */
export async function deletePushSubscription(endpoint) {
  await ensureSchema();
  const pool = getPool();
  await pool.query('DELETE FROM push_subscriptions WHERE endpoint = $1', [endpoint]);
}
