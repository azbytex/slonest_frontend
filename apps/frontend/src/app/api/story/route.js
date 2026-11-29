import { buildDummyStoryForCategory } from '@/lib/dummyStory';
import { readJsonLimited } from '@/lib/readJson';
export const dynamic = 'force-dynamic';
const CIRCUIT_TIMEOUT_MS = 6000;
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
        `Kamu adalah si kungkang Slonest yang lembut, ceria, dan ramah untuk anak Indonesia usia 6–12 tahun.`,
        `Buat 1 cerita mini hangat (3–4 kalimat) berbahasa Indonesia alami tentang benda bernama "${objectName}" yang baru ditemukan anak di dunia nyata agar ia senang meletakkan HP.`,
        `Setelah cerita, tulis tepat di baris baru awalan "PERTANYAAN: " diikuti 1 pertanyaan obrolan seru untuk ibu dan anak.`,
        `Jangan pakai emoji, jangan pakai markdown, dan jangan ceramah.`,
    ].join('\n');
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
        async start(controller) {
            const abortController = new AbortController();
            const circuitTimer = setTimeout(() => {
                abortController.abort();
            }, CIRCUIT_TIMEOUT_MS);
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
            try {
                const res = await fetch(`${ollamaBase}/api/generate`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    signal: abortController.signal,
                    body: JSON.stringify({
                        model: process.env.OLLAMA_MODEL || 'qwen2.5:3b',
                        prompt,
                        stream: true,
                        options: {
                            num_ctx: 512,
                            num_predict: 130,
                            temperature: 0.7,
                            top_p: 0.9,
                        },
                    }),
                });
                clearTimeout(circuitTimer);
                if (!res.ok || !res.body) {
                    await streamFallback();
                    controller.close();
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
                    await streamFallback();
                }
            }
            finally {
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
