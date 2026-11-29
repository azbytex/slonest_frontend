import { buildDummyStoryForCategory } from '@/lib/dummyStory';
import { readJsonLimited } from '@/lib/readJson';
export const dynamic = 'force-dynamic';
// Batas tunggu token pertama sebelum beralih ke cerita cadangan (STORY_TIMEOUT_S)
const CIRCUIT_TIMEOUT_MS = Math.max(2, Number.parseFloat(process.env.STORY_TIMEOUT_S || '6') || 6) * 1000;
// Harus sama dengan pemanasan model di server.mjs, kalau beda Ollama memuat ulang model
const OLLAMA_NUM_CTX = 512;
const TOTAL_TIMEOUT_MS = 25000;
const BREAKER_SLOW_MS = 10000;
const BREAKER_ERROR_MS = 30000;
// Pemutus sirkuit bersama: saat Ollama mati/kewalahan, permintaan berikutnya
// langsung memakai cerita cadangan (anak tidak menunggu, Ollama sempat pulih).
const ollamaBreaker = (globalThis.__slonestOllamaBreaker ??= { openUntil: 0 });
const MAX_OBJECT_NAME_CHARS = 60;
/** Nama benda masuk ke prompt AI: buang baris baru, tanda kutip, dan batasi panjangnya. */
function sanitizeObjectName(value) {
    if (typeof value !== 'string')
        return '';
    return value
        .replace(/[\u0000-\u001f\u007f"`\\]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, MAX_OBJECT_NAME_CHARS);
}
function formatLocalFallbackStreamText(objectName) {
    const fallback = buildDummyStoryForCategory(objectName);
    return `${fallback.storyText}\nPERTANYAAN: ${fallback.chatQuestion}`;
}
export async function POST(req) {
    const parsed = await readJsonLimited(req, 4 * 1024);
    const objectName = (parsed.ok && sanitizeObjectName(parsed.data?.objectName)) || 'Benda Unik';
    const ollamaBase = (process.env.OLLAMA_URL || 'http://127.0.0.1:11434').replace(/\/+$/, '');
    const prompt = [
        `Kamu adalah Kukang, maskot aplikasi Slonest yang lembut, ceria, dan ramah.`,
        `Pembacamu seorang anak Indonesia usia 6–12 tahun. Sapa dia dengan "kamu", jangan panggil dia Slonest atau Kukang.`,
        `Buat 1 cerita mini hangat (3–4 kalimat) berbahasa Indonesia alami tentang benda bernama "${objectName}" yang baru ditemukan anak di dunia nyata agar ia senang meletakkan HP.`,
        `Setelah cerita, tulis tepat di baris baru awalan "PERTANYAAN: " diikuti 1 pertanyaan seru untuk anak (pakai "kamu") yang bisa diobrolkan bersama Ibu.`,
        `Jangan pakai emoji, jangan pakai markdown, dan jangan ceramah.`,
    ].join('\n');
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
        async start(controller) {
            const abortController = new AbortController();
            let timedOut = false;
            // Batas tunggu sampai TOKEN PERTAMA (bukan sekadar header respons)
            const circuitTimer = setTimeout(() => {
                timedOut = true;
                abortController.abort();
            }, CIRCUIT_TIMEOUT_MS);
            // Batas total agar cerita yang macet di tengah tidak menggantung
            const totalTimer = setTimeout(() => abortController.abort(), TOTAL_TIMEOUT_MS);
            let emittedAnyChunk = false;
            const streamFallback = async () => {
                const text = formatLocalFallbackStreamText(objectName);
                const words = text.split(' ');
                for (let i = 0; i < words.length; i += 1) {
                    const piece = (i === 0 ? '' : ' ') + words[i];
                    controller.enqueue(encoder.encode(piece));
                    await new Promise((r) => setTimeout(r, 38));
                }
            };
            // Ollama baru saja bermasalah: langsung pakai cerita cadangan
            if (Date.now() < ollamaBreaker.openUntil) {
                clearTimeout(circuitTimer);
                clearTimeout(totalTimer);
                await streamFallback();
                controller.close();
                return;
            }
            try {
                const res = await fetch(`${ollamaBase}/api/generate`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    signal: abortController.signal,
                    body: JSON.stringify({
                        model: process.env.OLLAMA_MODEL || 'qwen2.5:3b',
                        prompt,
                        stream: true,
                        // Model tetap di RAM (memuat ulang butuh ~6 detik di CPU)
                        keep_alive: -1,
                        options: {
                            num_ctx: OLLAMA_NUM_CTX,
                            num_predict: 130,
                            temperature: 0.7,
                            top_p: 0.9,
                        },
                    }),
                });
                if (!res.ok || !res.body) {
                    // Mis. model belum diunduh: jangan coba lagi selama 30 detik
                    ollamaBreaker.openUntil = Date.now() + BREAKER_ERROR_MS;
                    clearTimeout(circuitTimer);
                    await streamFallback();
                    return;
                }
                const reader = res.body.getReader();
                const decoder = new TextDecoder();
                let buffer = '';
                while (true) {
                    const { done, value } = await reader.read();
                    if (done)
                        break;
                    buffer += decoder.decode(value, { stream: true });
                    const lines = buffer.split('\n');
                    buffer = lines.pop() || '';
                    for (const line of lines) {
                        const trimmed = line.trim();
                        if (!trimmed)
                            continue;
                        try {
                            const parsed = JSON.parse(trimmed);
                            if (parsed.response) {
                                if (!emittedAnyChunk) {
                                    clearTimeout(circuitTimer);
                                    ollamaBreaker.openUntil = 0;
                                }
                                emittedAnyChunk = true;
                                controller.enqueue(encoder.encode(parsed.response));
                            }
                        }
                        catch {
                            // Ignore partial JSON line
                        }
                    }
                }
                if (!emittedAnyChunk) {
                    await streamFallback();
                }
            }
            catch {
                clearTimeout(circuitTimer);
                if (!emittedAnyChunk) {
                    // Lambat (kewalahan) -> istirahat sebentar; tidak terjangkau -> lebih lama
                    ollamaBreaker.openUntil = Date.now() + (timedOut ? BREAKER_SLOW_MS : BREAKER_ERROR_MS);
                    await streamFallback();
                }
            }
            finally {
                clearTimeout(totalTimer);
                controller.close();
            }
        },
    });
    return new Response(stream, {
        status: 200,
        headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
        },
    });
}
