import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from slonest_ai import __version__
from slonest_ai.api import health, story
from slonest_ai.config import Settings, get_settings


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    logging.basicConfig(level=settings.log_level.upper())

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        # Satu HTTP client (connection pool) untuk seluruh umur proses.
        async with httpx.AsyncClient(
            timeout=httpx.Timeout(connect=2.0, read=30.0, write=5.0, pool=5.0)
        ) as client:
            app.state.http_client = client
            yield

    app = FastAPI(
        title="Slonest AI",
        version=__version__,
        lifespan=lifespan,
        docs_url=None if settings.app_env == "production" else "/docs",
        redoc_url=None,
    )
    app.state.settings = settings

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )

    app.include_router(health.router)
    app.include_router(story.router)
    return app


app = create_app()
