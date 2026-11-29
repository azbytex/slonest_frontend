from typing import Annotated, cast

import httpx
from fastapi import Depends, Request

from slonest_ai.config import Settings


def get_settings_dep(request: Request) -> Settings:
    return cast(Settings, request.app.state.settings)


def get_http_client(request: Request) -> httpx.AsyncClient:
    return cast(httpx.AsyncClient, request.app.state.http_client)


SettingsDep = Annotated[Settings, Depends(get_settings_dep)]
HttpClientDep = Annotated[httpx.AsyncClient, Depends(get_http_client)]
