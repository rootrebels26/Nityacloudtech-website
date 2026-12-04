"""AI request telemetry and approximate cost tracking."""
from __future__ import annotations

import logging
from typing import Optional

from sqlalchemy.orm import Session

from app.models.ai import AIUsageLog

logger = logging.getLogger("nitya.ai.telemetry")

# Approximate DeepSeek chat pricing converted conservatively to INR (~85 INR/USD):
# ~$0.27 / 1M input tokens, ~$1.10 / 1M output tokens
INR_PER_1K_INPUT = 0.023
INR_PER_1K_OUTPUT = 0.094


def estimate_cost_inr(model: str, prompt_tokens: int, completion_tokens: int) -> float:
    if model in ("local", "local-offline", "fake-1"):
        return 0.0
    cost = (prompt_tokens / 1000.0) * INR_PER_1K_INPUT + (
        completion_tokens / 1000.0
    ) * INR_PER_1K_OUTPUT
    return round(cost, 6)


def record_ai_usage(
    db: Session,
    *,
    user_id: Optional[int],
    product: str,
    operation: str,
    provider: str,
    model: str,
    prompt_tokens: int = 0,
    completion_tokens: int = 0,
    latency_ms: int = 0,
    status: str = "ok",
    error_message: Optional[str] = None,
    is_admin_test: bool = False,
) -> None:
    try:
        log = AIUsageLog(
            user_id=user_id,
            product=product[:32],
            operation=operation[:48],
            provider=provider[:32],
            model=model[:64],
            prompt_tokens=max(0, int(prompt_tokens)),
            completion_tokens=max(0, int(completion_tokens)),
            estimated_cost_inr=estimate_cost_inr(model, prompt_tokens, completion_tokens),
            latency_ms=max(0, int(latency_ms)),
            status=status[:16],
            error_message=(error_message or "")[:255] or None,
            is_admin_test=bool(is_admin_test),
        )
        db.add(log)
        db.commit()
    except Exception as exc:  # noqa: BLE001 - telemetry must never crash a request
        logger.debug("Could not write AI usage log: %s", exc)
        db.rollback()
