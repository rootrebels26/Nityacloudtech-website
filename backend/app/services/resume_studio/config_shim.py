"""Configuration shim adapting Nitya CloudTech settings for Resume Studio services."""
from __future__ import annotations

import os
from app.core.config import settings as core_settings


class _StudioSettings:
    @property
    def MAX_UPLOAD_SIZE_MB(self) -> int:
        return int(getattr(core_settings, "MAX_UPLOAD_MB", 10) or 10)

    @property
    def AI_PROVIDER(self) -> str:
        return str(getattr(core_settings, "AI_PROVIDER", "local") or "local")

    @property
    def GEMINI_API_KEY(self) -> str:
        return os.getenv("GEMINI_API_KEY", "")

    @property
    def OPENROUTER_API_KEY(self) -> str:
        return os.getenv("OPENROUTER_API_KEY", "")

    @property
    def GROQ_API_KEY(self) -> str:
        return os.getenv("GROQ_API_KEY", "")


settings = _StudioSettings()
