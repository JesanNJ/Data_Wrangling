from __future__ import annotations

import os
from pathlib import Path
from functools import lru_cache
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[2]  # lab_04/fullstack/backend
ROOT_ENV = BASE_DIR.parent / ".env"
BACKEND_ENV = BASE_DIR / ".env"

# Load root fullstack/.env first, then backend/.env if present
if ROOT_ENV.exists():
    load_dotenv(ROOT_ENV, override=False)
if BACKEND_ENV.exists():
    load_dotenv(BACKEND_ENV, override=True)


def _normalize_db_url(raw_url: str) -> str:
    url = raw_url.strip()
    if url.startswith("postgres://"):
        url = "postgresql+psycopg://" + url[len("postgres://"):]
    elif url.startswith("postgresql://") and "+psycopg" not in url and "+asyncpg" not in url:
        url = "postgresql+psycopg://" + url[len("postgresql://"):]
    return url


def _is_placeholder_url(url: str) -> bool:
    placeholders = ("[PROJECT-REF]", "[YOUR-DB-PASSWORD]", "[REGION]", "your-project-ref")
    return not url or any(token in url for token in placeholders)


class Settings:
    def __init__(self) -> None:
        self.APP_NAME: str = "CivicPulse AI"
        self.APP_ENV: str = os.getenv("APP_ENV", "development")

        raw_db_url = os.getenv("DATABASE_URL", "")
        self.ALLOW_SQLITE_FALLBACK: bool = os.getenv("ALLOW_SQLITE_FALLBACK", "true").lower() == "true"
        self.SQLITE_FALLBACK_URL: str = os.getenv(
            "SQLITE_FALLBACK_URL",
            f"sqlite:///{(BASE_DIR / 'civicpulse_local.db').as_posix()}",
        )

        if raw_db_url and not _is_placeholder_url(raw_db_url):
            self.DATABASE_URL = _normalize_db_url(raw_db_url)
            self.DB_MODE = "supabase_postgresql" if "supabase" in self.DATABASE_URL else "postgresql"
        elif self.ALLOW_SQLITE_FALLBACK:
            self.DATABASE_URL = self.SQLITE_FALLBACK_URL
            self.DB_MODE = "sqlite_fallback"
        else:
            raise RuntimeError(
                "DATABASE_URL is not configured with a valid Supabase PostgreSQL connection string."
            )

        self.SUPABASE_URL: str = os.getenv("SUPABASE_URL", "")
        self.SUPABASE_ANON_KEY: str = os.getenv("SUPABASE_ANON_KEY", "")
        self.SUPABASE_SERVICE_ROLE_KEY: str = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
        self.SUPABASE_STORAGE_BUCKET: str = os.getenv("SUPABASE_STORAGE_BUCKET", "issue-images")

        self.JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "civicpulse-dev-secret-change-me")
        self.JWT_ALGORITHM: str = os.getenv("JWT_ALGORITHM", "HS256")
        self.ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))

        raw_cors = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
        self.CORS_ORIGINS: list[str] = [origin.strip() for origin in raw_cors.split(",") if origin.strip()]

        upload_dir = os.getenv("UPLOAD_DIR", "./uploads")
        upload_path = Path(upload_dir)
        if not upload_path.is_absolute():
            upload_path = BASE_DIR / upload_path
        self.UPLOAD_DIR: Path = upload_path
        self.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
