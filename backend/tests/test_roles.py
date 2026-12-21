"""Three roles: admin, instructor, student - and instructor course ownership."""
from __future__ import annotations

from app.models.identity import ROLE_INSTRUCTOR, ROLE_SUPER_ADMIN, ROLE_USER


def test_super_admin_can_create_an_instructor(client, make_user, auth_headers):
    make_user("owner@roles-nct.com", role=ROLE_SUPER_ADMIN)
    headers = auth_headers("owner@roles-nct.com")

    created = client.post(
        "/api/v1/admin/users",
        headers=headers,
        json={
            "email": "mentor@roles-nct.com",
            "full_name": "Meera Mentor",
            "password": "StrongPass123",
            "role": "INSTRUCTOR",
        },
    )
    assert created.status_code == 201, created.text
    body = created.json()
    assert body["role"] == "INSTRUCTOR"

    listed = client.get(
        "/api/v1/admin/users?role=INSTRUCTOR", headers=headers
    )
    assert listed.status_code == 200
    assert any(u["email"] == "mentor@roles-nct.com" for u in listed.json()["items"])


def test_duplicate_instructor_email_is_rejected(client, make_user, auth_headers):
    make_user("owner2@roles-nct.com", role=ROLE_SUPER_ADMIN)
    make_user("mentor2@roles-nct.com", role=ROLE_INSTRUCTOR)

    duplicate = client.post(
        "/api/v1/admin/users",
        headers=auth_headers("owner2@roles-nct.com"),
        json={
            "email": "mentor2@roles-nct.com",
            "full_name": "Second Mentor",
            "password": "StrongPass123",
            "role": "INSTRUCTOR",
        },
    )
    assert duplicate.status_code == 409


def test_instructor_cannot_see_business_overview(client, make_user, auth_headers):
    make_user("mentor3@roles-nct.com", role=ROLE_INSTRUCTOR)
    response = client.get(
        "/api/v1/admin/overview", headers=auth_headers("mentor3@roles-nct.com")
    )
    assert response.status_code == 403


def test_student_cannot_manage_courses(client, make_user, auth_headers):
    make_user("student1@roles-nct.com", role=ROLE_USER)
    response = client.get(
        "/api/v1/admin/courses", headers=auth_headers("student1@roles-nct.com")
    )
    assert response.status_code == 403


def test_instructor_only_sees_and_edits_own_courses(
    client, make_user, auth_headers
):
    make_user("course.admin@roles-nct.com", role=ROLE_SUPER_ADMIN)
    mentor_a = make_user("mentor.a@roles-nct.com", role=ROLE_INSTRUCTOR)
    make_user("mentor.b@roles-nct.com", role=ROLE_INSTRUCTOR)
    adm = auth_headers("course.admin@roles-nct.com")
    a = auth_headers("mentor.a@roles-nct.com")
    b = auth_headers("mentor.b@roles-nct.com")

    # Instructors cannot create platform courses directly (requires courses.write).
    denied_create = client.post(
        "/api/v1/admin/courses",
        headers=a,
        json={"slug": "mentor-a-course", "title": "Mentor A Course", "type": "recorded", "price_inr": 999},
    )
    assert denied_create.status_code == 403, denied_create.text

    # Admin creates the course and assigns it to Mentor A.
    created = client.post(
        "/api/v1/admin/courses",
        headers=adm,
        json={
            "slug": "mentor-a-course",
            "title": "Mentor A Course",
            "type": "recorded",
            "price_inr": 999,
            "instructor_user_id": mentor_a.id,
        },
    )
    assert created.status_code == 201, created.text
    course_id = created.json()["id"]

    # A sees it; B does not.
    assert any(c["id"] == course_id for c in client.get("/api/v1/admin/courses", headers=a).json()["items"])
    assert not any(c["id"] == course_id for c in client.get("/api/v1/admin/courses", headers=b).json()["items"])

    # B cannot touch A's course.
    forbidden = client.post(
        f"/api/v1/admin/courses/{course_id}/messages",
        headers=b,
        json={"body": "hijack", "is_pinned": False},
    )
    assert forbidden.status_code == 403

    own_post = client.post(
        f"/api/v1/admin/courses/{course_id}/messages",
        headers=a,
        json={"body": "Welcome to class 1", "is_pinned": True},
    )
    assert own_post.status_code == 201, own_post.text
    assert own_post.json()["is_pinned"] is True


def test_admin_keeps_access_to_every_instructor_course(client, make_user, auth_headers):
    make_user("owner3@roles-nct.com", role=ROLE_SUPER_ADMIN)
    mentor4 = make_user("mentor4@roles-nct.com", role=ROLE_INSTRUCTOR)

    created = client.post(
        "/api/v1/admin/courses",
        headers=auth_headers("owner3@roles-nct.com"),
        json={
            "slug": "mentor-b-course",
            "title": "Mentor B Course",
            "type": "live",
            "price_inr": 5000,
            "instructor_user_id": mentor4.id,
        },
    )
    assert created.status_code == 201, created.text
    course_id = created.json()["id"]

    admin_view = client.get(
        "/api/v1/admin/courses", headers=auth_headers("owner3@roles-nct.com")
    )
    assert admin_view.status_code == 200
    assert any(c["id"] == course_id for c in admin_view.json()["items"])

    admin_post = client.post(
        f"/api/v1/admin/courses/{course_id}/messages",
        headers=auth_headers("owner3@roles-nct.com"),
        json={"body": "Platform notice", "is_pinned": False},
    )
    assert admin_post.status_code == 201
