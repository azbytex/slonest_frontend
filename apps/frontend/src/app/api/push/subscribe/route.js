import { NextResponse } from 'next/server';
import { savePushSubscription } from '@/lib/db';
import { familyIdFromRequest } from '@/lib/familyAuth';
import { getVapidPublicKey } from '@/lib/pushSender';
import { readJsonLimited } from '@/lib/readJson';

export const dynamic = 'force-dynamic';

/** Kunci publik VAPID dibaca saat runtime (lihat getVapidPublicKey), bukan saat build. */
export async function GET() {
  return NextResponse.json(
    { publicKey: getVapidPublicKey() },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}

function isValidSubscription(sub) {
  const endpoint = sub?.endpoint;
  return (
    typeof endpoint === 'string' &&
    endpoint.startsWith('https://') &&
    endpoint.length <= 2048 &&
    typeof sub?.keys?.p256dh === 'string' &&
    typeof sub?.keys?.auth === 'string' &&
    sub.keys.p256dh.length <= 256 &&
    sub.keys.auth.length <= 64
  );
}

export async function POST(req) {
  const familyId = familyIdFromRequest(req);
  if (!familyId) {
    return NextResponse.json({ ok: false, error: 'Kunci keluarga tidak valid.' }, { status: 401 });
  }
  const parsed = await readJsonLimited(req, 16 * 1024);
  if (!parsed.ok) {
    return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status });
  }
  const body = parsed.data ?? {};
  if (!isValidSubscription(body.subscription)) {
    return NextResponse.json({ ok: false, error: 'Subscription tidak lengkap.' }, { status: 400 });
  }
  const role = body.role === 'ibu' ? 'ibu' : 'anak';
  try {
    await savePushSubscription(familyId, role, {
      endpoint: body.subscription.endpoint,
      keys: { p256dh: body.subscription.keys.p256dh, auth: body.subscription.keys.auth },
    });
    return NextResponse.json({ ok: true, role });
  } catch (err) {
    console.error('[POST /api/push/subscribe]', err);
    return NextResponse.json({ ok: false, error: 'Gagal menyimpan langganan notifikasi.' }, { status: 500 });
  }
}
