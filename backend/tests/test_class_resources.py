"""Topic-wise classes, Google Drive resources, validation and visibility rules."""
from __future__ import annotations

from datetime import timedelta
from decimal import Decimal

import pytest

from app.core.db import utcnow
from app.models.commerce import Enrollment, Order, OrderItem
from app.models.identity import ROLE_INSTRUCTOR


@pytest.fixture()
def enroll(db):
    def _enroll(user, course) -> Enrollment:
        order = Order(
            order_ref=f"NCT-RES-{user.id}-{course.id}",
            user_id=user.id,
            status="paid",
            subtotal_inr=Decimal("1000.00"),
            total_inr=Decimal("1000.00"),
            paid_at=utcnow(),
        )
        db.add(order)
        db.flush()
        item = OrderItem(
            order_id=order.id,
            item_type="course",
            course_id=course.id,
            title_snapshot=course.title,
            unit_price_inr=Decimal("1000.00"),
            quantity=1,
            line_total_inr=Decimal("1000.00"),
        )
        db.add(item)
        db.flush()
        enrollment = Enrollment(
            order_id=order.id,
            order_item_id=item.id,
            course_id=course.id,
            user_id=user.id,
            status="active",
        )
        db.add(enrollment)
        db.commit()
        db.refresh(enrollment)
        return enrollment

    return _enroll


