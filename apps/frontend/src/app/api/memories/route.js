import { NextResponse } from 'next/server';
import {
  clearAllSavedMemories,
  deleteSavedMemory,
  insertSavedMemory,
  listSavedMemories,
} from '@/lib/db';
import { familyIdFromRequest } from '@/lib/familyAuth';
import { MAX_PHOTO_CHARS, normalizeMemoryEntry } from '@/lib/memoryEntry';
import { readJsonLimited } from '@/lib/readJson';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store, max-age=0' };
const MAX_BODY_BYTES = MAX_PHOTO_CHARS + 64 * 1024;

function unauthorized() {
  return NextResponse.json(
    { ok: false, error: 'Kunci keluarga tidak valid.', memories: [] },
    { status: 401, headers: NO_STORE }
  );
}

function badRequest(error) {
  return NextResponse.json({ ok: false, error }, { status: 400, headers: NO_STORE });
}

export async function GET(req) {
  const familyId = familyIdFromRequest(req);
  if (!familyId) return unauthorized();

  try {
    const memories = await listSavedMemories(familyId);
    return NextResponse.json({ ok: true, memories }, { headers: NO_STORE });
  } catch (err) {
    console.error('[GET /api/memories]', err);
    return NextResponse.json({ ok: true, memories: [] }, { headers: NO_STORE });
  }
}

export async function POST(req) {
  const familyId = familyIdFromRequest(req);
  if (!familyId) return unauthorized();

  const parsed = await readJsonLimited(req, MAX_BODY_BYTES);
  if (!parsed.ok) {
    return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status, headers: NO_STORE });
  }
  const checked = normalizeMemoryEntry(parsed.data);
  if (!checked.ok) return badRequest(checked.error);

  try {
    const saved = await insertSavedMemory(familyId, checked.entry);
    if (!saved) {
      return NextResponse.json(
        { ok: false, error: 'ID kenangan sudah dipakai.' },
        { status: 409, headers: NO_STORE }
      );
    }
    return NextResponse.json({ ok: true, memory: saved }, { headers: NO_STORE });
  } catch (err) {
    console.error('[POST /api/memories]', err);
    return NextResponse.json(
      { ok: false, error: 'Gagal menyimpan kenangan ke database.' },
      { status: 500, headers: NO_STORE }
    );
  }
}

export async function DELETE(req) {
  const familyId = familyIdFromRequest(req);
  if (!familyId) return unauthorized();

  const all = req.nextUrl.searchParams.get('all');
  const id = req.nextUrl.searchParams.get('id');

  try {
    if (all === '1' || all === 'true') {
      await clearAllSavedMemories(familyId);
    } else if (id) {
      await deleteSavedMemory(familyId, id);
    } else {
      return badRequest('Sebutkan id kenangan atau all=1.');
    }

    const memories = await listSavedMemories(familyId);
    return NextResponse.json({ ok: true, memories }, { headers: NO_STORE });
  } catch (err) {
    console.error('[DELETE /api/memories]', err);
    return NextResponse.json({ ok: false, memories: [] }, { status: 500, headers: NO_STORE });
  }
}
