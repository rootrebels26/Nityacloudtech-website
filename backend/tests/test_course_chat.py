"""Course chat: pagination, pinning, read receipts, moderation and isolation."""
from __future__ import annotations

from decimal import Decimal

import pytest
from starlette.websockets import WebSocketDisconnect

from app.core.db import utcnow
from app.models.commerce import Enrollment, Order, OrderItem
from app.models.identity import ROLE_ADMIN, ROLE_INSTRUCTOR


@pytest.fixture()
def enroll(db):
    def _enroll(user, course) -> Enrollment:
        order = Order(
            order_ref=f"NCT-CHAT-{user.id}-{course.id}",
            user_id=user.id,
            status="paid",
            subtotal_inr=Decimal("800.00"),
            total_inr=Decimal("800.00"),
            paid_at=utcnow(),
        )
        db.add(order)
        db.flush()
        item = OrderItem(
            order_id=order.id,
            item_type="course",
            course_id=course.id,
            title_snapshot=course.title,
            unit_price_inr=Decimal("800.00"),
            quantity=1,
            line_total_inr=Decimal("800.00"),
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


def _token(client, email: str, password: str = "Password123") -> str:
    response = client.post(
        "/api/v1/auth/login", json={"email": email, "password": password}
    )
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def _post(client, slug: str, headers: dict, body: str) -> dict:
    response = client.post(
        f"/api/v1/me/courses/{slug}/messages", json={"body": body}, headers=headers
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_message_pagination_and_pinned_section(
    client, db, make_user, make_course, enroll, auth_headers
):
    student = make_user("pager@example.com")
    admin = make_user("admin.chat@example.com", role=ROLE_ADMIN)
    course = make_course(slug="paged-course", price="800.00", discounted_price_inr=None)
    enroll(student, course)

    for index in range(12):
        _post(client, "paged-course", auth_headers("pager@example.com"), f"message {index}")

    pinned = client.post(
        f"/api/v1/admin/courses/{course.id}/messages",
        json={
            "body": "Live class at 7pm: https://meet.google.com/xyz-abcd-efg",
            "is_pinned": True,
        },
        headers=auth_headers("admin.chat@example.com"),
    )
    assert pinned.status_code == 201, pinned.text
    assert pinned.json()["is_pinned"] is True

    page = client.get(
        "/api/v1/me/courses/paged-course/messages?limit=5",
        headers=auth_headers("pager@example.com"),
    )
    assert page.status_code == 200, page.text
    body = page.json()
    assert len(body["items"]) == 5
    assert body["has_more"] is True
    # Newest last: the pinned announcement is the most recent message.
    assert body["items"][-1]["is_pinned"] is True
    assert body["items"][-2]["body"] == "message 11"

    older = client.get(
        f"/api/v1/me/courses/paged-course/messages?limit=5&before_id={body['items'][0]['id']}",
        headers=auth_headers("pager@example.com"),
    ).json()
    assert len(older["items"]) == 5
    assert older["items"][-1]["id"] < body["items"][0]["id"]

    room = client.get(
        "/api/v1/me/courses/paged-course", headers=auth_headers("pager@example.com")
    ).json()
    assert len(room["pinned"]) == 1
    assert room["pinned"][0]["role"] == "admin"
    assert "meet.google.com" in room["pinned"][0]["body"]
    assert admin.id


def test_unread_counts_and_read_receipts(
    client, db, make_user, make_course, enroll, auth_headers
):
    instructor = make_user("mentor@example.com", role=ROLE_INSTRUCTOR)
    student = make_user("reader@example.com")
    course = make_course(
        slug="receipt-course", price="800.00", instructor_user_id=instructor.id
    )
    enroll(student, course)

    first = _post(
        client, "receipt-course", auth_headers("mentor@example.com"), "Welcome to week 1"
    )
    second = _post(
        client, "receipt-course", auth_headers("mentor@example.com"), "Please read chapter 2"
    )

    room = client.get(
        "/api/v1/me/courses/receipt-course", headers=auth_headers("reader@example.com")
    ).json()
    assert room["unread"] == 2
    assert room["seen_through"] == 0

    marked = client.post(
        "/api/v1/me/courses/receipt-course/read",
        json={"last_read_message_id": second["id"]},
        headers=auth_headers("reader@example.com"),
    )
    assert marked.status_code == 200, marked.text
    assert marked.json()["unread"] == 0

    refreshed = client.get(
        "/api/v1/me/courses/receipt-course/messages",
        headers=auth_headers("reader@example.com"),
    ).json()
    mine = {item["id"]: item for item in refreshed["items"]}
    assert mine[second["id"]]["read_by"] == 1      # the student read it
    assert mine[first["id"]]["read_by"] == 1

    # The read cursor never moves backwards.
    rewind = client.post(
        "/api/v1/me/courses/receipt-course/read",
        json={"last_read_message_id": first["id"]},
        headers=auth_headers("reader@example.com"),
    ).json()
    assert rewind["seen_through"] == second["id"]


def test_edit_and_soft_delete_rules(
    client, db, make_user, make_course, enroll, auth_headers
):
    author = make_user("author@example.com")
    other = make_user("other@example.com")
    course = make_course(slug="edit-chat", price="800.00", discounted_price_inr=None)
    enroll(author, course)
    enroll(other, course)

    created = _post(client, "edit-chat", auth_headers("author@example.com"), "Orignal typo")

    edited = client.patch(
        f"/api/v1/me/courses/edit-chat/messages/{created['id']}",
        json={"body": "Original text"},
        headers=auth_headers("author@example.com"),
    )
    assert edited.status_code == 200, edited.text
    assert edited.json()["body"] == "Original text"
    assert edited.json()["edited_at"] is not None

    hijack = client.patch(
        f"/api/v1/me/courses/edit-chat/messages/{created['id']}",
        json={"body": "defaced"},
        headers=auth_headers("other@example.com"),
    )
    assert hijack.status_code == 403

    removed = client.delete(
        f"/api/v1/me/courses/edit-chat/messages/{created['id']}",
        headers=auth_headers("author@example.com"),
    )
    assert removed.status_code == 200

    listing = client.get(
        "/api/v1/me/courses/edit-chat/messages",
        headers=auth_headers("other@example.com"),
    ).json()
    assert listing["items"] == []


def test_admin_clear_delete_room_and_student_cannot_pin(
    client, db, make_user, make_course, enroll, auth_headers
):
    from app.models.room import CourseMessage
    from app.services import batch_access

    admin = make_user("chat.admin@example.com", role="ADMIN")
    stu = make_user("chat.stu@example.com")
    course = make_course(slug="admin-chat-ops", price="500.00", discounted_price_inr=None)
    enroll(stu, course)
    room = batch_access.ensure_chat_room(db, course, None)
    db.commit()

    sh = auth_headers("chat.stu@example.com")
    ah = auth_headers("chat.admin@example.com")

    # Student posts a message
    m1 = client.post(f"/api/v1/chat/rooms/{room.id}/messages", headers=sh, json={"body": "Hello all"}).json()["message"]

    # Student cannot pin messages
    pin_res = client.patch(f"/api/v1/chat/messages/{m1['id']}", headers=sh, json={"is_pinned": True})
    assert pin_res.status_code == 403

    # Admin can clear all messages permanently
    m2 = client.post(f"/api/v1/chat/rooms/{room.id}/messages", headers=sh, json={"body": "Second msg"}).json()["message"]
    clr = client.delete(f"/api/v1/chat/rooms/{room.id}/messages", headers=ah)
    assert clr.status_code == 200
    assert clr.json()["deleted_count"] == 2
    assert db.query(CourseMessage).filter(CourseMessage.room_id == room.id).count() == 0

    # Admin can completely delete the chat room
    del_room = client.delete(f"/api/v1/chat/rooms/{room.id}", headers=ah)
    assert del_room.status_code == 200
    assert del_room.json()["deleted_room_id"] == room.id


def test_cross_course_chat_is_isolated(
    client, db, make_user, make_course, enroll, auth_headers
):
    student = make_user("isolated@example.com")
    course_a = make_course(slug="course-a", price="800.00", discounted_price_inr=None)
    course_b = make_course(slug="course-b", price="800.00", discounted_price_inr=None)
    enroll(student, course_a)

    allowed = client.post(
        "/api/v1/me/courses/course-a/messages",
        json={"body": "hello A"},
        headers=auth_headers("isolated@example.com"),
    )
    assert allowed.status_code == 201

    denied = client.post(
        "/api/v1/me/courses/course-b/messages",
        json={"body": "hello B"},
        headers=auth_headers("isolated@example.com"),
    )
    assert denied.status_code == 403

    leaked = client.get(
        "/api/v1/me/courses/course-b/messages",
        headers=auth_headers("isolated@example.com"),
    )
    assert leaked.status_code == 403
    assert course_a.id != course_b.id


def test_websocket_requires_enrollment(client, make_user, make_course):
    make_user("nosocket@example.com")
    make_course(slug="socket-course", price="800.00", discounted_price_inr=None)
    token = _token(client, "nosocket@example.com")

    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect(
            f"/api/v1/ws/courses/socket-course?token={token}"
        ) as socket:
            socket.receive_json()


def test_two_clients_exchange_messages_in_realtime(
    client, db, make_user, make_course, enroll
):
    instructor = make_user("live.teacher@example.com", role=ROLE_INSTRUCTOR)
    student = make_user("live.student@example.com")
    course = make_course(
        slug="live-chat", price="800.00", instructor_user_id=instructor.id
    )
    enroll(student, course)

    teacher_token = _token(client, "live.teacher@example.com")
    student_token = _token(client, "live.student@example.com")

    with client.websocket_connect(
        f"/api/v1/ws/courses/live-chat?token={teacher_token}"
    ) as teacher:
        ready_teacher = teacher.receive_json()
        assert ready_teacher["type"] == "ready"
        assert ready_teacher["role"] == "instructor"

        with client.websocket_connect(
            f"/api/v1/ws/courses/live-chat?token={student_token}"
        ) as pupil:
            ready_pupil = pupil.receive_json()
            assert ready_pupil["type"] == "ready"
            assert ready_pupil["role"] == "student"

            pupil.send_json({"type": "message", "body": "Sir, is the class recorded?"})
            delivered_to_student = pupil.receive_json()
            delivered_to_teacher = teacher.receive_json()
            assert delivered_to_student["type"] == "message"
            assert delivered_to_student["body"] == "Sir, is the class recorded?"
            assert delivered_to_teacher["id"] == delivered_to_student["id"]

            teacher.send_json({"type": "message", "body": "Yes, in Drive."})
            assert teacher.receive_json()["body"] == "Yes, in Drive."
            assert pupil.receive_json()["body"] == "Yes, in Drive."

    # Persisted, so the polling fallback sees it too.
    listing = client.get(
        "/api/v1/me/courses/live-chat/messages",
        headers={"Authorization": f"Bearer {student_token}"},
    ).json()
    bodies = [item["body"] for item in listing["items"]]
    assert "Sir, is the class recorded?" in bodies
    assert "Yes, in Drive." in bodies



def test_socket_ticket_opens_only_its_own_course(
    client, db, make_user, make_course, enroll, auth_headers
):
    student = make_user("ticket@example.com")
    first = make_course(slug="ticket-one", price="800.00", discounted_price_inr=None)
    second = make_course(slug="ticket-two", price="800.00", discounted_price_inr=None)
    enroll(student, first)
    enroll(student, second)

    response = client.post(
        "/api/v1/me/courses/ticket-one/socket-ticket",
        headers=auth_headers("ticket@example.com"),
    )
    assert response.status_code == 200, response.text
    ticket = response.json()["ticket"]

    with client.websocket_connect(
        f"/api/v1/ws/courses/ticket-one?token={ticket}"
    ) as socket:
        assert socket.receive_json()["type"] == "ready"

    # The same ticket must not open a different course's room.
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect(
            f"/api/v1/ws/courses/ticket-two?token={ticket}"
        ) as socket:
            socket.receive_json()

    # And it is not a REST credential.
    denied = client.get(
        "/api/v1/me/enrollments", headers={"Authorization": f"Bearer {ticket}"}
    )
    assert denied.status_code == 401


def test_socket_ticket_requires_a_real_enrollment(client, make_user, make_course):
    make_user("ticketless@example.com")
    make_course(slug="closed-room", price="800.00", discounted_price_inr=None)

    response = client.post(
        "/api/v1/me/courses/closed-room/socket-ticket",
        headers={"Authorization": f"Bearer {_token(client, 'ticketless@example.com')}"},
    )
    assert response.status_code == 403

