import { NextResponse } from 'next/server';
import {
  clearAllSavedMemories,
  deleteSavedMemory,
  insertSavedMemory,
  listSavedMemories,
} from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const memories = await listSavedMemories();
    return NextResponse.json(
      { ok: true, memories },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err) {
    console.error('[GET /api/memories]', err);
    return NextResponse.json(
      { ok: true, memories: [] },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const objectName = String(body.objectName || '').trim();
    const storyText  = String(body.storyText  || '').trim();

    if (!objectName || !storyText) {
      return NextResponse.json(
        { ok: false, error: 'Data cerita belum lengkap.' },
        { status: 400 }
      );
    }

    const saved = await insertSavedMemory({
      id:           body.id || `story-${Date.now()}`,
      roomCode:     String(body.roomCode     || ''),
      objectName,
      photoDataUrl: String(body.photoDataUrl || '/images/step_04_simpan.png'),
      storyText,
      chatQuestion: String(body.chatQuestion || 'Hal seru apa yang paling kamu ingat dari cerita ini?'),
      createdAt:    body.createdAt || new Date().toISOString(),
    });

    return NextResponse.json(
      { ok: true, memory: saved },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err) {
    console.error('[POST /api/memories]', err);
    return NextResponse.json(
      { ok: false, error: 'Gagal menyimpan kenangan ke database.' },
      { status: 500 }
    );
  }
}

export async function DELETE(req) {
  try {
    const all = req.nextUrl.searchParams.get('all');
    const id  = req.nextUrl.searchParams.get('id');

    if (all === '1' || all === 'true') {
      await clearAllSavedMemories();
    } else if (id) {
      await deleteSavedMemory(id);
    }

    const memories = await listSavedMemories();
    return NextResponse.json(
      { ok: true, memories },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err) {
    console.error('[DELETE /api/memories]', err);
    return NextResponse.json({ ok: false, memories: [] }, { status: 500 });
  }
}
