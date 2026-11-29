/**
 * Memisahkan teks dari AI menjadi cerita + pertanyaan, dan merapikan hasil akhir
 * jika jawaban AI terpotong (batas token habis) agar anak tidak melihat
 * kalimat menggantung seperti "PERTANYAAN: Apa yang bisa dia" atau "PERT".
 */

export function defaultQuestion(objectName) {
  const name = String(objectName || 'benda ini').toLowerCase();
  return `Hal menarik apa tentang ${name} yang ingin kamu ceritakan ke Ibu?`;
}

/** Dipakai saat streaming (teks boleh belum selesai) maupun di akhir. */
export function parseStoryAndQuestion(rawText, objectName) {
  const text = String(rawText || '');
  const markerIdx = text.search(/PERTANYAAN\s*:/i);
  if (markerIdx === -1) {
    return { storyText: text.trim(), chatQuestion: defaultQuestion(objectName) };
  }
  const storyPart = text.slice(0, markerIdx).trim();
  const questionPart = text.slice(markerIdx).replace(/PERTANYAAN\s*:/i, '').trim();
  return { storyText: storyPart, chatQuestion: questionPart || defaultQuestion(objectName) };
}

// Potongan awal kata "PERTANYAAN" di akhir teks (mis. "P", "PERT", "PERTANYA")
const PARTIAL_MARKER = /(?:^|\n)[ \t]*P(?:E(?:R(?:T(?:A(?:N(?:Y(?:A(?:A(?:N)?)?)?)?)?)?)?)?)?[ \t]*$/;
const SENTENCE_END = /[.!?…]["'”’)]*$/;

/** Hanya dipakai setelah cerita selesai dialirkan. */
export function finalizeStory(rawText, objectName) {
  const parsed = parseStoryAndQuestion(rawText, objectName);

  let storyText = parsed.storyText.replace(PARTIAL_MARKER, '').trim();
  if (storyText && !SENTENCE_END.test(storyText)) {
    // Kalimat terakhir terpotong: buang sampai akhir kalimat utuh terakhir
    const lastEnd = Math.max(storyText.lastIndexOf('. '), storyText.lastIndexOf('! '), storyText.lastIndexOf('? '));
    if (lastEnd > 0) storyText = storyText.slice(0, lastEnd + 1).trim();
  }

  let chatQuestion = parsed.chatQuestion.trim();
  if (!chatQuestion || !SENTENCE_END.test(chatQuestion)) {
    // Pertanyaan terpotong / tidak ada: pakai pertanyaan bawaan yang utuh
    chatQuestion = defaultQuestion(objectName);
  }

  return { storyText, chatQuestion };
}
