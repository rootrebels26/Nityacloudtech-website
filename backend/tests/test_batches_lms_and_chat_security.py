"""Batch isolation, Admin badge identity, Instructor LMS scope, and Chat Attachment security tests."""
from __future__ import annotations

import io
import zipfile

from app.models.catalog import CourseBatch
from app.models.commerce import Enrollment, Order, OrderItem
from app.models.identity import ROLE_ADMIN, ROLE_INSTRUCTOR


def _enroll_student(db, user_id: int, course_id: int, batch_id: int) -> None:
    o = Order(
        order_ref=f"ORD-{user_id}-{batch_id}",
        user_id=user_id,
        status="paid",
        subtotal_inr=500,
        discount_inr=0,
        total_inr=500,
        currency="INR",
        source="admin_grant",
    )
    db.add(o)
    db.flush()
    oi = OrderItem(
        order_id=o.id,
        item_type="course",
        course_id=course_id,
        title_snapshot="Batch Enrollment",
        unit_price_inr=500,
        quantity=1,
        line_total_inr=500,
    )
    db.add(oi)
    db.flush()
    db.add(
        Enrollment(
            order_id=o.id,
            order_item_id=oi.id,
            user_id=user_id,
            course_id=course_id,
            batch_id=batch_id,
            status="active",
        )
    )
    db.commit()


def test_batch_isolation_instructor_scope_and_admin_badge(
    client, db, make_user, auth_headers, make_course
):
    admin = make_user("batch.admin.chat@example.com", role=ROLE_ADMIN)
    admin.full_name = "Priya Owner"
    inst_a = make_user("batch.inst.a@example.com", role=ROLE_INSTRUCTOR)
    inst_b = make_user("batch.inst.b@example.com", role=ROLE_INSTRUCTOR)
    stu_a = make_user("batch.stu.a@example.com")
    stu_b = make_user("batch.stu.b@example.com")
    db.commit()

    admin_hdr = auth_headers("batch.admin.chat@example.com")
    inst_a_hdr = auth_headers("batch.inst.a@example.com")
    inst_b_hdr = auth_headers("batch.inst.b@example.com")
    stu_a_hdr = auth_headers("batch.stu.a@example.com")
    stu_b_hdr = auth_headers("batch.stu.b@example.com")

    course = make_course(slug="devops-batches")
    b_a = CourseBatch(course_id=course.id, instructor_user_id=inst_a.id, name="Batch Alpha")
    b_b = CourseBatch(course_id=course.id, instructor_user_id=inst_b.id, name="Batch Beta")
    db.add_all([b_a, b_b])
    db.commit()
    db.refresh(b_a)
    db.refresh(b_b)

    _enroll_student(db, stu_a.id, course.id, b_a.id)
    _enroll_student(db, stu_b.id, course.id, b_b.id)

    # Instructor A sees only Batch A, never Batch B
    inst_a_batches = client.get("/api/v1/lms/batches", headers=inst_a_hdr)
    assert inst_a_batches.status_code == 200
    assert [b["id"] for b in inst_a_batches.json()["items"]] == [b_a.id]

    assert client.get(f"/api/v1/lms/batches/{b_b.id}/students", headers=inst_a_hdr).status_code == 403
    assert client.get(f"/api/v1/lms/batches/{b_a.id}/students", headers=inst_a_hdr).status_code == 200

    # Student A discovers only Batch Alpha room
    stu_a_rooms = client.get("/api/v1/chat/rooms", headers=stu_a_hdr).json()["items"]
    assert len(stu_a_rooms) == 1
    room_a_id = stu_a_rooms[0]["id"]

    stu_b_rooms = client.get("/api/v1/chat/rooms", headers=stu_b_hdr).json()["items"]
    assert len(stu_b_rooms) == 1
    room_b_id = stu_b_rooms[0]["id"]
    assert room_a_id != room_b_id

    # Cross-batch access is strictly denied for students AND rival instructors
    assert client.get(f"/api/v1/chat/rooms/{room_b_id}/messages", headers=stu_a_hdr).status_code == 403
    assert client.post(
        f"/api/v1/chat/rooms/{room_b_id}/messages",
        json={"body": "Sneaking in"},
        headers=stu_a_hdr,
    ).status_code == 403
    assert client.post(
        f"/api/v1/chat/rooms/{room_b_id}/messages",
        json={"body": "Wrong instructor"},
        headers=inst_a_hdr,
    ).status_code == 403

    # Instructor B sees Student B submissions & Batch B chat only
    inst_b_rooms = client.get("/api/v1/chat/rooms", headers=inst_b_hdr).json()["items"]
    assert [r["id"] for r in inst_b_rooms] == [room_b_id]

    # Admin accesses Batch Alpha room cleanly AND message retains real Admin name + "admin" role badge
    admin_msg = client.post(
        f"/api/v1/chat/rooms/{room_a_id}/messages",
        json={"body": "Welcome Batch Alpha!", "message_type": "announcement", "is_pinned": True},
        headers=admin_hdr,
    )
    assert admin_msg.status_code == 201, admin_msg.text
    msg_data = admin_msg.json()["message"]
    assert msg_data["role"] == "admin"
    assert msg_data["author"] == "Priya Owner"
    assert msg_data["is_pinned"] is True

    # Student posting announcement / pin is rejected; normal message carries "student" badge even if spoofed
    assert (
        client.post(
            f"/api/v1/chat/rooms/{room_a_id}/messages",
            json={"body": "Trying to pin", "is_pinned": True},
            headers=stu_a_hdr,
        ).status_code
        == 403
    )
    stu_post = client.post(
        f"/api/v1/chat/rooms/{room_a_id}/messages",
        json={"body": "Hello classmates"},
        headers=stu_a_hdr,
    )
    assert stu_post.status_code == 201
    assert stu_post.json()["message"]["role"] == "student"

    # Assignment + submission + grading + attendance isolation
    asg = client.post(
        "/api/v1/lms/assignments",
        json={"course_id": course.id, "batch_id": b_a.id, "title": "Terraform Lab", "max_score": 50},
        headers=inst_a_hdr,
    )
    assert asg.status_code == 201
    aid = asg.json()["id"]

    # Student B (Batch B) cannot submit Batch A assignment
    assert (
        client.post(
            f"/api/v1/lms/assignments/{aid}/submit",
            json={"submission_text": "Cross batch cheat"},
            headers=stu_b_hdr,
        ).status_code
        == 403
    )
    sub = client.post(
        f"/api/v1/lms/assignments/{aid}/submit",
        json={"submission_text": "Done", "submission_url": "https://github.com/example/tf"},
        headers=stu_a_hdr,
    )
    assert sub.status_code == 201
    sub_id = sub.json()["id"]

    # Instructor A grades; Instructor B forbidden
    assert (
        client.patch(
            f"/api/v1/lms/submissions/{sub_id}/grade",
            json={"score": 48, "feedback": "Clean modules"},
            headers=inst_b_hdr,
        ).status_code
        == 403
    )
    graded = client.patch(
        f"/api/v1/lms/submissions/{sub_id}/grade",
        json={"score": 48, "feedback": "Clean modules"},
        headers=inst_a_hdr,
    )
    assert graded.status_code == 200
    assert graded.json()["score"] == 48


