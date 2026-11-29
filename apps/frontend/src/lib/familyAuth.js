/**
 * Server-only: membaca kunci keluarga dari header `X-Slonest-Family`
 * dan mengubahnya menjadi family_id (sha256). Kunci aslinya tidak disimpan.
 */
import { createHash } from 'node:crypto';

const FAMILY_KEY_PATTERN = /^[a-f0-9]{32}$/;

/** family_id dari kunci keluarga (dipakai juga oleh server.mjs). @returns {string | null} */
export function familyIdFromKey(rawKey) {
  const key = String(rawKey || '').trim().toLowerCase();
  if (!FAMILY_KEY_PATTERN.test(key)) return null;
  return createHash('sha256').update(key).digest('hex');
}

/** @returns {string | null} */
export function familyIdFromRequest(req) {
  return familyIdFromKey(req.headers.get('x-slonest-family'));
}
