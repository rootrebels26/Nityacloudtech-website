"""Nitya CloudTech — FastAPI application factory."""
from __future__ import annotations

import logging
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from starlette.responses import Response

from app.api.v1 import (
    admin,
    admin_content,
    admin_courses,
    admin_entitlements,
    admin_erp,
    admin_testing,
    analytics,
    auth,
    chat_rooms,
    chat_ws,
    checkout,
    health,
    interviews,
    lms,
    me,
    public,
    resume_studio,
    resumes,
    student,
)
from app.core.config import settings
from app.core.db import create_all
from app.core.errors import (
    AppError,
    app_error_handler,
    unhandled_error_handler,
    validation_error_handler,
)

logging.basicConfig(
    level=logging.DEBUG if settings.APP_DEBUG else logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger("nitya")


@asynccontextmanager
async def lifespan(app: FastAPI):
    problems = settings.required_problems()
    if settings.is_production and problems:
        # A misconfigured production boot must fail loudly, never silently.
        raise RuntimeError("Invalid configuration: " + "; ".join(problems))
    for problem in problems:
        logger.warning("Configuration warning: %s", problem)

    if not settings.is_production:
        try:
            create_all()
            logger.info("Development schema ensured (SQLite/MySQL).")
        except Exception as exc:  # noqa: BLE001
            logger.error("Could not ensure development schema: %s", exc)

    logger.info("%s started in %s mode", settings.APP_NAME, settings.APP_ENV)
    yield
    logger.info("%s shutting down", settings.APP_NAME)


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description=(
        "Core API for the Nitya CloudTech platform: accounts, subscriptions, "
        "trials, quotas, courses, verified Razorpay payments and the admin ERP."
    ),
    lifespan=lifespan,
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None if settings.is_production else "/redoc",
    openapi_url=None if settings.is_production else "/openapi.json",
)

# --- CORS: explicit allow-list only (never "*" together with credentials) ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept", "X-Requested-With"],
    max_age=600,
)
app.add_middleware(GZipMiddleware, minimum_size=1024)


@app.middleware("http")
async def security_and_trace(request: Request, call_next) -> Response:
    request_id = request.headers.get("x-request-id") or uuid.uuid4().hex[:16]
    started = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = round((time.perf_counter() - started) * 1000, 1)

    response.headers["X-Request-ID"] = request_id
    response.headers["X-Response-Time-ms"] = str(elapsed_ms)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Permissions-Policy", "camera=(self), microphone=(self), geolocation=()")
    response.headers.setdefault("X-XSS-Protection", "0")
    response.headers.setdefault("Cache-Control", "no-store")
    if settings.is_production:
        response.headers.setdefault(
            "Strict-Transport-Security", "max-age=31536000; includeSubDomains"
        )
    return response


app.add_exception_handler(AppError, app_error_handler)
app.add_exception_handler(RequestValidationError, validation_error_handler)
app.add_exception_handler(Exception, unhandled_error_handler)

PREFIX = settings.API_V1_PREFIX
app.include_router(health.router, prefix=PREFIX)
app.include_router(public.router, prefix=PREFIX)
app.include_router(auth.router, prefix=PREFIX)
app.include_router(me.router, prefix=PREFIX)
app.include_router(checkout.router, prefix=PREFIX)
app.include_router(resume_studio.router, prefix=PREFIX)
app.include_router(resumes.router, prefix=PREFIX)
app.include_router(interviews.router, prefix=PREFIX)
app.include_router(student.router, prefix=PREFIX)
app.include_router(admin.router, prefix=PREFIX)
app.include_router(admin_erp.router, prefix=PREFIX)
app.include_router(admin_entitlements.router, prefix=PREFIX)
app.include_router(admin_testing.router, prefix=PREFIX)
app.include_router(admin_courses.router, prefix=PREFIX)
app.include_router(admin_courses.public_router, prefix=PREFIX)
app.include_router(admin_content.router, prefix=PREFIX)
app.include_router(analytics.router, prefix=PREFIX)
app.include_router(chat_rooms.router, prefix=PREFIX)
app.include_router(lms.router, prefix=PREFIX)
app.include_router(chat_ws.router, prefix=PREFIX)


@app.get("/", include_in_schema=False)
def root() -> dict:
    return {
        "service": settings.APP_NAME,
        "docs": "/docs",
        "health": f"{PREFIX}/health",
        "version": "1.0.0",
    }
