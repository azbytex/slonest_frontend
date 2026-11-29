/**
 * Baca body JSON dengan batas ukuran. Berhenti membaca begitu melewati
 * `maxBytes`, sehingga request raksasa tidak menghabiskan memori server.
 *
 * @returns {Promise<{ ok: true, data: any } | { ok: false, status: number, error: string }>}
 */
export async function readJsonLimited(req, maxBytes) {
  const declared = Number(req.headers.get('content-length') || 0);
  if (declared > maxBytes) {
    return { ok: false, status: 413, error: 'Data terlalu besar.' };
  }
  if (!req.body) {
    return { ok: false, status: 400, error: 'Data kosong.' };
  }

  const reader = req.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return { ok: false, status: 413, error: 'Data terlalu besar.' };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400, error: 'Gagal membaca data.' };
  }

  try {
    const text = new TextDecoder().decode(Buffer.concat(chunks));
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return { ok: false, status: 400, error: 'Format data tidak valid.' };
  }
}
