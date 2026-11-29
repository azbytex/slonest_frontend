/**
 * Prompt & opsi model cerita, dipakai bersama oleh /api/story dan pemanasan
 * model di server.mjs (tanpa alias "@/" agar bisa di-import server.mjs).
 *
 * PENTING untuk kecepatan di CPU: bagian yang berubah (nama benda) sengaja
 * diletakkan PALING AKHIR. Ollama menyimpan hasil baca awalan prompt yang sama
 * dari permintaan sebelumnya, jadi hanya beberapa token terakhir yang perlu
 * dibaca ulang -> kata pertama cerita muncul jauh lebih cepat.
 */

// Harus sama di semua permintaan; kalau num_ctx beda, Ollama memuat ulang model
export const STORY_OPTIONS = {
  num_ctx: 512,
  num_predict: 130,
  temperature: 0.7,
  top_p: 0.9,
};

const STATIC_PROMPT = [
  'Kamu adalah Kukang, maskot aplikasi Slonest yang lembut, ceria, dan ramah.',
  'Pembacamu seorang anak Indonesia usia 6–12 tahun. Sapa dia dengan "kamu", jangan panggil dia Slonest atau Kukang.',
  'Buat 1 cerita mini hangat (3–4 kalimat) berbahasa Indonesia alami tentang benda di bawah ini yang baru ditemukan anak di dunia nyata, agar ia senang meletakkan HP.',
  'Setelah cerita, tulis tepat di baris baru awalan "PERTANYAAN: " diikuti 1 pertanyaan seru untuk anak (pakai "kamu") yang bisa diobrolkan bersama Ibu.',
  'Jangan pakai emoji, jangan pakai markdown, dan jangan ceramah.',
].join('\n');

/** @param {string} objectName sudah dibersihkan (lihat sanitizeObjectName) */
export function buildStoryPrompt(objectName) {
  return `${STATIC_PROMPT}\nBenda yang ditemukan anak: "${objectName}".`;
}

/** Waktu terakhir model dipakai untuk cerita (agar pemanasan tidak mengganggu) */
export function markOllamaUsed() {
  globalThis.__slonestOllamaLastUse = Date.now();
}

export function msSinceOllamaUsed() {
  return Date.now() - (globalThis.__slonestOllamaLastUse || 0);
}
