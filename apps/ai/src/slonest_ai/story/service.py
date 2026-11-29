"""Generasi cerita via Ollama dengan circuit breaker + cadangan lokal (dokumen konsep §4.2B)."""

import asyncio
import json
import logging
from collections.abc import AsyncGenerator, AsyncIterator

import httpx

from slonest_ai.config import Settings
from slonest_ai.story.fallback import fallback_text
from slonest_ai.story.prompt import build_story_prompt

logger = logging.getLogger(__name__)


async def _stream_fallback(object_name: str, delay_s: float) -> AsyncIterator[str]:
    for i, word in enumerate(fallback_text(object_name).split(" ")):
        yield word if i == 0 else f" {word}"
        if delay_s > 0:
            await asyncio.sleep(delay_s)


async def _ollama_chunks(
    client: httpx.AsyncClient, settings: Settings, object_name: str
) -> AsyncGenerator[str, None]:
    payload = {
        "model": settings.ollama_model,
        "prompt": build_story_prompt(object_name),
        "stream": True,
        "options": {
            "num_ctx": settings.ollama_num_ctx,
            "num_predict": settings.ollama_num_predict,
            "temperature": settings.ollama_temperature,
            "top_p": settings.ollama_top_p,
        },
    }
    url = f"{settings.ollama_url.rstrip('/')}/api/generate"
    async with client.stream("POST", url, json=payload) as response:
        response.raise_for_status()
        async for line in response.aiter_lines():
            if not line.strip():
                continue
            try:
                piece = json.loads(line).get("response")
            except json.JSONDecodeError:
                continue
            if piece:
                yield piece


async def stream_story(
    client: httpx.AsyncClient, settings: Settings, object_name: str
) -> AsyncIterator[str]:
    """Mengalirkan cerita kata demi kata; tidak pernah melempar error ke klien.

    Circuit breaker: jika token pertama dari Ollama tidak datang dalam
    `story_timeout_s`, atau Ollama gagal sebelum mengirim apa pun, cerita
    cadangan lokal yang disajikan. Setelah token pertama diterima, batas waktu
    dilepas agar cerita yang sedang mengalir tidak terpotong.
    """
    emitted = False
    chunks = _ollama_chunks(client, settings, object_name)
    try:
        async with asyncio.timeout(settings.story_timeout_s) as deadline:
            first = await anext(chunks, None)
            deadline.reschedule(None)
        if first is not None:
            emitted = True
            yield first
            async for piece in chunks:
                yield piece
    except (TimeoutError, httpx.HTTPError) as exc:
        logger.warning("Ollama tidak tersedia (%s), memakai cerita cadangan", type(exc).__name__)
    finally:
        await chunks.aclose()

    if not emitted:
        async for piece in _stream_fallback(object_name, settings.fallback_word_delay_s):
            yield piece
