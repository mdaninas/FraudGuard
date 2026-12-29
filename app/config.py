from pathlib import Path

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    anthropic_api_key: SecretStr
    anthropic_model: str = "claude-sonnet-5-6"

    database_url: str = f"sqlite:///{PROJECT_ROOT / 'data' / 'fraudguard.db'}"
    chroma_persist_dir: Path = PROJECT_ROOT / "chroma_db"

    # Folder on persistent storage for investigation history. Used only when its
    # parent (the mount point) exists; otherwise history lives in SQLite alone.
    history_dir: Path | None = None

    app_host: str = "0.0.0.0"
    app_port: int = 8000

    api_key: str = ""
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Auto-bootstrap (load CSV + ingest RAG + train ML) on startup ketika state
    # kosong. Default off agar test suite + dev workflow tidak terpicu.
    # Set true di production deploy (Railway / HF Spaces / Render).
    auto_bootstrap: bool = False

    # Daily cap untuk /investigate (per process, reset on restart). Mencegah
    # API credit habis kalau demo public di-abuse. Sliding window per UTC day.
    daily_investigate_cap: int = 200

    @property
    def anthropic_api_key_value(self) -> str:
        return self.anthropic_api_key.get_secret_value()

    @property
    def sqlite_path(self) -> Path:
        return Path(self.database_url.removeprefix("sqlite:///"))

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


settings = Settings()
