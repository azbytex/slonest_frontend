import { NextResponse } from 'next/server';
import { readJsonLimited } from '@/lib/readJson';
import webpush from 'web-push';
import { familyIdFromRequest } from '@/lib/familyAuth';
import { getSubscriptionsForFamily, removePushSubscription } from '@/lib/pushStore';
const MAX_TITLE_CHARS = 80;
const MAX_BODY_CHARS = 240;
export const dynamic = 'force-dynamic';
function configureVapid() {
    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    const subject = process.env.VAPID_SUBJECT || 'mailto:hello@slonest.app';
    if (!publicKey || !privateKey) {
        return false;
    }
    webpush.setVapidDetails(subject, publicKey, privateKey);
    return true;
}
export async function POST(req) {
    const familyId = familyIdFromRequest(req);
    if (!familyId) {
        return NextResponse.json({ ok: false, error: 'Kunci keluarga tidak valid.' }, { status: 401 });
    }
    try {
        if (!configureVapid()) {
            return NextResponse.json({ ok: false, error: 'VAPID keys belum dikonfigurasi di .env.' }, { status: 500 });
        }
        const parsed = await readJsonLimited(req, 16 * 1024);
        if (!parsed.ok) {
            return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status });
        }
        const body = parsed.data ?? {};
        const roomCode = String(body.roomCode ?? '').trim().slice(0, 4);
        const targets = getSubscriptionsForFamily(familyId, 'anak');
        if (targets.length === 0) {
            return NextResponse.json({
                ok: true,
                sent: 0,
                note: 'Belum ada perangkat Anak yang mengaktifkan notifikasi push.',
            });
        }
        const payload = JSON.stringify({
            title: String(body.title || 'Slonest — Sapaan Lembut Ibu').slice(0, MAX_TITLE_CHARS),
            body: String(body.body || 'Sebentar lagi kita main bareng Ibu, yuk!').slice(0, MAX_BODY_CHARS),
            // Hanya path internal agar notifikasi tidak bisa membuka situs lain
            url: typeof body.url === 'string' && /^\/(?![/\\])/.test(body.url) ? body.url : '/anak',
            roomCode,
        });
        let sent = 0;
        await Promise.all(targets.map(async (entry) => {
            try {
                await webpush.sendNotification(entry.subscription, payload);
                sent += 1;
            }
            catch (err) {
                const statusCode = typeof err === 'object' && err !== null && 'statusCode' in err
                    ? Number(err.statusCode)
                    : 0;
                if (statusCode === 404 || statusCode === 410) {
                    removePushSubscription(entry.subscription.endpoint);
                }
            }
        }));
        return NextResponse.json({ ok: true, sent });
    }
    catch {
        return NextResponse.json({ ok: false, error: 'Gagal mengirim notifikasi push.' }, { status: 500 });
    }
}
