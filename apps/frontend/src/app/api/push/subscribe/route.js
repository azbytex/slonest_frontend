import { NextResponse } from 'next/server';
import { readJsonLimited } from '@/lib/readJson';
import { familyIdFromRequest } from '@/lib/familyAuth';
import { savePushSubscription } from '@/lib/pushStore';
export const dynamic = 'force-dynamic';
export async function GET() {
    return NextResponse.json({
        publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '',
    });
}
export async function POST(req) {
    const familyId = familyIdFromRequest(req);
    if (!familyId) {
        return NextResponse.json({ ok: false, error: 'Kunci keluarga tidak valid.' }, { status: 401 });
    }
    try {
        const parsed = await readJsonLimited(req, 16 * 1024);
        if (!parsed.ok) {
            return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status });
        }
        const body = parsed.data ?? {};
        const endpoint = body?.subscription?.endpoint;
        if (typeof endpoint !== 'string' || !endpoint.startsWith('https://') || endpoint.length > 2048) {
            return NextResponse.json({ ok: false, error: 'Subscription tidak lengkap.' }, { status: 400 });
        }
        const role = body.role === 'ibu' ? 'ibu' : 'anak';
        savePushSubscription({
            familyId,
            role,
            subscription: body.subscription,
            updatedAt: Date.now(),
        });
        return NextResponse.json({ ok: true, role });
    }
    catch {
        return NextResponse.json({ ok: false, error: 'Gagal menyimpan langganan notifikasi.' }, { status: 500 });
    }
}
