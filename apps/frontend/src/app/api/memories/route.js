import { NextResponse } from 'next/server';
import {
  clearAllSavedMemories,
  deleteSavedMemory,
  insertSavedMemory,
  listSavedMemories,
} from '@/lib/db';
import { familyIdFromRequest } from '@/lib/familyAuth';
import { readJsonLimited } from '@/lib/readJson';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store, max-age=0' };
// Foto dikecilkan di HP jadi ~100-300 KB; 3 MB base64 masih memberi ruang lega
const MAX_PHOTO_CHARS = 3 * 1024 * 1024;
const MAX_BODY_BYTES = MAX_PHOTO_CHARS + 64 * 1024;
const MAX_TEXT_CHARS = 4000;
const MAX_SHORT_CHARS = 120;
const ID_PATTERN = /^[A-Za-z0-9_-]{1,80}$/;
const SAFE_PHOTO_PATTERN = /^(data:image\/(jpeg|png|webp|gif);base64,|\/(images|landing)\/[\w.-]+$)/;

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
  const body = parsed.data;

  const id = String(body?.id || `story-${Date.now()}`);
  const objectName = String(body?.objectName || '').trim();
  const storyText = String(body?.storyText || '').trim();
  const chatQuestion = String(
    body?.chatQuestion || 'Hal seru apa yang paling kamu ingat dari cerita ini?'
  ).trim();
  const photoDataUrl = String(body?.photoDataUrl || '/landing/step_04_simpan.webp');
  const roomCode = String(body?.roomCode || '');
  const createdAtRaw = body?.createdAt ? new Date(body.createdAt) : new Date();
  const createdAt = Number.isNaN(createdAtRaw.getTime())
    ? new Date().toISOString()
    : createdAtRaw.toISOString();

  if (!objectName || !storyText) return badRequest('Data cerita belum lengkap.');
  if (!ID_PATTERN.test(id)) return badRequest('ID kenangan tidak valid.');
  if (!/^\d{0,4}$/.test(roomCode)) return badRequest('Kode room tidak valid.');
  if (objectName.length > MAX_SHORT_CHARS) return badRequest('Nama benda terlalu panjang.');
  if (storyText.length > MAX_TEXT_CHARS || chatQuestion.length > MAX_TEXT_CHARS) {
    return badRequest('Cerita terlalu panjang.');
  }
  if (photoDataUrl.length > MAX_PHOTO_CHARS) return badRequest('Foto terlalu besar.');
  if (!SAFE_PHOTO_PATTERN.test(photoDataUrl)) return badRequest('Format foto tidak didukung.');

  try {
    const saved = await insertSavedMemory(familyId, {
      id,
      roomCode,
      objectName,
      photoDataUrl,
      storyText,
      chatQuestion,
      createdAt,
    });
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
