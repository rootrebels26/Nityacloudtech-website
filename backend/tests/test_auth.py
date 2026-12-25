"""Authentication, session rotation and authorization boundaries."""
from __future__ import annotations

from app.core.security import razorpay_signature_is_valid  # noqa: F401  (import smoke)


def _register(client, email="new.user@example.com", password="Password123"):
    return client.post(
        "/api/v1/auth/register",
        json={"full_name": "New User", "email": email, "password": password},
    )


def test_register_returns_token_and_profile(client):
    response = _register(client, "register1@example.com")
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["access_token"]
    assert body["user"]["email"] == "register1@example.com"
    assert body["user"]["role"] == "USER"


def test_register_rejects_duplicate_email(client):
    _register(client, "dup@example.com")
    second = _register(client, "dup@example.com")
    assert second.status_code == 409
    assert second.json()["error"]["code"] == "CONFLICT"


def test_register_rejects_short_password(client):
    response = client.post(
        "/api/v1/auth/register",
        json={"full_name": "Short", "email": "short@example.com", "password": "abc"},
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_login_with_wrong_password_fails(client, make_user):
    make_user("wrongpass@example.com")
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "wrongpass@example.com", "password": "NotThePassword1"},
    )
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHENTICATED"


def test_login_success_then_me(client, make_user):
    make_user("loginok@example.com")
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "loginok@example.com", "password": "Password123"},
    )
    assert response.status_code == 200
    token = response.json()["access_token"]

    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200, me.text
    assert me.json()["email"] == "loginok@example.com"


def test_me_requires_authentication(client):
    response = client.get("/api/v1/auth/me")
    assert response.status_code == 401


def test_me_rejects_garbage_token(client):
    response = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer not-a-jwt"})
    assert response.status_code == 401


def test_refresh_rotates_and_detects_reuse(client, make_user):
    make_user("rotate@example.com")
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "rotate@example.com", "password": "Password123"},
    )
    assert login.status_code == 200

    first_cookie = client.cookies.get("nct_refresh")
    assert first_cookie

    refreshed = client.post("/api/v1/auth/refresh")
    assert refreshed.status_code == 200, refreshed.text
    second_cookie = client.cookies.get("nct_refresh")
    assert second_cookie and second_cookie != first_cookie

    # Replaying the rotated token must kill the family.
    client.cookies.set("nct_refresh", first_cookie)
    replay = client.post("/api/v1/auth/refresh")
    assert replay.status_code == 401
    assert "reuse" in replay.json()["error"]["message"].lower()


def test_logout_clears_session(client, make_user):
    make_user("logout@example.com")
    client.post(
        "/api/v1/auth/login",
        json={"email": "logout@example.com", "password": "Password123"},
    )
    assert client.post("/api/v1/auth/logout").status_code == 200
    client.cookies.clear()
    assert client.post("/api/v1/auth/refresh").status_code == 401


def test_forgot_password_smtp_failure_preserves_prior_token_and_returns_503(
    client, db, make_user, monkeypatch
):
    from app.models.identity import PasswordResetToken
    from app.services.email import EmailResult

    u = make_user("reset.smtp@example.com")

    # 1. First request succeeds -> creates 1 active OTP token
    monkeypatch.setattr(
        "app.api.v1.auth.send_password_reset_otp_email",
        lambda to_email, full_name, otp: EmailResult(sent=True, reason="ok"),
    )
    r1 = client.post("/api/v1/auth/forgot-password", json={"email": u.email})
    assert r1.status_code == 200
    tok1 = db.query(PasswordResetToken).filter(PasswordResetToken.user_id == u.id).one()
    assert tok1.used_at is None

    # 2. Second request fails SMTP -> returns 503 and preserves tok1
    monkeypatch.setattr(
        "app.api.v1.auth.send_password_reset_otp_email",
        lambda to_email, full_name, otp: EmailResult(sent=False, reason="smtp_error"),
    )
    r2 = client.post("/api/v1/auth/forgot-password", json={"email": u.email})
    assert r2.status_code == 503
    db.refresh(tok1)
    assert tok1.used_at is None


def test_reset_password_expiry_single_use_and_replacement_invalidation(
    client, db, make_user, monkeypatch
):
    from datetime import timedelta
    from app.core.db import utcnow
    from app.models.identity import PasswordResetToken
    from app.services.email import EmailResult

    u = make_user("reset.lifecycle@example.com")
    captured_otps: list[str] = []

    def _capture(to_email, full_name, otp):
        captured_otps.append(otp)
        return EmailResult(sent=True, reason="ok")

    monkeypatch.setattr("app.api.v1.auth.send_password_reset_otp_email", _capture)

    # Non-enumerating response for unknown email
    unknown = client.post("/api/v1/auth/forgot-password", json={"email": "nobody.here@example.com"})
    assert unknown.status_code == 200

    # Issue OTP 1, then replace with OTP 2
    assert client.post("/api/v1/auth/forgot-password", json={"email": u.email}).status_code == 200
    assert client.post("/api/v1/auth/forgot-password", json={"email": u.email}).status_code == 200
    otp1, otp2 = captured_otps[0], captured_otps[1]
    assert len(otp1) == 6 and otp1.isdigit()
    assert len(otp2) == 6 and otp2.isdigit()

    # Replaced OTP 1 must be rejected
    r_old = client.post(
        "/api/v1/auth/reset-password",
        json={"email": u.email, "otp": otp1, "new_password": "NewPassword123!"},
    )
    assert r_old.status_code == 422

    # OTP 2 succeeds once, then replay is rejected
    r_ok = client.post(
        "/api/v1/auth/reset-password",
        json={"email": u.email, "otp": otp2, "new_password": "NewPassword123!"},
    )
    assert r_ok.status_code == 200
    r_replay = client.post(
        "/api/v1/auth/reset-password",
        json={"email": u.email, "otp": otp2, "new_password": "OtherPassword123!"},
    )
    assert r_replay.status_code == 422

    # Expired OTP is rejected
    assert client.post("/api/v1/auth/forgot-password", json={"email": u.email}).status_code == 200
    otp3 = captured_otps[2]
    row3 = db.query(PasswordResetToken).filter(PasswordResetToken.user_id == u.id, PasswordResetToken.used_at.is_(None)).one()
    row3.expires_at = utcnow() - timedelta(minutes=1)
    db.commit()
    r_exp = client.post(
        "/api/v1/auth/reset-password",
        json={"email": u.email, "otp": otp3, "new_password": "ExpiredPassword123!"},
    )
    assert r_exp.status_code == 422


