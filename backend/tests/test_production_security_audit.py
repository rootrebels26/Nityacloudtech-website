"""Production security audit tests: headers, RBAC, config validation, and auth guards."""
from __future__ import annotations

from app.core.config import Settings


def test_security_headers_present_on_responses(client):
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    assert res.headers.get("X-Content-Type-Options") == "nosniff"
    assert res.headers.get("X-Frame-Options") == "DENY"
    assert res.headers.get("Referrer-Policy") == "strict-origin-when-cross-origin"
    assert "camera=(self)" in (res.headers.get("Permissions-Policy") or "")
    assert res.headers.get("Cache-Control") == "no-store"


def test_production_config_rejects_weak_secrets_and_sqlite():
    s = Settings(
        APP_ENV="production",
        APP_DEBUG=True,
        SECRET_KEY="demo-short",
        DATABASE_URL="sqlite:///./dev.db",
        ALLOWED_ORIGINS="*",
        RAZORPAY_KEY_ID="",
        RAZORPAY_KEY_SECRET="",
        RAZORPAY_WEBHOOK_SECRET="",
        ADMIN_SESSION_SECRET="demo-admin-session-secret",
        OTP_SECRET="short",
    )
    probs = s.required_problems()
    joined = " | ".join(probs)
    assert "SECRET_KEY" in joined
    assert "MySQL" in joined
    assert "ALLOWED_ORIGINS" in joined
    assert "APP_DEBUG" in joined
    assert "RAZORPAY" in joined
    assert "ADMIN_SESSION_SECRET" in joined
    assert "OTP_SECRET" in joined


def test_strict_rbac_blocks_student_from_admin_and_instructor_endpoints(client, make_user, auth_headers):
    make_user("rbac_student@example.com")
    headers = auth_headers("rbac_student@example.com")

    assert client.get("/api/v1/admin/erp/dashboard", headers=headers).status_code in (401, 403)
    assert client.get("/api/v1/lms/instructor/overview", headers=headers).status_code in (401, 403)
    assert client.get("/api/v1/admin/erp/dashboard").status_code == 401
