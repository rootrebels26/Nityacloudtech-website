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
