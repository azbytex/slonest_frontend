from typing import Any

import httpx
from fastapi import APIRouter

from slonest_ai.api.deps import HttpClientDep, SettingsDep

router = APIRouter(prefix="/health", tags=["health"])


@router.get("/live")
async def live() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/ready")
async def ready(client: HttpClientDep, settings: SettingsDep) -> dict[str, Any]:
    """Selalu 200: tanpa Ollama pun layanan tetap melayani lewat cerita cadangan.

    Field `checks.ollama` memberi tahu apakah LLM aktif dan model sudah di-pull.
    """
    ollama = "down"
    try:
        res = await client.get(f"{settings.ollama_url.rstrip('/')}/api/tags", timeout=2.0)
        res.raise_for_status()
        names = {m.get("name") for m in res.json().get("models", [])}
        ollama = "up" if settings.ollama_model in names else "model_missing"
    except (httpx.HTTPError, ValueError):
        pass
    return {
        "status": "ok" if ollama == "up" else "degraded",
        "checks": {"ollama": ollama, "model": settings.ollama_model},
    }
