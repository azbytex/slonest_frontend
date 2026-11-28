import { NextRequest, NextResponse } from 'next/server';
import { deleteSavedMemory, insertSavedMemory, listSavedMemories } from '@/lib/db';

export const dynamic = 'force-dynamic';

interface SaveMemoryBody {
  id?: string;
  roomCode?: string;
  objectName?: string;
  photoDataUrl?: string;
  storyText?: string;
  chatQuestion?: string;
  createdAt?: string;
}

export async function GET() {
  try {
    const memories = listSavedMemories();
    return NextResponse.json({ ok: true, memories });
  } catch {
    return NextResponse.json({ ok: true, memories: [] });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as SaveMemoryBody;
    const objectName = String(body.objectName || '').trim();
    const storyText = String(body.storyText || '').trim();

    if (!objectName || !storyText) {
      return NextResponse.json({ ok: false, error: 'Data cerita belum lengkap.' }, { status: 400 });
    }

    const saved = insertSavedMemory({
      id: body.id || `story-${Date.now()}`,
      roomCode: String(body.roomCode || ''),
      objectName,
      photoDataUrl: String(body.photoDataUrl || '/images/step_04_simpan.png'),
      storyText,
      chatQuestion: String(
        body.chatQuestion || 'Hal seru apa yang paling kamu ingat dari cerita ini?'
      ),
      createdAt: body.createdAt || new Date().toISOString(),
    });

    const memories = listSavedMemories();
    return NextResponse.json({ ok: true, memory: saved, memories });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Gagal menyimpan kenangan ke database lokal.' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get('id');
    if (id) {
      deleteSavedMemory(id);
    }
    const memories = listSavedMemories();
    return NextResponse.json({ ok: true, memories });
  } catch {
    return NextResponse.json({ ok: false, memories: [] }, { status: 500 });
  }
}

