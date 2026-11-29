/**
 * Kunci keluarga: rahasia acak 128-bit yang dibuat di HP Ibu dan dibagikan
 * ke HP Anak saat pairing. Dipakai untuk membaca/menghapus Buku Kenangan,
 * sehingga kenangan satu keluarga tidak bisa dilihat keluarga lain.
 */

const FAMILY_KEY_PATTERN = /^[a-f0-9]{32}$/;

function storageName(embedded) {
  return embedded ? 'slonest_sim_family_key' : 'slonest_family_key';
}

export function isValidFamilyKey(key) {
  return typeof key === 'string' && FAMILY_KEY_PATTERN.test(key);
}

export function getFamilyKey(embedded = false) {
  if (typeof window === 'undefined') return '';
  try {
    const key = window.localStorage.getItem(storageName(embedded)) || '';
    return isValidFamilyKey(key) ? key : '';
  } catch {
    return '';
  }
}

export function setFamilyKey(key, embedded = false) {
  if (typeof window === 'undefined' || !isValidFamilyKey(key)) return;
  try {
    window.localStorage.setItem(storageName(embedded), key);
  } catch {
    // Ignore storage failures (private mode, quota)
  }
}

/** Ambil kunci yang ada, atau buat baru (dipakai HP Ibu saat membuat room). */
export function ensureFamilyKey(embedded = false) {
  const existing = getFamilyKey(embedded);
  if (existing) return existing;
  const bytes = new Uint8Array(16);
  // getRandomValues tetap tersedia di http non-HTTPS (beda dengan randomUUID)
  window.crypto.getRandomValues(bytes);
  const key = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  setFamilyKey(key, embedded);
  return key;
}

/** Header untuk semua request ke /api/memories. */
export function memoriesHeaders(embedded = false, extra = {}) {
  const key = getFamilyKey(embedded);
  return key ? { ...extra, 'X-Slonest-Family': key } : { ...extra };
}
