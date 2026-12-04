"""Liveness and readiness probes."""
from __future__ import annotations

import time

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db

router = APIRouter(prefix="/health", tags=["Health"])
_STARTED = time.time()


@router.get("")
def health() -> dict:
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "env": settings.APP_ENV,
        "uptime_seconds": round(time.time() - _STARTED, 1),
    }


@router.get("/ready")
def ready(db: Session = Depends(get_db)) -> dict:
    checks = {"database": False, "config": False}
    try:
        db.execute(text("SELECT 1"))
        checks["database"] = True
    except Exception:  # noqa: BLE001 - readiness must never raise
        checks["database"] = False

    problems = settings.required_problems()
    # In development a missing SECRET_KEY is a warning, not a hard failure.
    blocking = [p for p in problems if "SECRET_KEY" in p] if not settings.is_production else problems
    checks["config"] = not blocking
    reasons = {"config": blocking}
    return {"status": "ready" if all(checks.values()) else "degraded", "checks": checks, "reasons": reasons}
