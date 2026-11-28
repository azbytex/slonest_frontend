import { NextRequest, NextResponse } from 'next/server';
import type { PushSubscription } from 'web-push';
import { savePushSubscription } from '@/lib/pushStore';

export const dynamic = 'force-dynamic';

interface SubscribeBody {
  subscription?: PushSubscription;
  roomCode?: string;
  role?: 'ibu' | 'anak';
}

export async function GET() {
  return NextResponse.json({
    publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '',
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as SubscribeBody;
    if (!body.subscription || !body.subscription.endpoint) {
      return NextResponse.json(
        { ok: false, error: 'Subscription tidak lengkap.' },
        { status: 400 }
      );
    }

    const roomCode = (body.roomCode ?? 'global').trim() || 'global';
    const role = body.role === 'ibu' ? 'ibu' : 'anak';

    savePushSubscription({
      roomCode,
      role,
      subscription: body.subscription,
      updatedAt: Date.now(),
    });

    return NextResponse.json({ ok: true, roomCode, role });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Gagal menyimpan langganan notifikasi.' },
      { status: 500 }
    );
  }
}

