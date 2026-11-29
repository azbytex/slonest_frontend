import { NextResponse } from 'next/server';
import { familyIdFromRequest } from '@/lib/familyAuth';
import { isPushConfigured, sendFamilyPush } from '@/lib/pushSender';
import { readJsonLimited } from '@/lib/readJson';

// Ketuk Jeda & Mode Gelap sudah dikirim otomatis oleh server (server.mjs).
// Endpoint ini tetap ada untuk mengirim notifikasi manual ke HP Anak satu keluarga.

export const dynamic = 'force-dynamic';

const MAX_TITLE_CHARS = 80;
const MAX_BODY_CHARS = 240;

export async function POST(req) {
  const familyId = familyIdFromRequest(req);
  if (!familyId) {
    return NextResponse.json({ ok: false, error: 'Kunci keluarga tidak valid.' }, { status: 401 });
  }
  if (!isPushConfigured()) {
    return NextResponse.json({ ok: false, error: 'VAPID keys belum dikonfigurasi di .env.' }, { status: 500 });
  }
  const parsed = await readJsonLimited(req, 16 * 1024);
  if (!parsed.ok) {
    return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status });
  }
  const body = parsed.data ?? {};
  try {
    const result = await sendFamilyPush(familyId, {
      type: body.type === 'gelap' ? 'gelap' : 'ketuk',
      title: String(body.title || 'Ketukan lembut dari Ibu').slice(0, MAX_TITLE_CHARS),
      body: String(body.body || 'Sebentar lagi kita main bareng Ibu, yuk!').slice(0, MAX_BODY_CHARS),
      // Hanya path internal agar notifikasi tidak bisa membuka situs lain
      url: typeof body.url === 'string' && /^\/(?![/\\])/.test(body.url) ? body.url : '/anak',
      roomCode: String(body.roomCode ?? '').trim().slice(0, 4),
    });
    return NextResponse.json({ ok: true, sent: result.sent, total: result.total });
  } catch (err) {
    console.error('[POST /api/push/send]', err);
    return NextResponse.json({ ok: false, error: 'Gagal mengirim notifikasi push.' }, { status: 500 });
  }
}
