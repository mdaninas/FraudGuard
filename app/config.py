from pathlib import Path

from dotenv import load_dotenv
from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parent.parent

# Override any pre-existing (often empty) env vars so the project .env wins.
load_dotenv(PROJECT_ROOT / ".env", override=True)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    anthropic_api_key: str
    anthropic_model: str = "claude-sonnet-4-6"

    database_url: str = f"sqlite:///{PROJECT_ROOT / 'data' / 'fraudguard.db'}"
    chroma_persist_dir: Path = PROJECT_ROOT / "chroma_db"

    app_host: str = "0.0.0.0"
    app_port: int = 8000

    @property
    def sqlite_path(self) -> Path:
        return Path(self.database_url.removeprefix("sqlite:///"))


settings = Settings()
