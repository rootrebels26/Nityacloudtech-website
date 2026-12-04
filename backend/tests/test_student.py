"""Student area: purchased-course access, room chat, pinned items and classes."""
from __future__ import annotations

from datetime import timedelta
from decimal import Decimal

import pytest

from app.core.db import utcnow
from app.models.commerce import Enrollment, Order, OrderItem
from app.models.room import AUTHOR_ADMIN, CourseClass, CourseMessage
from app.services.course_access import set_drive_link


@pytest.fixture()
def enroll(db):
    """Create a paid order + enrollment linking a user to a course."""

    def _enroll(user, course) -> Enrollment:
        order = Order(
            order_ref=f"NCT-TEST-{user.id}-{course.id}",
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


def test_recording_drive_link_is_released_only_to_buyers(
    client, db, make_user, make_course, enroll, auth_headers
):
    buyer = make_user("buyer.room@example.com")
    make_user("outsider.room@example.com")
    course = make_course(slug="room-course", price="1000.00", discounted_price_inr=None)
    set_drive_link(course, "https://drive.google.com/drive/folders/SECRET123")
    db.commit()
    enroll(buyer, course)

    buyer_view = client.get("/api/v1/me/courses/room-course", headers=auth_headers("buyer.room@example.com"))
    assert buyer_view.status_code == 200, buyer_view.text
    assert buyer_view.json()["access"]["recording_drive_link"].endswith("SECRET123")

    outsider = client.get(
        "/api/v1/me/courses/room-course", headers=auth_headers("outsider.room@example.com")
    )
    assert outsider.status_code == 403


def test_my_enrollments_lists_purchases(client, db, make_user, make_course, enroll, auth_headers):
    student = make_user("mylist@example.com")
    course = make_course(slug="listed-course", price="500.00", discounted_price_inr=None)
    set_drive_link(course, "https://drive.google.com/drive/folders/ABC")
    db.commit()
    enroll(student, course)

    response = client.get("/api/v1/me/enrollments", headers=auth_headers("mylist@example.com"))
    assert response.status_code == 200
    body = response.json()
    assert body["count"] == 1
    assert body["items"][0]["slug"] == "listed-course"
    assert body["items"][0]["has_recording"] is True
    # The link itself is never in the list payload.
    assert "drive.google" not in str(body)


def test_students_can_chat_and_admins_can_pin(
    client, db, make_user, make_course, enroll, auth_headers
):
    from app.models.identity import ROLE_ADMIN

    student = make_user("chatter@example.com")
    make_user("mod@example.com", role=ROLE_ADMIN)
    course = make_course(slug="chat-course", price="800.00", discounted_price_inr=None)
    enroll(student, course)

    posted = client.post(
        "/api/v1/me/courses/chat-course/messages",
        headers=auth_headers("chatter@example.com"),
        json={"body": "When is the next live class?"},
    )
    assert posted.status_code == 201, posted.text

    admin_post = client.post(
        f"/api/v1/admin/courses/{course.id}/messages",
        headers=auth_headers("mod@example.com"),
        json={"body": "Join the WhatsApp group: chat.whatsapp.com/xyz", "is_pinned": True},
    )
    assert admin_post.status_code == 201, admin_post.text
    assert admin_post.json()["is_pinned"] is True

    room = client.get(
        "/api/v1/me/courses/chat-course", headers=auth_headers("chatter@example.com")
    ).json()
    bodies = [m["body"] for m in room["messages"]]
    assert any("next live class" in b for b in bodies)
    assert any(m["is_pinned"] and m["role"] == AUTHOR_ADMIN for m in room["messages"])


def test_class_schedule_is_visible_to_enrolled_students(
    client, db, make_user, make_course, enroll, auth_headers
):
    student = make_user("classview@example.com")
    course = make_course(slug="class-course", price="1200.00", discounted_price_inr=None)
    enroll(student, course)

    db.add(
        CourseClass(
            course_id=course.id,
            title="Week 1 — Fabric foundations",
            starts_at=utcnow() + timedelta(days=2),
            duration_minutes=90,
            meet_link="https://meet.google.com/abc-defg-hij",
        )
    )
    db.commit()

    response = client.get(
        "/api/v1/me/courses/class-course", headers=auth_headers("classview@example.com")
    )
    assert response.status_code == 200
    classes = response.json()["classes"]
    assert len(classes) == 1
    assert classes[0]["meet_link"].startswith("https://meet.google.com/")


def test_expired_access_is_rejected(client, db, make_user, make_course, enroll, auth_headers):
    student = make_user("expired@example.com")
    course = make_course(slug="expired-course", price="900.00", discounted_price_inr=None)
    enrollment = enroll(student, course)
    enrollment.access_expires_at = utcnow() - timedelta(days=1)
    db.commit()

    response = client.get(
        "/api/v1/me/courses/expired-course", headers=auth_headers("expired@example.com")
    )
    assert response.status_code == 403
