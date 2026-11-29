/**
 * Validasi & normalisasi satu kenangan. Dipakai bersama oleh POST /api/memories
 * dan server.mjs (socket `story:synced`) agar aturannya selalu sama.
 * Tanpa alias "@/" supaya bisa di-import langsung oleh server.mjs.
 */

// Foto dikecilkan di HP jadi ~100-300 KB; 3 MB base64 masih memberi ruang lega
export const MAX_PHOTO_CHARS = 3 * 1024 * 1024;
const MAX_TEXT_CHARS = 4000;
const MAX_SHORT_CHARS = 120;
const ID_PATTERN = /^[A-Za-z0-9_-]{1,80}$/;
const SAFE_PHOTO_PATTERN = /^(data:image\/(jpeg|png|webp|gif);base64,|\/(images|landing)\/[\w.-]+$)/;
const DEFAULT_PHOTO = '/landing/step_04_simpan.webp';
const DEFAULT_QUESTION = 'Hal seru apa yang paling kamu ingat dari cerita ini?';

/** @returns {string | null} pesan error, atau null jika foto aman */
export function checkPhoto(photoDataUrl) {
  if (typeof photoDataUrl !== 'string') return 'Format foto tidak didukung.';
  if (photoDataUrl.length > MAX_PHOTO_CHARS) return 'Foto terlalu besar.';
  if (!SAFE_PHOTO_PATTERN.test(photoDataUrl)) return 'Format foto tidak didukung.';
  return null;
}

/**
 * @param {any} raw
 * @returns {{ ok: true, entry: { id: string, roomCode: string, objectName: string, photoDataUrl: string, storyText: string, chatQuestion: string, createdAt: string } } | { ok: false, error: string }}
 */
export function normalizeMemoryEntry(raw) {
  const body = raw && typeof raw === 'object' ? raw : {};
  const id = String(body.id || `story-${Date.now()}`);
  const objectName = String(body.objectName || '').trim();
  const storyText = String(body.storyText || '').trim();
  const chatQuestion = String(body.chatQuestion || DEFAULT_QUESTION).trim();
  const photoDataUrl = typeof body.photoDataUrl === 'string' && body.photoDataUrl ? body.photoDataUrl : DEFAULT_PHOTO;
  const roomCode = String(body.roomCode || '');
  const createdAtRaw = body.createdAt ? new Date(body.createdAt) : new Date();
  const createdAt = Number.isNaN(createdAtRaw.getTime()) ? new Date().toISOString() : createdAtRaw.toISOString();

  if (!objectName || !storyText) return { ok: false, error: 'Data cerita belum lengkap.' };
  if (!ID_PATTERN.test(id)) return { ok: false, error: 'ID kenangan tidak valid.' };
  if (!/^\d{0,4}$/.test(roomCode)) return { ok: false, error: 'Kode room tidak valid.' };
  if (objectName.length > MAX_SHORT_CHARS) return { ok: false, error: 'Nama benda terlalu panjang.' };
  if (storyText.length > MAX_TEXT_CHARS || chatQuestion.length > MAX_TEXT_CHARS) {
    return { ok: false, error: 'Cerita terlalu panjang.' };
  }
  const photoError = checkPhoto(photoDataUrl);
  if (photoError) return { ok: false, error: photoError };

  return { ok: true, entry: { id, roomCode, objectName, photoDataUrl, storyText, chatQuestion, createdAt } };
}
