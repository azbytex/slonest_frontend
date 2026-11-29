from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, ConfigDict, Field

from slonest_ai.api.deps import HttpClientDep, SettingsDep
from slonest_ai.story.service import stream_story

router = APIRouter(prefix="/v1", tags=["story"])


class StoryRequest(BaseModel):
    """Sama dengan `storyRequestSchema` di packages/contracts."""

    model_config = ConfigDict(populate_by_name=True, str_strip_whitespace=True)

    object_name: str = Field(alias="objectName", min_length=1, max_length=80)


@router.post(
    "/story",
    response_class=StreamingResponse,
    responses={200: {"content": {"text/plain": {}}}},
)
async def create_story(
    body: StoryRequest, client: HttpClientDep, settings: SettingsDep
) -> StreamingResponse:
    """Cerita mini 3-4 kalimat + baris `PERTANYAAN: ...`, dialirkan sebagai text/plain."""
    return StreamingResponse(
        stream_story(client, settings, body.object_name),
        media_type="text/plain; charset=utf-8",
        headers={"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"},
    )
