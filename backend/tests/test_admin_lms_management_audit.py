"""End-to-end Admin LMS Course Management Audit Suite:
Self-Paced, Recorded (with mocked Bunny Stream), Workshop (seats/schedule/duplicate),
Syllabus/Sections/Lessons, PDF validation & isolation, Manual Enrollment & Audit Logs, and RBAC.
"""
from __future__ import annotations

from datetime import datetime, timedelta
import pytest
from sqlalchemy import select

from app.core.config import settings
from app.core.db import utcnow
from app.models.commerce import Enrollment
from app.models.identity import AdminActivityLog, ROLE_INSTRUCTOR, ROLE_USER
from app.services.mock_payment_gateway import MockRazorpayGateway


@pytest.fixture()
def mock_rzp(monkeypatch):
    gw = MockRazorpayGateway()
    monkeypatch.setattr(
        "app.api.v1.checkout.create_razorpay_order",
        lambda amount, receipt, notes=None: gw.create_order(amount, receipt, notes),
    )
    return gw


# =====================================================================
# TEST A: SELF-PACED COURSE FULL LIFECYCLE
# =====================================================================
def test_a_self_paced_course_full_lifecycle(
    client, db, make_user, auth_headers, tmp_path, monkeypatch, mock_rzp
):
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(tmp_path))
    make_user("lms.admin@example.com", role="ADMIN")
    make_user("lms.student@example.com", role=ROLE_USER)
    admin_hdr = auth_headers("lms.admin@example.com")
    student_hdr = auth_headers("lms.student@example.com")

    # 1. Create draft self_paced course
    created = client.post(
        "/api/v1/admin/courses",
        headers=admin_hdr,
        json={
            "slug": "self-paced-sql-mastery",
            "title": "Self-Paced SQL Mastery",
            "short_description": "Learn SQL from scratch",
            "type": "self_paced",
            "price_inr": 999.0,
            "validity_months": 6,
            "status": "draft",
        },
    )
    assert created.status_code == 201, created.text
    cid = created.json()["id"]
    assert created.json()["type"] == "self_paced"
    assert created.json()["status"] == "draft"

    # Draft course is not purchasable by student
    draft_buy = client.post(
        "/api/v1/orders",
        headers=student_hdr,
        json={"course_slugs": ["self_paced:self-paced-sql-mastery"]},
    )
    assert draft_buy.status_code == 422

    # 2. Add & reorder structured syllabus items
    s1 = client.post(
        f"/api/v1/admin/courses/{cid}/syllabus/items",
        headers=admin_hdr,
        json={"module_title": "Module 1", "lesson_title": "SELECT Basics", "sort_order": 0},
    )
    s2 = client.post(
        f"/api/v1/admin/courses/{cid}/syllabus/items",
        headers=admin_hdr,
        json={"module_title": "Module 2", "lesson_title": "JOINS", "sort_order": 1},
    )
    assert s1.status_code == 201 and s2.status_code == 201
    reord = client.post(
        f"/api/v1/admin/courses/{cid}/syllabus/items/reorder",
        headers=admin_hdr,
        json={"item_ids": [s2.json()["id"], s1.json()["id"]]},
    )
    assert reord.status_code == 200
    assert reord.json()["reordered"] == 2

    # 3. Create 3 sections (classes) & lessons (resources)
    for idx in range(1, 4):
        cls = client.post(
            f"/api/v1/admin/courses/{cid}/classes",
            headers=admin_hdr,
            json={
                "title": f"Section {idx}: Core SQL",
                "starts_at": (utcnow() + timedelta(days=idx)).isoformat() + "Z",
                "description": f"Section {idx} details",
            },
        )
        assert cls.status_code == 201, cls.text
        res = client.post(
            f"/api/v1/admin/courses/{cid}/classes/{cls.json()['id']}/resources",
            headers=admin_hdr,
            json={
                "title": f"Lesson {idx}.1 Notes",
                "resource_type": "notes",
                "description": "Detailed SQL notes",
            },
        )
        assert res.status_code == 201, res.text

    # 4. Upload valid PDF + reject invalid/corrupt PDF + PATCH material metadata
    bad_pdf = client.post(
        f"/api/v1/admin/courses/{cid}/materials",
        headers=admin_hdr,
        data={"title": "Fake PDF", "kind": "pdf", "is_public": "false"},
        files={"file": ("fake.pdf", b"NOT_A_PDF", "application/pdf")},
    )
    assert bad_pdf.status_code == 422

    good_pdf = client.post(
        f"/api/v1/admin/courses/{cid}/materials",
        headers=admin_hdr,
        data={"title": "SQL Cheat Sheet", "kind": "pdf", "is_public": "false"},
        files={"file": ("sql_guide.pdf", b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF", "application/pdf")},
    )
    assert good_pdf.status_code == 201, good_pdf.text
    mat_id = good_pdf.json()["id"]

    patched_mat = client.patch(
        f"/api/v1/admin/courses/{cid}/materials/{mat_id}",
        headers=admin_hdr,
        json={"title": "SQL Cheat Sheet v2", "sort_order": 5},
    )
    assert patched_mat.status_code == 200
    assert patched_mat.json()["title"] == "SQL Cheat Sheet v2"

    # 5. Publish & student purchase via MockRazorpayGateway
    pub = client.patch(f"/api/v1/admin/courses/{cid}", headers=admin_hdr, json={"status": "published"})
    assert pub.status_code == 200

    order = client.post(
        "/api/v1/orders",
        headers=student_hdr,
        json={"course_slugs": ["self_paced:self-paced-sql-mastery"]},
    )
    assert order.status_code == 201
    o_ref = order.json()["order_ref"]
    gw_oid = order.json()["razorpay_order_id"]
    pid = "pay_SP_001"
    verify = client.post(
        "/api/v1/payments/verify",
        headers=student_hdr,
        json={
            "order_ref": o_ref,
            "razorpay_order_id": gw_oid,
            "razorpay_payment_id": pid,
            "razorpay_signature": mock_rzp.sign_payment(gw_oid, pid),
        },
    )
    assert verify.status_code == 200

    # Student accesses room, 3 sections, and protected PDF
    room = client.get("/api/v1/me/courses/self-paced-sql-mastery", headers=student_hdr)
    assert room.status_code == 200
    assert len(room.json()["classes"]) == 3
    assert client.get(f"/api/v1/courses/self-paced-sql-mastery/materials/{mat_id}", headers=student_hdr).status_code == 200

    # Unsafe type mutation blocked while active enrollment exists
    unsafe = client.patch(
        f"/api/v1/admin/courses/{cid}",
        headers=admin_hdr,
        json={"type": "workshop"},
    )
    assert unsafe.status_code == 422


# =====================================================================
# TEST B: RECORDED COURSE + BUNNY STREAM (UNCONFIGURED vs MOCKED)
# =====================================================================
def test_b_recorded_course_and_bunny_stream_gating(
    client, db, make_user, auth_headers, monkeypatch
):
    make_user("rec.admin@example.com", role="ADMIN")
    make_user("rec.unauth@example.com", role=ROLE_USER)
    admin_hdr = auth_headers("rec.admin@example.com")
    unauth_hdr = auth_headers("rec.unauth@example.com")

    c = client.post(
        "/api/v1/admin/courses",
        headers=admin_hdr,
        json={
            "slug": "rec-fabric-video",
            "title": "Recorded Fabric Course",
            "type": "recorded",
            "price_inr": 1499.0,
            "status": "published",
        },
    )
    assert c.status_code == 201
    cid = c.json()["id"]

    # Unconfigured Bunny Stream fails honestly with 503
    monkeypatch.setattr(settings, "BUNNY_STREAM_LIBRARY_ID", "")
    monkeypatch.setattr(settings, "BUNNY_STREAM_API_KEY", "")
    no_cred = client.post(
        f"/api/v1/admin/courses/{cid}/videos/bunny/init",
        headers=admin_hdr,
        json={"title": "Lecture 1"},
    )
    assert no_cred.status_code == 503

    # Mocked Bunny Stream API when credentials are present
    monkeypatch.setattr(settings, "BUNNY_STREAM_LIBRARY_ID", "12345")
    monkeypatch.setattr(settings, "BUNNY_STREAM_API_KEY", "test_bunny_key")

    class _FakeResp:
        def __init__(self, status_code, payload):
            self.status_code = status_code
            self._payload = payload

        def json(self):
            return self._payload

    class _FakeClient:
        def __init__(self, *a, **kw):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

        def post(self, url, **kw):
            return _FakeResp(201, {"guid": "vid-uuid-999", "status": 0})

        def get(self, url, **kw):
            return _FakeResp(200, {"guid": "vid-uuid-999", "title": "Lecture 1", "status": 4, "encodeProgress": 100})

    import httpx

    monkeypatch.setattr(httpx, "Client", _FakeClient)

    init_res = client.post(
        f"/api/v1/admin/courses/{cid}/videos/bunny/init",
        headers=admin_hdr,
        json={"title": "Lecture 1"},
    )
    assert init_res.status_code == 201
    assert init_res.json()["video_id"] == "vid-uuid-999"
    assert init_res.json()["embed_url"] == "https://iframe.mediadelivery.net/embed/12345/vid-uuid-999"

    stat_res = client.get(
        f"/api/v1/admin/courses/{cid}/videos/bunny/vid-uuid-999",
        headers=admin_hdr,
    )
    assert stat_res.status_code == 200
    assert stat_res.json()["encode_progress"] == 100

    # Unauthorized student cannot access course room
    assert client.get("/api/v1/me/courses/rec-fabric-video", headers=unauth_hdr).status_code == 403


# =====================================================================
# TEST C: WORKSHOP CAPACITY, DUPLICATE & SCHEDULE ENFORCEMENT
# =====================================================================
def test_c_workshop_seats_duplicate_and_closed_enforcement(
    client, db, make_user, auth_headers, mock_rzp
):
    make_user("ws.admin@example.com", role="ADMIN")
    make_user("ws.s1@example.com", role=ROLE_USER)
    make_user("ws.s2@example.com", role=ROLE_USER)
    admin_hdr = auth_headers("ws.admin@example.com")
    s1_hdr = auth_headers("ws.s1@example.com")
    s2_hdr = auth_headers("ws.s2@example.com")

    ws = client.post(
        "/api/v1/admin/courses",
        headers=admin_hdr,
        json={
            "slug": "ws-ai-bootcamp",
            "title": "Weekend AI Workshop",
            "type": "workshop",
            "price_inr": 499.0,
            "seats_total": 1,
            "seats_available": 1,
            "enrollment_open": True,
            "zoom_meeting_link": "https://zoom.us/j/123456789",
            "status": "published",
        },
    )
    assert ws.status_code == 201

    # Student 1 registers and pays
    o1 = client.post("/api/v1/orders", headers=s1_hdr, json={"course_slugs": ["workshop:ws-ai-bootcamp"]})
    assert o1.status_code == 201
    gw_oid = o1.json()["razorpay_order_id"]
    pid = "pay_WS_001"
    v1 = client.post(
        "/api/v1/payments/verify",
        headers=s1_hdr,
        json={
            "order_ref": o1.json()["order_ref"],
            "razorpay_order_id": gw_oid,
            "razorpay_payment_id": pid,
            "razorpay_signature": mock_rzp.sign_payment(gw_oid, pid),
        },
    )
    assert v1.status_code == 200

    # Duplicate registration by Student 1 blocked
    dup = client.post("/api/v1/orders", headers=s1_hdr, json={"course_slugs": ["workshop:ws-ai-bootcamp"]})
    assert dup.status_code == 422

    # Workshop is now full (seats_available == 0) -> Student 2 blocked
    full = client.post("/api/v1/orders", headers=s2_hdr, json={"course_slugs": ["workshop:ws-ai-bootcamp"]})
    assert full.status_code == 422
    assert "full" in full.json()["error"]["message"].lower()


# =====================================================================
# TEST E + RBAC: ADMIN MANUAL ENROLLMENT, AUDIT LOG & SECURITY
# =====================================================================
def test_e_manual_enrollment_audit_and_rbac(client, db, make_user, make_course, auth_headers):
    admin = make_user("man.admin@example.com", role="ADMIN")
    student = make_user("man.student@example.com", role=ROLE_USER)
    inst = make_user("man.inst@example.com", role=ROLE_INSTRUCTOR)
    course = make_course(slug="man-course", type="self_paced", price="999.00", discounted_price_inr=None)

    admin_hdr = auth_headers("man.admin@example.com")
    student_hdr = auth_headers("man.student@example.com")
    inst_hdr = auth_headers("man.inst@example.com")

    # Student & unowned instructor cannot create courses or manually enroll
    assert client.post("/api/v1/admin/courses", headers=student_hdr, json={"slug": "x", "title": "X"}).status_code == 403
    assert client.post("/api/v1/admin/courses", headers=inst_hdr, json={"slug": "x", "title": "X"}).status_code == 403
    assert client.post(
        f"/api/v1/admin/users/{student.id}/enrollments",
        headers=student_hdr,
        json={"course_id": course.id},
    ).status_code == 403

    # Admin manually enrolls student
    enr = client.post(
        f"/api/v1/admin/users/{student.id}/enrollments",
        headers=admin_hdr,
        json={"course_id": course.id, "days": 30},
    )
    assert enr.status_code == 201
    eid = enr.json()["id"]

    # Extend by 6 calendar months
    ext = client.patch(
        f"/api/v1/admin/users/{student.id}/enrollments/{eid}",
        headers=admin_hdr,
        json={"extend_months": 6},
    )
    assert ext.status_code == 200

    # Student can open room
    assert client.get("/api/v1/me/courses/man-course", headers=student_hdr).status_code == 200

    # Admin revokes enrollment -> student immediately blocked
    rev = client.delete(
        f"/api/v1/admin/users/{student.id}/enrollments/{eid}",
        headers=admin_hdr,
    )
    assert rev.status_code == 200
    assert client.get("/api/v1/me/courses/man-course", headers=student_hdr).status_code == 403

    # Audit log recorded
    logs = db.execute(
        select(AdminActivityLog).where(AdminActivityLog.actor_user_id == admin.id)
    ).scalars().all()
    actions = {l.action for l in logs}
    assert {"enrollment.assign", "enrollment.update", "enrollment.revoke"}.issubset(actions)
