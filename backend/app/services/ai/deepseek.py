"""DeepSeek chat-completions provider.

OpenAI-compatible protocol, so the same class works for any compatible
endpoint by changing AI_PROVIDER settings (base URL + model).
"""
from __future__ import annotations

import logging
import time

import httpx

from app.core.config import settings
from app.services.ai.base import AIProviderError, AIResult

logger = logging.getLogger("nitya.ai.deepseek")

RETRYABLE_STATUS = {408, 409, 429, 500, 502, 503, 504}


class DeepSeekProvider:
    name = "deepseek"

    def __init__(
        self,
        api_key: str | None = None,
        model: str | None = None,
        base_url: str | None = None,
        timeout: int | None = None,
        max_retries: int | None = None,
    ) -> None:
        self.api_key = api_key if api_key is not None else settings.DEEPSEEK_API_KEY
        self.model = model or settings.DEEPSEEK_MODEL
        self.base_url = (base_url or settings.DEEPSEEK_BASE_URL).rstrip("/")
        self.timeout = timeout or settings.AI_TIMEOUT_SECONDS
        self.max_retries = settings.AI_MAX_RETRIES if max_retries is None else max_retries

    # ------------------------------------------------------------------
    def complete(
        self,
        system: str,
        user: str,
        *,
        temperature: float = 0.4,
        max_tokens: int = 1200,
        json_mode: bool = False,
    ) -> AIResult:
        if not self.api_key:
            raise AIProviderError("AI provider is not configured.")

        payload = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            "temperature": temperature,
            "max_tokens": max_tokens,
            "stream": False,
        }
        if json_mode:
            payload["response_format"] = {"type": "json_object"}

        last_error: str = "unknown error"
        for attempt in range(self.max_retries + 1):
            try:
                with httpx.Client(timeout=self.timeout) as client:
                    response = client.post(
                        f"{self.base_url}/chat/completions",
                        json=payload,
                        headers={
                            "Authorization": f"Bearer {self.api_key}",
                            "Content-Type": "application/json",
                        },
                    )
            except httpx.TimeoutException:
                last_error = "timeout"
                logger.warning("DeepSeek timeout (attempt %s)", attempt + 1)
            except httpx.HTTPError as exc:
                # Never log the response body or the key.
                last_error = exc.__class__.__name__
                logger.warning("DeepSeek transport error: %s", last_error)
            else:
                if response.status_code < 400:
                    return self._parse(response)
                last_error = f"http_{response.status_code}"
                logger.warning("DeepSeek HTTP %s (attempt %s)", response.status_code, attempt + 1)
                if response.status_code not in RETRYABLE_STATUS:
                    break

            if attempt < self.max_retries:
                time.sleep(min(2 ** attempt, 4))

        raise AIProviderError(f"AI provider unavailable ({last_error}).")

    # ------------------------------------------------------------------
    def _parse(self, response: httpx.Response) -> AIResult:
        try:
            data = response.json()
            choice = data["choices"][0]["message"]["content"]
        except (ValueError, KeyError, IndexError, TypeError):
            raise AIProviderError("AI provider returned an unexpected payload.")

        usage = data.get("usage") or {}
        return AIResult(
            text=choice or "",
            model=data.get("model", self.model),
            prompt_tokens=int(usage.get("prompt_tokens") or 0),
            completion_tokens=int(usage.get("completion_tokens") or 0),
            meta={"finish_reason": data["choices"][0].get("finish_reason")},
        )
