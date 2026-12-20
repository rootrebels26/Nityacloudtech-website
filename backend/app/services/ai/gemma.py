"""Gemma 4 OpenAI-compatible chat-completions provider.

Tuned for ``gemini/gemma-4-26b-a4b-it`` over ``https://api.aitklabs.in/v1``:
- Reserves headroom for Gemma 4 internal thinking tokens so JSON responses
  are never truncated mid-object.
- Uses bounded retries only for transient transport/HTTP statuses.
- Never logs API keys or full request/response bodies.
"""
from __future__ import annotations

import logging
import time

import httpx

from app.core.config import settings
from app.services.ai.base import AIProviderError, AIResult

logger = logging.getLogger("nitya.ai.gemma")

RETRYABLE_STATUS = {408, 409, 429, 500, 502, 503, 504}


class GemmaProvider:
    name = "gemma"

    def __init__(
        self,
        api_key: str | None = None,
        model: str | None = None,
        base_url: str | None = None,
        timeout: int | None = None,
        max_retries: int | None = None,
    ) -> None:
        self.api_key = (api_key if api_key is not None else settings.AI_API_KEY).strip()
        self.model = model or settings.AI_MODEL
        self.base_url = (base_url or settings.AI_BASE_URL).rstrip("/")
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

        # Gemma 4 26B uses ~200-320 internal thinking tokens before emitting final content.
        # Keep a frugal headroom floor so JSON is never truncated without over-allocating output tokens.
        effective_max_tokens = max(int(max_tokens or 450), 380 if json_mode else 240)

        endpoint = (
            f"{self.base_url}/chat/completions"
            if self.base_url.endswith("/v1")
            else f"{self.base_url}/v1/chat/completions"
        )

        payload = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            "temperature": temperature,
            "max_tokens": effective_max_tokens,
            "stream": False,
        }
        if json_mode:
            payload["response_format"] = {"type": "json_object"}

        last_error: str = "unknown error"
        for attempt in range(self.max_retries + 1):
            try:
                with httpx.Client(timeout=self.timeout) as client:
                    response = client.post(
                        endpoint,
                        json=payload,
                        headers={
                            "Authorization": f"Bearer {self.api_key}",
                            "Content-Type": "application/json",
                        },
                    )
            except httpx.TimeoutException:
                last_error = "timeout"
                logger.warning("Gemma timeout (attempt %s)", attempt + 1)
            except httpx.HTTPError as exc:
                last_error = exc.__class__.__name__
                logger.warning("Gemma transport error: %s", last_error)
            else:
                if response.status_code < 400:
                    return self._parse(response)
                if response.status_code == 404 and payload.get("model") == "gemini/gemma-4-26b-a4b-it":
                    payload["model"] = "google/gemma-4-26b-a4b-it"
                    logger.info("Gemma model gemini/gemma-4-26b-a4b-it returned 404; switching to google/gemma-4-26b-a4b-it")
                    continue
                if response.status_code in (400, 404, 422) and "response_format" in payload:
                    payload.pop("response_format", None)
                    logger.info("Gemma HTTP %s with response_format; retrying without response_format", response.status_code)
                    continue
                last_error = f"http_{response.status_code}"
                logger.warning("Gemma HTTP %s (attempt %s)", response.status_code, attempt + 1)
                if response.status_code not in RETRYABLE_STATUS:
                    break

            if attempt < self.max_retries:
                time.sleep(min(2 ** attempt, 4))

        raise AIProviderError(f"AI provider unavailable ({last_error}).")

    # ------------------------------------------------------------------
    def complete_vision(
        self,
        system: str,
        user: str,
        images: list[tuple[str, str]],
        *,
        temperature: float = 0.0,
        max_tokens: int = 900,
        json_mode: bool = True,
    ) -> AIResult:
        """Multimodal vision completion using OpenAI-compatible image_url data URIs.

        ``images`` is a list of ``(mime_type, base64_data)`` tuples.
        Never logs API keys, base64 image payloads, or candidate text.
        """
        if not self.api_key:
            raise AIProviderError("AI provider is not configured.")
        if not images:
            raise AIProviderError("At least one image is required for vision completion.")

        effective_max_tokens = max(int(max_tokens or 600), 380 if json_mode else 240)
        endpoint = (
            f"{self.base_url}/chat/completions"
            if self.base_url.endswith("/v1")
            else f"{self.base_url}/v1/chat/completions"
        )

        content_parts: list[dict] = [{"type": "text", "text": user}]
        for mime, b64 in images:
            content_parts.append(
                {
                    "type": "image_url",
                    "image_url": {"url": f"data:{mime};base64,{b64}"},
                }
            )

        payload = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": content_parts},
            ],
            "temperature": temperature,
            "max_tokens": effective_max_tokens,
            "stream": False,
        }
        if json_mode:
            payload["response_format"] = {"type": "json_object"}

        last_error: str = "unknown error"
        for attempt in range(self.max_retries + 1):
            try:
                with httpx.Client(timeout=self.timeout) as client:
                    response = client.post(
                        endpoint,
                        json=payload,
                        headers={
                            "Authorization": f"Bearer {self.api_key}",
                            "Content-Type": "application/json",
                        },
                    )
            except httpx.TimeoutException:
                last_error = "timeout"
                logger.warning("Gemma vision timeout (attempt %s)", attempt + 1)
            except httpx.HTTPError as exc:
                last_error = exc.__class__.__name__
                logger.warning("Gemma vision transport error: %s", last_error)
            else:
                if response.status_code < 400:
                    return self._parse(response)
                if response.status_code in (400, 404, 422) and "response_format" in payload:
                    payload.pop("response_format", None)
                    continue
                last_error = f"http_{response.status_code}"
                logger.warning("Gemma vision HTTP %s (attempt %s)", response.status_code, attempt + 1)
                if response.status_code not in RETRYABLE_STATUS:
                    break

            if attempt < self.max_retries:
                time.sleep(min(2 ** attempt, 4))

        raise AIProviderError(f"AI vision provider unavailable ({last_error}).")

    # ------------------------------------------------------------------
    def _parse(self, response: httpx.Response) -> AIResult:
        try:
            data = response.json()
            msg = data["choices"][0]["message"]
            choice = msg.get("content") or msg.get("reasoning_content") or ""
        except (ValueError, KeyError, IndexError, TypeError):
            raise AIProviderError("AI provider returned an unexpected payload.")

        usage = data.get("usage") or {}
        return AIResult(
            text=choice,
            model=data.get("model", self.model),
            prompt_tokens=int(usage.get("prompt_tokens") or 0),
            completion_tokens=int(usage.get("completion_tokens") or 0),
            meta={"finish_reason": data["choices"][0].get("finish_reason")},
        )