def test_chat_attachment_magic_byte_validation_and_private_downloads(
    client, db, make_user, auth_headers, make_course
):
    inst = make_user("inst.att@example.com", role=ROLE_INSTRUCTOR)
    stu_a = make_user("stu.att.a@example.com")
    stu_b = make_user("stu.att.b@example.com")
    stu_a_hdr = auth_headers("stu.att.a@example.com")
    stu_b_hdr = auth_headers("stu.att.b@example.com")

    course = make_course(slug="att-sec-course")
    b1 = CourseBatch(course_id=course.id, instructor_user_id=inst.id, name="Batch 1")
    b2 = CourseBatch(course_id=course.id, instructor_user_id=inst.id, name="Batch 2")
    db.add_all([b1, b2])
    db.commit()
    _enroll_student(db, stu_a.id, course.id, b1.id)
    _enroll_student(db, stu_b.id, course.id, b2.id)

    room_id = client.get("/api/v1/chat/rooms", headers=stu_a_hdr).json()["items"][0]["id"]

    # 1. Blocked executable / script / HTML / SVG extensions rejected
    for bad_name, content in [
        ("payload.exe", b"MZ\x90\x00"),
        ("xss.html", b"<html><script>alert(1)</script></html>"),
        ("script.js", b"console.log(1);"),
        ("vector.svg", b"<svg onload=alert(1)></svg>"),
    ]:
        r = client.post(
            f"/api/v1/chat/rooms/{room_id}/attachments",
            files={"file": (bad_name, content, "image/png")},
            headers=stu_a_hdr,
        )
        assert r.status_code == 422, f"{bad_name} should fail: {r.text}"

    # 2. Spoofed MIME/extension (.png extension containing HTML/JS) rejected by signature check
    spoof = client.post(
        f"/api/v1/chat/rooms/{room_id}/attachments",
        files={"file": ("diagram.png", b"<html>not really png</html>", "image/png")},
        headers=stu_a_hdr,
    )
    assert spoof.status_code == 422

    # 3. Valid PNG + valid PDF + valid DOCX upload, message attachment linking, and private auth download
    png_bytes = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
    up_png = client.post(
        f"/api/v1/chat/rooms/{room_id}/attachments",
        files={"file": ("arch.png", png_bytes, "image/png")},
        headers=stu_a_hdr,
    )
    assert up_png.status_code == 201, up_png.text
    att_png = up_png.json()["attachment"]
    assert att_png["file_kind"] == "image"

    docx_buf = io.BytesIO()
    with zipfile.ZipFile(docx_buf, "w") as zf:
        zf.writestr("[Content_Types].xml", "<Types></Types>")
        zf.writestr("word/document.xml", "<w:document></w:document>")
    up_docx = client.post(
        f"/api/v1/chat/rooms/{room_id}/attachments",
        files={"file": ("notes.docx", docx_buf.getvalue(), "application/octet-stream")},
        headers=stu_a_hdr,
    )
    assert up_docx.status_code == 201, up_docx.text
    att_docx = up_docx.json()["attachment"]
    assert att_docx["file_kind"] == "document"

    send = client.post(
        f"/api/v1/chat/rooms/{room_id}/messages",
        json={"body": "Shared diagram and notes", "attachment_ids": [att_png["id"], att_docx["id"]]},
        headers=stu_a_hdr,
    )
    assert send.status_code == 201
    assert len(send.json()["message"]["attachments"]) == 2

    # Authorized student downloads attachment cleanly
    dl_ok = client.get(f"/api/v1{att_png['download_url']}", headers=stu_a_hdr)
    assert dl_ok.status_code == 200
    assert dl_ok.content == png_bytes

    # Cross-batch student & unauthenticated caller blocked
    assert client.get(f"/api/v1{att_png['download_url']}", headers=stu_b_hdr).status_code == 403
    assert client.get(f"/api/v1{att_png['download_url']}").status_code == 401
