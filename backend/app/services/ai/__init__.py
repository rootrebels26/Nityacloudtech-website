"""Provider factory.

Tests (and future providers) swap the implementation with ``set_provider``;
business code only ever calls ``get_provider``.
"""
from __future__ import annotations

from app.core.config import settings
from app.services.ai.base import AIProvider, AIProviderError, AIResult, extract_json, truncate
from app.services.ai.cache_service import ai_cache
from app.services.ai.deepseek import DeepSeekProvider
from app.services.ai.local_fallback import LocalFallbackProvider

_override: AIProvider | None = None


def get_provider() -> AIProvider:
    if _override is not None:
        return _override
    provider_name = (settings.AI_PROVIDER or "deepseek").strip().lower()
    if provider_name == "local_offline":
        return LocalFallbackProvider()
    if provider_name == "deepseek":
        if settings.DEEPSEEK_API_KEY.strip():
            return DeepSeekProvider()
        if settings.use_local_ai_fallback:
            return LocalFallbackProvider()
        return DeepSeekProvider()
    # Unknown provider names fail loudly rather than silently degrading.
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
    "DeepSeekProvider",
    "LocalFallbackProvider",
    "extract_json",
    "get_provider",
    "set_provider",
    "truncate",
]
