"""Roshni application configuration."""
from __future__ import annotations

import os
from pathlib import Path
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Google Cloud / Vertex AI
    google_cloud_project: str = ""
    google_cloud_location: str = "us-central1"
    google_genai_use_vertexai: bool = True
    gcs_bucket: str = ""
    gemini_api_key: str = ""

    # Models (env-driven, never hardcoded in logic)
    model_fast: str = "gemini-2.5-flash"
    model_smart: str = "gemini-2.5-pro"

    # Cloud Text-to-Speech
    tts_urdu_language_code: str = "ur-IN"
    tts_urdu_voice: str = "ur-IN-Wavenet-A"
    tts_english_language_code: str = "en-US"
    tts_english_voice: str = "en-US-Neural2-F"

    # Security
    admin_secret: str = "roshni-dev-secret"
    telegram_token: str = ""
    telegram_webhook_secret: str = ""

    # Feature flags
    enable_live_voice: bool = False
    use_local_store: bool = True

    # Cost guard
    max_gemini_calls_per_minute: int = 40

    @property
    def rulepacks_dir(self) -> Path:
        return BASE_DIR / "rulepacks"

    @property
    def data_dir(self) -> Path:
        return BASE_DIR / "data"

    @property
    def local_store_dir(self) -> Path:
        p = BASE_DIR / ".local_store"
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def audio_cache_dir(self) -> Path:
        p = BASE_DIR / ".audio_cache"
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def is_cloud_enabled(self) -> bool:
        return bool(self.google_cloud_project) and not self.use_local_store


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
