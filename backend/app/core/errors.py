"""Uniform error envelope so the frontend never sees a stack trace."""
from __future__ import annotations

from typing import Any, Dict, Optional

from fastapi import Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

# Machine-readable codes used by the Next.js layer
CODE_VALIDATION = "VALIDATION_ERROR"
CODE_UNAUTHENTICATED = "UNAUTHENTICATED"
CODE_FORBIDDEN = "FORBIDDEN"
CODE_NOT_FOUND = "NOT_FOUND"
CODE_CONFLICT = "CONFLICT"
CODE_PAYMENT_NOT_VERIFIED = "PAYMENT_NOT_VERIFIED"
CODE_QUOTA_EXCEEDED = "QUOTA_EXCEEDED"
CODE_RATE_LIMITED = "RATE_LIMITED"
CODE_PROVIDER_UNAVAILABLE = "PROVIDER_UNAVAILABLE"
CODE_SERVER_ERROR = "SERVER_ERROR"


class AppError(Exception):
    """Base class for every deliberate API error."""

    code: str = CODE_SERVER_ERROR
    status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR
    message: str = "Something went wrong."

    def __init__(
        self,
        message: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None,
        code: Optional[str] = None,
        status_code: Optional[int] = None,
    ) -> None:
        super().__init__(message or self.message)
        if message:
            self.message = message
        self.details: Dict[str, Any] = details or {}
        if code:
            self.code = code
        if status_code:
            self.status_code = status_code


class ValidationError(AppError):
    code = CODE_VALIDATION
    status_code = status.HTTP_422_UNPROCESSABLE_ENTITY
    message = "The submitted data is invalid."


class Unauthenticated(AppError):
    code = CODE_UNAUTHENTICATED
    status_code = status.HTTP_401_UNAUTHORIZED
    message = "Authentication required."


class Forbidden(AppError):
    code = CODE_FORBIDDEN
    status_code = status.HTTP_403_FORBIDDEN
    message = "You do not have permission to perform this action."


class NotFound(AppError):
    code = CODE_NOT_FOUND
    status_code = status.HTTP_404_NOT_FOUND
    message = "Resource not found."


class Conflict(AppError):
    code = CODE_CONFLICT
    status_code = status.HTTP_409_CONFLICT
    message = "That resource already exists."


class PaymentNotVerified(AppError):
    code = CODE_PAYMENT_NOT_VERIFIED
    status_code = status.HTTP_400_BAD_REQUEST
    message = "Payment could not be verified."


class QuotaExceeded(AppError):
    code = CODE_QUOTA_EXCEEDED
    status_code = status.HTTP_402_PAYMENT_REQUIRED
    message = "You have reached your plan limit."


class RateLimited(AppError):
    code = CODE_RATE_LIMITED
    status_code = status.HTTP_429_TOO_MANY_REQUESTS
    message = "Too many attempts. Please try again later."


class ProviderUnavailable(AppError):
    code = CODE_PROVIDER_UNAVAILABLE
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    message = "The upstream AI provider is unavailable."


def error_response(
    code: str, message: str, status_code: int, details: Optional[dict] = None
) -> JSONResponse:
    payload: Dict[str, Any] = {"error": {"code": code, "message": message}}
    if details:
        payload["error"]["details"] = details
    return JSONResponse(status_code=status_code, content=payload)


async def app_error_handler(_: Request, exc: AppError) -> JSONResponse:
    return error_response(exc.code, exc.message, exc.status_code, exc.details)


async def validation_error_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
    # Field paths only — never echo submitted values (they may contain secrets)
    fields = [
        {"loc": ".".join(str(p) for p in err.get("loc", [])), "msg": err.get("msg", "invalid")}
        for err in exc.errors()[:20]
    ]
    return error_response(
        CODE_VALIDATION, "The submitted data is invalid.", 422, {"fields": fields}
    )


async def unhandled_error_handler(_: Request, exc: Exception) -> JSONResponse:
    import logging

    logging.getLogger("nitya").exception("Unhandled error: %s", exc)
    return error_response(CODE_SERVER_ERROR, "Something went wrong.", 500)