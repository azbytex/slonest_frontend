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

/** Ensures the `memories` table & index exist; cached across calls and retried on failure. */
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
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_memories_created_at
        ON memories (created_at DESC);
      `);
    })().catch((err) => {
      globalThis.__slonestPgInitPromise = null;
      throw err;
    });
  }
  return globalThis.__slonestPgInitPromise;
}

/** Run once at startup — idempotent CREATE TABLE IF NOT EXISTS */
export async function initDb() {
  await ensureSchema();
}

/**
 * @param {number} limit
 * @returns {Promise<Array>}
 */
export async function listSavedMemories(limit = 50) {
  await ensureSchema();
  const safeLimit = Math.max(1, Math.min(200, Number.parseInt(String(limit), 10) || 50));
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT id, room_code, object_name, photo_data_url, story_text, chat_question, created_at
       FROM memories
      ORDER BY created_at DESC
      LIMIT $1`,
    [safeLimit]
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
 * Upsert — same id overwrites existing row.
 * @param {{ id: string, roomCode: string, objectName: string, photoDataUrl: string, storyText: string, chatQuestion: string, createdAt: string }} entry
 * @returns {Promise<typeof entry>}
 */
export async function insertSavedMemory(entry) {
  await ensureSchema();
  const pool = getPool();
  await pool.query(
    `INSERT INTO memories (id, room_code, object_name, photo_data_url, story_text, chat_question, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (id) DO UPDATE SET
       room_code      = EXCLUDED.room_code,
       object_name    = EXCLUDED.object_name,
       photo_data_url = EXCLUDED.photo_data_url,
       story_text     = EXCLUDED.story_text,
       chat_question  = EXCLUDED.chat_question,
       created_at     = EXCLUDED.created_at`,
    [
      entry.id,
      entry.roomCode,
      entry.objectName,
      entry.photoDataUrl,
      entry.storyText,
      entry.chatQuestion,
      entry.createdAt,
    ]
  );
  return entry;
}

/**
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function deleteSavedMemory(id) {
  await ensureSchema();
  const pool = getPool();
  await pool.query('DELETE FROM memories WHERE id = $1', [id]);
}

/**
 * @returns {Promise<void>}
 */
export async function clearAllSavedMemories() {
  await ensureSchema();
  const pool = getPool();
  await pool.query('DELETE FROM memories');
}
