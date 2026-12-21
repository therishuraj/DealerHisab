from __future__ import annotations
from pathlib import Path
from pydantic_settings import BaseSettings

_DEFAULT_DB = Path.home() / ".dealerhisab" / "dealerhisab.db"

class Settings(BaseSettings):
    DATABASE_URL: str = f"sqlite:////{_DEFAULT_DB}"
    PORTAL_BASE: str = "https://epos.bihar.gov.in/Epos_Spring"
    PORTAL_TIMEOUT: float = 30.0
    CACHE_TTL_MINUTES: int = 30
    PORT: int = 8001
    CORS_ORIGINS: list[str] = ["http://localhost:3000", "http://localhost:3001"]

    model_config = {"env_file": ".env", "extra": "ignore"}

settings = Settings()
