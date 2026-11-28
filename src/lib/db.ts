import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface SavedMemoryRow {
  id: string;
  roomCode: string;
  objectName: string;
  photoDataUrl: string;
  storyText: string;
  chatQuestion: string;
  createdAt: string;
}

const globalForDb = globalThis as typeof globalThis & {
  __slonestSqlite?: DatabaseSync;
};

function getDb(): DatabaseSync {
  if (globalForDb.__slonestSqlite) {
    return globalForDb.__slonestSqlite;
  }

  const rawPath = process.env.SQLITE_DB_PATH || './data/slonest.db';
  const dbPath = resolve(process.cwd(), rawPath);
  mkdirSync(dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS memories (
      id TEXT PRIMARY KEY,
      room_code TEXT NOT NULL DEFAULT '',
      object_name TEXT NOT NULL,
      photo_data_url TEXT NOT NULL,
      story_text TEXT NOT NULL,
      chat_question TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  globalForDb.__slonestSqlite = db;
  return db;
}

export function listSavedMemories(limit = 50): SavedMemoryRow[] {
  const db = getDb();
  const stmt = db.prepare(`
    SELECT id, room_code, object_name, photo_data_url, story_text, chat_question, created_at
    FROM memories
    ORDER BY datetime(created_at) DESC
    LIMIT ?
  `);
  const rows = stmt.all(limit) as Array<{
    id: string;
    room_code: string;
    object_name: string;
    photo_data_url: string;
    story_text: string;
    chat_question: string;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    roomCode: r.room_code,
    objectName: r.object_name,
    photoDataUrl: r.photo_data_url,
    storyText: r.story_text,
    chatQuestion: r.chat_question,
    createdAt: r.created_at,
  }));
}

export function insertSavedMemory(entry: SavedMemoryRow): SavedMemoryRow {
  const db = getDb();
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO memories (
      id, room_code, object_name, photo_data_url, story_text, chat_question, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    entry.id,
    entry.roomCode,
    entry.objectName,
    entry.photoDataUrl,
    entry.storyText,
    entry.chatQuestion,
    entry.createdAt
  );
  return entry;
}

export function deleteSavedMemory(id: string): void {
  const db = getDb();
  db.prepare('DELETE FROM memories WHERE id = ?').run(id);
}

