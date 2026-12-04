"""Provider-agnostic AI interface.

Business logic depends only on this module, so swapping DeepSeek for another
provider is a single new subclass — no service or route changes.
"""
from __future__ import annotations

import json
import logging
import re
from dataclasses import dataclass, field
from typing import Any, Optional, Protocol

logger = logging.getLogger("nitya.ai")


class AIProviderError(Exception):
    """Raised when the upstream model cannot answer (timeout, 5xx, bad JSON)."""


@dataclass
class AIResult:
    text: str
    model: str
    prompt_tokens: int = 0
    completion_tokens: int = 0
    meta: dict = field(default_factory=dict)

    @property
    def total_tokens(self) -> int:
        return self.prompt_tokens + self.completion_tokens


class AIProvider(Protocol):
    name: str

    def complete(
        self,
        system: str,
        user: str,
        *,
        temperature: float = 0.4,
        max_tokens: int = 1200,
        json_mode: bool = False,
    ) -> AIResult: ...


_JSON_BLOCK = re.compile(r"```(?:json)?\s*(.*?)```", re.DOTALL)


def extract_json(text: str) -> dict:
    """Parse model output defensively: fenced blocks, stray prose, trailing commas."""
    if not text or not text.strip():
        raise AIProviderError("The model returned an empty response.")

    candidates = [m.group(1) for m in _JSON_BLOCK.finditer(text)]
    candidates.append(text)
    start, end = text.find("{"), text.rfind("}")
    if start != -1 and end > start:
        candidates.append(text[start : end + 1])

    for candidate in candidates:
        cleaned = candidate.strip().strip(",")
        for attempt in (cleaned, re.sub(r",\s*([}\]])", r"\1", cleaned)):
            try:
                parsed = json.loads(attempt)
                if isinstance(parsed, dict):
                    return parsed
            except (json.JSONDecodeError, TypeError):
                continue

    logger.warning("Model output was not valid JSON (length=%s)", len(text))
    raise AIProviderError("The model response could not be understood. Please retry.")


def truncate(value: Any, limit: int = 12000) -> str:
    """Keep prompts bounded so a large resume cannot blow the context window."""
    text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)
    return text if len(text) <= limit else text[:limit] + "…"
