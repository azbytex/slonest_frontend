import { NextResponse } from 'next/server';
import { checkDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

/**
 * Health check untuk PM2 / Docker / Nginx / uptime monitor.
 * 200 = server & database sehat, 503 = database tidak menjawab.
 * Tidak membocorkan detail error ke publik.
 */
export async function GET() {
  let database = 'ok';
  try {
    await checkDb(2000);
  } catch {
    database = 'down';
  }
  const healthy = database === 'ok';
  return NextResponse.json(
    {
      status: healthy ? 'ok' : 'degraded',
      database,
      uptimeSec: Math.round(process.uptime()),
    },
    { status: healthy ? 200 : 503, headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}
