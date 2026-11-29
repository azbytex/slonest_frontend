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
  // Prompt dengan contoh ~350 token + jawaban maks. 160 token; 768 memberi ruang aman
  // (jika terlampaui, Ollama memotong AWAL prompt = aturan & contoh hilang)
  num_ctx: 768,
  // Cerita 3 kalimat + pertanyaan biasanya ~90-120 token; sisa ruang agar
  // pertanyaan tidak terpotong (jika tetap terpotong, finalizeStory merapikan)
  num_predict: 160,
  temperature: 0.7,
  top_p: 0.9,
};

// Satu contoh cerita membuat model kecil (3B) menulis jauh lebih rapi. Contoh
// memakai benda lain agar tidak disalin. Karena awalan prompt di-cache Ollama,
// contoh ini hampir tidak menambah waktu (hanya saat pemanasan pertama).
// Panjang total (prompt + jawaban) harus tetap di bawah num_ctx.
const STATIC_PROMPT = [
  'Kamu adalah Kukang, maskot Slonest yang lembut, ceria, dan ramah. Kamu menulis cerita mini untuk anak Indonesia usia 6–12 tahun.',
  'Aturan:',
  '- Tulis tepat 3 kalimat pendek (paling banyak 15 kata per kalimat) berbahasa Indonesia sehari-hari tentang benda yang baru ditemukan anak, agar ia senang meletakkan HP dan bermain di dunia nyata.',
  '- Sebut anak dengan kata "kamu" di dalam kalimat, bukan sebagai nama panggilan. Kukang menyebut dirinya "aku".',
  '- Setelah cerita, tulis di baris baru "PERTANYAAN: " lalu 1 pertanyaan seru untuk anak yang bisa diobrolkan bersama Ibu.',
  '- Jangan pakai emoji, markdown, atau nasihat panjang.',
  '',
  'Contoh untuk benda "Sendok":',
  'Wah, kamu menemukan sendok yang berkilau di dapur! Coba bercermin di sendok itu, wajahmu jadi terbalik lucu sekali. Aku yakin sendok itu siap menyuapkan sup hangat buatan Ibu.',
  'PERTANYAAN: Makanan apa yang paling ingin kamu makan pakai sendok itu bersama Ibu?',
  '',
].join('\n');

/** @param {string} objectName sudah dibersihkan (lihat sanitizeObjectName) */
export function buildStoryPrompt(objectName) {
  // Bagian yang berubah selalu PALING AKHIR (lihat komentar di atas)
  return `${STATIC_PROMPT}\nSekarang tulis cerita baru (jangan menyalin contoh) untuk benda: "${objectName}".`;
}

/** Waktu terakhir model dipakai untuk cerita (agar pemanasan tidak mengganggu) */
export function markOllamaUsed() {
  globalThis.__slonestOllamaLastUse = Date.now();
}

export function msSinceOllamaUsed() {
  return Date.now() - (globalThis.__slonestOllamaLastUse || 0);
}
