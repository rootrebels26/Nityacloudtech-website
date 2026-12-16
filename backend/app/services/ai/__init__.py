"""Provider factory.

Tests (and future providers) swap the implementation with ``set_provider``;
business code only ever calls ``get_provider``.
"""
from __future__ import annotations

from app.core.config import settings
from app.services.ai.base import AIProvider, AIProviderError, AIResult, extract_json, truncate
from app.services.ai.cache_service import ai_cache
from app.services.ai.gemma import GemmaProvider
from app.services.ai.local_fallback import LocalFallbackProvider

_override: AIProvider | None = None


def get_provider() -> AIProvider:
    if _override is not None:
        return _override
    provider_name = (settings.AI_PROVIDER or "gemma").strip().lower()
    if provider_name == "local_offline":
        return LocalFallbackProvider()
    if provider_name in ("gemma", "gemini", "yantra", "openai_compatible"):
        if settings.AI_API_KEY.strip():
            return GemmaProvider()
        if settings.use_local_ai_fallback:
            return LocalFallbackProvider()
        return GemmaProvider()
    raise AIProviderError(f"Unsupported AI provider: {settings.AI_PROVIDER}")


def set_provider(provider: AIProvider | None) -> None:
    """Inject a provider (used by tests). Pass None to restore the default."""
    global _override
    _override = provider
    ai_cache.clear()


__all__ = [
    "AIProvider",
    "AIProviderError",
    "AIResult",
    "GemmaProvider",
    "LocalFallbackProvider",
    "extract_json",
    "get_provider",
    "set_provider",
    "truncate",
]
