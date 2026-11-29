import asyncio
import json
from collections.abc import AsyncIterator, Callable

import httpx
import pytest

from slonest_ai.config import Settings
from slonest_ai.main import create_app
from slonest_ai.story.prompt import QUESTION_PREFIX

Handler = Callable[[httpx.Request], httpx.Response]


def _settings(**overrides: object) -> Settings:
    base: dict[str, object] = {
        "app_env": "test",
        "ollama_url": "http://ollama.test",
        "story_timeout_s": 0.5,
        "fallback_word_delay_s": 0,
    }
    base.update(overrides)
    return Settings.model_validate(base)


async def _client(handler: Handler, settings: Settings) -> AsyncIterator[httpx.AsyncClient]:
    app = create_app(settings)
    app.state.http_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://ai.test") as client:
        yield client
    await app.state.http_client.aclose()


def _ollama_stream(*pieces: str) -> httpx.Response:
    lines = [json.dumps({"response": p, "done": False}) for p in pieces]
    lines.append(json.dumps({"response": "", "done": True}))
    return httpx.Response(200, content="\n".join(lines).encode())


@pytest.fixture
def make_client() -> Callable[..., AsyncIterator[httpx.AsyncClient]]:
    return lambda handler, **kw: _client(handler, _settings(**kw))


async def test_health_live(make_client) -> None:  # type: ignore[no-untyped-def]
    async for client in make_client(lambda _r: httpx.Response(500)):
        res = await client.get("/health/live")
        assert res.status_code == 200
        assert res.json() == {"status": "ok"}


async def test_health_ready_reports_ollama_down(make_client) -> None:  # type: ignore[no-untyped-def]
    async for client in make_client(lambda _r: httpx.Response(500)):
        res = await client.get("/health/ready")
        assert res.status_code == 200
        assert res.json()["checks"]["ollama"] == "down"


async def test_story_streams_from_ollama(make_client) -> None:  # type: ignore[no-untyped-def]
    seen: list[dict[str, object]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(json.loads(request.content))
        return _ollama_stream("Halo ", "gelas.", f"\n{QUESTION_PREFIX}Siap?")

    async for client in make_client(handler):
        res = await client.post("/v1/story", json={"objectName": "  Gelas  "})
        assert res.status_code == 200
        assert res.headers["content-type"].startswith("text/plain")
        assert res.text == f"Halo gelas.\n{QUESTION_PREFIX}Siap?"
        assert seen[0]["model"] == "qwen2.5:3b"
        assert seen[0]["stream"] is True
        assert '"Gelas"' in str(seen[0]["prompt"])


async def test_story_falls_back_when_ollama_errors(make_client) -> None:  # type: ignore[no-untyped-def]
    async for client in make_client(lambda _r: httpx.Response(503)):
        res = await client.post("/v1/story", json={"objectName": "Boneka"})
        assert res.status_code == 200
        assert "Boneka" in res.text
        assert QUESTION_PREFIX in res.text


async def test_story_falls_back_when_ollama_is_slow(make_client) -> None:  # type: ignore[no-untyped-def]
    async def slow(_request: httpx.Request) -> httpx.Response:
        await asyncio.sleep(2)
        return _ollama_stream("terlambat")

    async for client in make_client(slow, story_timeout_s=0.05):
        res = await client.post("/v1/story", json={"objectName": "Buku"})
        assert res.status_code == 200
        assert "terlambat" not in res.text
        assert QUESTION_PREFIX in res.text


async def test_story_rejects_empty_object_name(make_client) -> None:  # type: ignore[no-untyped-def]
    async for client in make_client(lambda _r: httpx.Response(500)):
        res = await client.post("/v1/story", json={"objectName": "   "})
        assert res.status_code == 422
