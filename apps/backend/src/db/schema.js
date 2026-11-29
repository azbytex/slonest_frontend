import { index, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

/**
 * Koleksi kenangan (fase Simpan). Skema sama dengan tabel `memories`
 * yang saat ini dibuat oleh apps/frontend/src/lib/db.js, sehingga kedua
 * aplikasi bisa memakai database yang sama selama masa migrasi.
 */
export const memories = pgTable(
  'memories',
  {
    id: text('id').primaryKey(),
    roomCode: text('room_code').notNull().default(''),
    objectName: text('object_name').notNull(),
    photoDataUrl: text('photo_data_url').notNull(),
    storyText: text('story_text').notNull(),
    chatQuestion: text('chat_question').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('idx_memories_created_at').on(table.createdAt.desc())],
);
