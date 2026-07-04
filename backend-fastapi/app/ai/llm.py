from functools import lru_cache

from langchain_openai import ChatOpenAI

from app.config import settings


class LLMNotConfiguredError(RuntimeError):
    """Raised when an LLM call is attempted without an API key configured."""


@lru_cache
def get_chat_model() -> ChatOpenAI:
    """Build the shared chat model.

    Points at an OpenAI-compatible endpoint (OpenRouter by default), mirroring the
    OpenRouter node that the n8n workflows used.
    """
    if not settings.llm_api_key:
        raise LLMNotConfiguredError(
            "LLM_API_KEY is not set. Configure it in backend-fastapi/.env to enable AI features."
        )

    return ChatOpenAI(
        model=settings.llm_model,
        api_key=settings.llm_api_key,
        base_url=settings.llm_base_url,
        temperature=settings.llm_temperature,
    )
