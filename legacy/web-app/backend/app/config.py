from __future__ import annotations

import os
from pathlib import Path

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    APP_PASSWORD: str = "changeme"
    DATA_DIR: str = str(Path.home() / "ration_data")
    SECRET_KEY: str = "change-this-secret-key-in-production"
    SESSION_MAX_AGE: int = 86400  # 24 hours
    DEFAULT_LOOKBACK_MONTHS: int = 3
    DEFAULT_RETENTION_DAYS: int = 180
    LOG_LEVEL: str = "INFO"
    # In .env as JSON, e.g. CORS_ORIGINS=["https://example.com"]
    CORS_ORIGINS: list[str] = []

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()

# Ensure DATA_DIR exists
Path(settings.DATA_DIR).mkdir(parents=True, exist_ok=True)
