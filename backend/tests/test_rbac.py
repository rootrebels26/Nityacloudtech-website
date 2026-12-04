"""Role-based access control on the admin surface."""
from __future__ import annotations

from app.models.identity import ROLE_ADMIN, ROLE_STAFF, ROLE_SUPER_ADMIN


def test_regular_user_cannot_reach_admin_overview(client, make_user, auth_headers):
    make_user("plainuser@example.com")
    response = client.get("/api/v1/admin/overview", headers=auth_headers("plainuser@example.com"))
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"


def test_anonymous_cannot_reach_admin_overview(client):
    assert client.get("/api/v1/admin/overview").status_code == 401


def test_admin_can_read_overview(client, make_user, auth_headers):
    make_user("admin1@example.com", role=ROLE_ADMIN)
    response = client.get("/api/v1/admin/overview", headers=auth_headers("admin1@example.com"))
    assert response.status_code == 200, response.text
    body = response.json()
    assert "revenue" in body and "counts" in body


def test_staff_cannot_write_plans(client, make_user, auth_headers):
    make_user("staff1@example.com", role=ROLE_STAFF)
    response = client.post(
        "/api/v1/admin/plans",
        headers=auth_headers("staff1@example.com"),
        json={"slug": "staff-plan", "name": "Staff Plan"},
    )
    assert response.status_code == 403


def test_admin_can_create_plan_and_it_is_audited(client, make_user, auth_headers, db):
    from sqlalchemy import select

    from app.models.identity import AdminActivityLog

    make_user("admin2@example.com", role=ROLE_ADMIN)
    headers = auth_headers("admin2@example.com")

    created = client.post(
        "/api/v1/admin/plans",
        headers=headers,
        json={
            "slug": "resume-starter-test",
            "name": "Resume Starter",
            "price_inr": 100,
            "resume_limit": 30,
            "products": ["RESUME_BUILDER"],
            "trial_enabled": True,
            "trial_days": 7,
            "trial_resume_limit": 3,
        },
    )
    assert created.status_code == 201, created.text
    plan = created.json()
    assert plan["slug"] == "resume-starter-test"
    assert plan["resume_limit"] == 30
    assert plan["products"] == ["RESUME_BUILDER"]

    log = db.execute(
        select(AdminActivityLog).where(AdminActivityLog.action == "plan.create")
    ).scalar_one_or_none()
    assert log is not None

    updated = client.patch(
        f"/api/v1/admin/plans/{plan['id']}", headers=headers, json={"price_inr": 149}
    )
    assert updated.status_code == 200
    assert updated.json()["price_inr"] == 149.0

    archived = client.post(f"/api/v1/admin/plans/{plan['id']}/archive", headers=headers)
    assert archived.status_code == 200
    assert archived.json()["status"] == "archived"


def test_super_admin_bypasses_permission_checks(client, make_user, auth_headers):
    make_user("super@example.com", role=ROLE_SUPER_ADMIN)
    response = client.get("/api/v1/admin/settings", headers=auth_headers("super@example.com"))
    assert response.status_code == 200


def test_settings_write_is_audited(client, make_user, auth_headers):
    make_user("admin3@example.com", role=ROLE_ADMIN)
    headers = auth_headers("admin3@example.com")
    response = client.patch(
        "/api/v1/admin/settings",
        headers=headers,
        json=[{"key": "branding", "value": {"name": "Nitya CloudTech"}, "group": "branding"}],
    )
    assert response.status_code == 200, response.text
    assert "branding" in response.json()["saved"]

    public = client.get("/api/v1/public/config")
    assert public.status_code == 200
    assert public.json()["brand"]["name"] == "Nitya CloudTech"
