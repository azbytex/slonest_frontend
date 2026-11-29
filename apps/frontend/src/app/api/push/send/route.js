import { NextResponse } from 'next/server';
import webpush from 'web-push';
import { getSubscriptionsForRoom, removePushSubscription } from '@/lib/pushStore';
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
    try {
        if (!configureVapid()) {
            return NextResponse.json({ ok: false, error: 'VAPID keys belum dikonfigurasi di .env.' }, { status: 500 });
        }
        const body = (await req.json());
        const roomCode = (body.roomCode ?? '').trim();
        const targets = getSubscriptionsForRoom(roomCode, 'anak');
        if (targets.length === 0) {
            return NextResponse.json({
                ok: true,
                sent: 0,
                note: 'Belum ada perangkat Anak yang mengaktifkan notifikasi push.',
            });
        }
        const payload = JSON.stringify({
            title: body.title || 'Slonest — Sapaan Lembut Ibu',
            body: body.body || 'Sebentar lagi kita main bareng Ibu, yuk!',
            url: body.url || '/anak',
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
