from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration loaded from environment / .env file."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Server
    port: int = 3001
    node_env: str = "development"

    # Database
    mongodb_uri: str
    mongodb_db_name: str = "resu-match-ai"

    # File uploads
    upload_dir: str = "uploads"
    public_base_url: str = "http://localhost:3001"

    # JWT authentication (kept compatible with the Express backend so tokens interop)
    jwt_secret: str
    jwt_expires_in_days: int = 7
    jwt_algorithm: str = "HS256"

    # CORS
    cors_origins: str = "*"

    # LLM (OpenRouter-compatible OpenAI API). Replaces the n8n OpenRouter node.
    llm_api_key: str = ""
    llm_base_url: str = "https://openrouter.ai/api/v1"
    llm_model: str = "openai/gpt-4o-mini"
    llm_temperature: float = 0.2

    # Resume screening threshold (score >= threshold => "matched")
    match_threshold: int = 75

    # Chat memory window (number of recent messages retained per session)
    chat_memory_window: int = 20

    @property
    def cors_origins_list(self) -> list[str]:
        raw = self.cors_origins.strip()
        if raw == "*" or raw == "":
            return ["*"]
        return [origin.strip() for origin in raw.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]


settings = get_settings()
