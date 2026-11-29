from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Konfigurasi dari environment / file .env (lihat .env.example)."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_env: Literal["development", "test", "production"] = "development"
    log_level: Literal["debug", "info", "warning", "error"] = "info"
    cors_origins: list[str] = Field(
        default_factory=lambda: ["http://localhost:3000", "http://localhost:4000"]
    )

    # Ollama (dokumen konsep §4.2B)
    ollama_url: str = "http://127.0.0.1:11434"
    ollama_model: str = "qwen2.5:3b"
    ollama_num_ctx: int = 768
    ollama_num_predict: int = 130
    ollama_temperature: float = 0.7
    ollama_top_p: float = 0.9

    # Circuit breaker: batas waktu sampai token pertama dari Ollama.
    story_timeout_s: float = 6.0
    # Jeda antar kata saat menyajikan cerita cadangan secara streaming.
    fallback_word_delay_s: float = 0.038


@lru_cache
def get_settings() -> Settings:
    return Settings()