def _make_class(client, course_id: int, headers: dict, **overrides) -> dict:
    payload = {
        "title": "Python Functions",
        "description": "Topic 3 — arguments, scope and closures",
        "starts_at": (utcnow() + timedelta(days=3)).isoformat(),
        "duration_minutes": 90,
        "meet_link": "https://meet.google.com/abc-defg-hij",
        **overrides,
    }
    response = client.post(
        f"/api/v1/admin/courses/{course_id}/classes", json=payload, headers=headers
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_instructor_adds_multiple_drive_resources_visible_to_student(
    client, db, make_user, make_course, enroll, auth_headers
):
    instructor = make_user("teacher@example.com", role=ROLE_INSTRUCTOR)
    learner = make_user("learner@example.com")
    course = make_course(
        slug="python-basics", price="1500.00", instructor_user_id=instructor.id
    )
    enroll(learner, course)
    headers = auth_headers("teacher@example.com")

    course_class = _make_class(client, course.id, headers)
    assert course_class["resources"] == []

    resources = [
        {
            "title": "Class recording",
            "resource_type": "recording",
            "url": "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/view",
            "sort_order": 1,
        },
        {
            "title": "Notes (PDF)",
            "resource_type": "pdf",
            "url": "https://drive.google.com/file/d/1ZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZ/view",
            "sort_order": 2,
        },
        {
            "title": "Practice notebook",
            "resource_type": "notes",
            "description": "Solve the five recursion drills before Friday.",
            "sort_order": 3,
        },
    ]
    created = []
    for item in resources:
        response = client.post(
            f"/api/v1/admin/courses/{course.id}/classes/{course_class['id']}/resources",
            json=item,
            headers=headers,
        )
        assert response.status_code == 201, response.text
        created.append(response.json())

    # Drive URLs are normalised to the canonical /file/d/<id>/view form.
    assert created[0]["url"].endswith("/view")
    assert "drive.google.com" in created[0]["url"]
    # Stored encrypted: the plaintext must not be in the database column.
    from app.models.room import ClassResource

    row = db.get(ClassResource, created[0]["id"])
    assert row.url_enc and "drive.google.com" not in row.url_enc

    room = client.get(
        "/api/v1/me/courses/python-basics", headers=auth_headers("learner@example.com")
    )
    assert room.status_code == 200, room.text
    room_classes = room.json()["classes"]
    assert len(room_classes) == 1
    assert len(room_classes[0]["resources"]) == 3

    detail = client.get(
        f"/api/v1/me/courses/python-basics/classes/{course_class['id']}",
        headers=auth_headers("learner@example.com"),
    )
    assert detail.status_code == 200, detail.text
    assert {r["type"] for r in detail.json()["resources"]} == {
        "recording",
        "pdf",
        "notes",
    }


def test_scheduled_resource_stays_hidden_until_its_visibility_date(
    client, db, make_user, make_course, enroll, auth_headers
):
    instructor = make_user("prof@example.com", role=ROLE_INSTRUCTOR)
    student = make_user("waiting@example.com")
    course = make_course(
        slug="scheduled-course", price="900.00", instructor_user_id=instructor.id
    )
    enroll(student, course)
    headers = auth_headers("prof@example.com")
    course_class = _make_class(client, course.id, headers, title="Week 4 — Decorators")

    future = (utcnow() + timedelta(days=7)).isoformat()
    response = client.post(
        f"/api/v1/admin/courses/{course.id}/classes/{course_class['id']}/resources",
        json={
            "title": "Decorator recording",
            "resource_type": "recording",
            "url": "https://drive.google.com/file/d/1FUTUREFILEID0000000000000000000/view",
            "visibility_from": future,
        },
        headers=headers,
    )
    assert response.status_code == 201, response.text
    assert response.json()["is_visible"] is False

    detail = client.get(
        f"/api/v1/me/courses/scheduled-course/classes/{course_class['id']}",
        headers=auth_headers("waiting@example.com"),
    )
    assert detail.status_code == 200
    assert detail.json()["resources"] == []

    # The instructor still sees it, because they manage the class.
    listing = client.get(f"/api/v1/admin/courses/{course.id}/classes", headers=headers)
    assert len(listing.json()["items"][0]["resources"]) == 1


def test_hidden_class_is_not_reachable_by_students(
    client, db, make_user, make_course, enroll, auth_headers
):
    instructor = make_user("later@example.com", role=ROLE_INSTRUCTOR)
    student = make_user("early@example.com")
    course = make_course(
        slug="later-course", price="700.00", instructor_user_id=instructor.id
    )
    enroll(student, course)
    headers = auth_headers("later@example.com")

    course_class = _make_class(
        client,
        course.id,
        headers,
        visibility_from=(utcnow() + timedelta(days=2)).isoformat(),
    )

    detail = client.get(
        f"/api/v1/me/courses/later-course/classes/{course_class['id']}",
        headers=auth_headers("early@example.com"),
    )
    assert detail.status_code == 404


@pytest.mark.parametrize(
    "bad_url",
    [
        "javascript:alert(1)",
        "http://drive.google.com/file/d/abc/view",
        "https://localhost/admin",
        "https://127.0.0.1/secret",
        "https://user:pass@drive.google.com/file/d/abc/view",
        "https://192.168.1.10/drive",
    ],
)
def test_unsafe_resource_urls_are_rejected(
    client, db, make_user, make_course, auth_headers, bad_url
):
    suffix = abs(hash(bad_url)) % 10000
    instructor = make_user(f"owner{suffix}@example.com", role=ROLE_INSTRUCTOR)
    course = make_course(slug=f"unsafe-{suffix}", instructor_user_id=instructor.id)
    headers = auth_headers(instructor.email)
    course_class = _make_class(client, course.id, headers)

    response = client.post(
        f"/api/v1/admin/courses/{course.id}/classes/{course_class['id']}/resources",
        json={"title": "Bad link", "resource_type": "link", "url": bad_url},
        headers=headers,
    )
    assert response.status_code == 422, response.text
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_another_instructor_cannot_touch_someone_elses_class_resources(
    client, db, make_user, make_course, auth_headers
):
    owner = make_user("owner.one@example.com", role=ROLE_INSTRUCTOR)
    make_user("owner.two@example.com", role=ROLE_INSTRUCTOR)
    course = make_course(slug="private-course", instructor_user_id=owner.id)
    course_class = _make_class(client, course.id, auth_headers("owner.one@example.com"))

    response = client.post(
        f"/api/v1/admin/courses/{course.id}/classes/{course_class['id']}/resources",
        json={
            "title": "Hijack",
            "resource_type": "link",
            "url": "https://example.com/hijack",
        },
        headers=auth_headers("owner.two@example.com"),
    )
    assert response.status_code == 403


def test_instructor_edits_and_deletes_own_resource(
    client, db, make_user, make_course, auth_headers
):
    instructor = make_user("editor@example.com", role=ROLE_INSTRUCTOR)
    course = make_course(slug="edit-course", instructor_user_id=instructor.id)
    headers = auth_headers("editor@example.com")
    course_class = _make_class(client, course.id, headers)

    created = client.post(
        f"/api/v1/admin/courses/{course.id}/classes/{course_class['id']}/resources",
        json={
            "title": "Old title",
            "resource_type": "pdf",
            "url": "https://drive.google.com/file/d/1EDITME0000000000000000000000000/view",
        },
        headers=headers,
    ).json()

    patched = client.patch(
        f"/api/v1/admin/courses/{course.id}/classes/{course_class['id']}/resources/{created['id']}",
        json={"title": "Renamed", "sort_order": 9},
        headers=headers,
    )
    assert patched.status_code == 200, patched.text
    assert patched.json()["title"] == "Renamed"
    assert patched.json()["sort_order"] == 9

    removed = client.delete(
        f"/api/v1/admin/courses/{course.id}/classes/{course_class['id']}/resources/{created['id']}",
        headers=headers,
    )
    assert removed.status_code == 200
    assert (
        client.get(
            f"/api/v1/admin/courses/{course.id}/classes/{course_class['id']}/resources",
            headers=headers,
        ).json()["items"]
        == []
    )

