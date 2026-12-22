"""Application settings with explicit validation.

No secret has a usable default: the app refuses to start in non-development
environments when a required value is missing. This is intentional so a
deployment can never fall back to a publicly known key.
"""
from __future__ import annotations

import base64
import hashlib
from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(_BACKEND_DIR / ".env"), ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # --- app -------------------------------------------------------------
    APP_NAME: str = "Nitya CloudTech API"
    APP_ENV: str = "development"
    APP_DEBUG: bool = False
    API_V1_PREFIX: str = "/api/v1"

    # --- secrets ---------------------------------------------------------
    SECRET_KEY: str = ""
    ACCESS_TOKEN_MINUTES: int = 15
    REFRESH_TOKEN_DAYS: int = 30
    SUPER_ADMIN_EMAIL: str = ""
    SUPER_ADMIN_PASSWORD: str = ""

    # --- development seed accounts ---------------------------------------
    # Only used by scripts/bootstrap.py when APP_ENV != production.
    DEMO_INSTRUCTOR_EMAIL: str = ""
    DEMO_INSTRUCTOR_PASSWORD: str = ""
    DEMO_STUDENT_EMAIL: str = ""
    DEMO_STUDENT_PASSWORD: str = ""

    # --- database --------------------------------------------------------
    DATABASE_URL: str = "sqlite:///./nitya_dev.db"
    DB_POOL_SIZE: int = 5
    DB_MAX_OVERFLOW: int = 5

    # --- cors ------------------------------------------------------------
    ALLOWED_ORIGINS: str = "http://localhost:3000,http://localhost:5173"

    # --- razorpay --------------------------------------------------------
    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    RAZORPAY_WEBHOOK_SECRET: str = ""
    RAZORPAY_API_BASE: str = "https://api.razorpay.com/v1"

    # --- ai --------------------------------------------------------------
    AI_PROVIDER: str = "gemma"
    AI_API_KEY: str = ""
    AI_MODEL: str = "gemini/gemma-4-26b-a4b-it"
    AI_BASE_URL: str = "https://api.aitklabs.in/v1"
    AI_TIMEOUT_SECONDS: int = 60
    AI_MAX_RETRIES: int = 2
    # In local dev without an API key, allow deterministic offline fallback
    # (never enabled silently in production unless explicitly set).
    AI_LOCAL_FALLBACK: bool = True

    # Separate free-tier homepage chatbot configuration (never shares paid AI_API_KEY unless explicitly set)
    CHATBOT_PROVIDER: str = ""
    CHATBOT_API_KEY: str = ""
    CHATBOT_MODEL: str = ""
    CHATBOT_BASE_URL: str = ""
    CHATBOT_FALLBACK_PROVIDER: str = "gemini"
    CHATBOT_FALLBACK_MODEL: str = "gemini-3-flash-preview"
    GEMINI_API_KEY: str = ""
    GROQ_API_KEY: str = ""

    # --- email -----------------------------------------------------------
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = ""
    EMAIL_FROM: str = "Nitya CloudTech <no-reply@nityacloudtech.com>"
    SMTP_USE_TLS: bool = True
    SMTP_USE_SSL: bool = False

    # --- bunny stream ----------------------------------------------------
    BUNNY_STREAM_LIBRARY_ID: str = ""
    BUNNY_STREAM_API_KEY: str = ""
    BUNNY_STREAM_CDN_HOST: str = ""

    # --- uploads ---------------------------------------------------------
    UPLOAD_DIR: str = "./uploads"
    MAX_UPLOAD_MB: int = 10

    # --- business --------------------------------------------------------
    BUSINESS_TIMEZONE: str = "Asia/Kolkata"
    WHATSAPP_ACCESS_ENABLED: bool = True
    AI_RESUME_ENABLED: bool = True
    AI_INTERVIEW_ENABLED: bool = True

    # --- urls ------------------------------------------------------------
    FRONTEND_URL: str = "http://localhost:3000"
    BACKEND_URL: str = "http://localhost:8000"

    # --- derived helpers -------------------------------------------------
    @property
    def is_production(self) -> bool:
        return self.APP_ENV.lower() in ("production", "prod")

    @property
    def is_testing(self) -> bool:
        return self.APP_ENV.lower() in ("test", "testing")

    @property
    def cors_origins(self) -> List[str]:
        return [o.strip() for o in self.ALLOWED_ORIGINS.split(",") if o.strip()]

    @property
    def allow_wildcard_origin(self) -> bool:
        return "*" in self.cors_origins

    @property
    def smtp_username(self) -> str:
        return (self.SMTP_USERNAME or self.SMTP_USER or "").strip()

    @property
    def smtp_from(self) -> str:
        return (self.SMTP_FROM or self.EMAIL_FROM or "Nitya CloudTech <no-reply@nityacloudtech.com>").strip()

    @property
    def smtp_configured(self) -> bool:
        return bool(self.SMTP_HOST.strip() and self.smtp_username and self.SMTP_PASSWORD)

    @property
    def ai_configured(self) -> bool:
        return self.AI_PROVIDER.lower() in ("yantra", "openai_compatible", "gemini", "gemma") and bool(
            self.AI_API_KEY.strip()
        )

    @property
    def use_local_ai_fallback(self) -> bool:
        if self.ai_configured:
            return False
        if self.is_production:
            return False
        return bool(self.AI_LOCAL_FALLBACK)

    def field_key(self) -> bytes:
        """Key used to encrypt sensitive at-rest fields (e.g. WhatsApp links).

        Derived from SECRET_KEY, so rotating the secret requires re-encrypting
        those fields (see scripts/rotate_secrets.py, added in Phase 7).
        """
        return base64.urlsafe_b64encode(hashlib.sha256(self.SECRET_KEY.encode()).digest())

    def required_problems(self) -> List[str]:
        """Return a list of human-readable configuration problems."""
        problems: List[str] = []
        if (
            not self.SECRET_KEY
            or self.SECRET_KEY == "change_me_use_a_long_random_value"
            or self.SECRET_KEY.startswith("demo-")
        ):
            problems.append("SECRET_KEY must be set to a long random value")
        elif len(self.SECRET_KEY) < 32:
            problems.append("SECRET_KEY must be at least 32 characters")

        if self.is_production:
            if self.DATABASE_URL.startswith("sqlite"):
                problems.append("DATABASE_URL must point to MySQL in production")
            if not self.RAZORPAY_KEY_ID or not self.RAZORPAY_KEY_SECRET:
                problems.append("RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are required")
            if not self.RAZORPAY_WEBHOOK_SECRET:
                problems.append("RAZORPAY_WEBHOOK_SECRET is required for verified fulfilment")
            if self.allow_wildcard_origin:
                problems.append("ALLOWED_ORIGINS must not contain '*' in production")
            if self.APP_DEBUG:
                problems.append("APP_DEBUG must be false in production")
            for sec_name in ("ADMIN_SESSION_SECRET", "OTP_SECRET"):
                val = str(getattr(self, sec_name, "") or "").strip()
                if len(val) < 16 or val.startswith(("demo-", "change")):
                    problems.append(f"{sec_name} must be a strong non-demo secret in production")
        if self.AI_PROVIDER.lower() != "local_offline" and not self.AI_API_KEY.strip():
            problems.append("AI_API_KEY is empty (AI endpoints will return 503)")
        return problems


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
