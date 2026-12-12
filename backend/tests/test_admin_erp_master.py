"""Verification suite for Admin ERP control center master features."""
from __future__ import annotations

from datetime import datetime, timedelta
from decimal import Decimal

from app.core.db import utcnow
from app.models.catalog import CourseBatch
from app.models.commerce import (
    ORDER_FAILED,
    ORDER_PAID,
    ORDER_PENDING,
    ORDER_REFUNDED,
    GuestCustomer,
    Order,
    OrderItem,
    Payment,
    Refund,
)
from app.models.identity import ROLE_ADMIN, ROLE_INSTRUCTOR, ROLE_USER
from app.models.room import ChatRoom


def test_course_make_free_checkout_and_restore_price(client, db, make_user, auth_headers, make_course):
    admin = make_user("erp_admin1@example.com", role=ROLE_ADMIN)
    student = make_user("erp_student1@example.com", role=ROLE_USER)
    a_headers = auth_headers(admin.email)
    s_headers = auth_headers(student.email)

    course = make_course(
        slug="fabric-mastery",
        title="Microsoft Fabric Mastery",
        price="1999.00",
        discounted_price_inr=Decimal("1499.00"),
    )

    res_free = client.post(f"/api/v1/admin/courses/{course.id}/make-free", headers=a_headers)
    assert res_free.status_code == 200, res_free.text
    data = res_free.json()
    assert data["is_free_override"] is True
    assert data["charge_price"] == 0.0
    assert data["price_inr"] == 1999.0
    assert data["discounted_price_inr"] == 1499.0

    # Student checkout requires no Razorpay payment when course is free
    chk = client.post(
        "/api/v1/orders",
        headers=s_headers,
        json={"course_slugs": [course.slug]},
    )
    assert chk.status_code == 201, chk.text
    chk_data = chk.json()
    assert chk_data["free_checkout"] is True
    assert chk_data["amount"] == 0
    assert chk_data["razorpay_order_id"] is None

    # Restoring paid pricing returns exact original discounted/standard price
    res_restore = client.post(
        f"/api/v1/admin/courses/{course.id}/restore-price", headers=a_headers
    )
    assert res_restore.status_code == 200, res_restore.text
    restored = res_restore.json()
    assert restored["is_free_override"] is False
    assert restored["charge_price"] == 1499.0
    assert restored["price_inr"] == 1999.0


def test_syllabus_item_patch_reorder_and_rbac(client, make_user, auth_headers, make_course):
    admin = make_user("erp_admin2@example.com", role=ROLE_ADMIN)
    other_inst = make_user("erp_inst_other@example.com", role=ROLE_INSTRUCTOR)
    a_headers = auth_headers(admin.email)
    i_headers = auth_headers(other_inst.email)

    course = make_course(slug="databricks-erp", title="Databricks Pro")

    r1 = client.post(
        f"/api/v1/admin/courses/{course.id}/syllabus/items",
        headers=a_headers,
        json={"module_title": "Module 1", "lesson_title": "Delta Lake", "sort_order": 0},
    )
    r2 = client.post(
        f"/api/v1/admin/courses/{course.id}/syllabus/items",
        headers=a_headers,
        json={"module_title": "Module 2", "lesson_title": "Unity Catalog", "sort_order": 1},
    )
    assert r1.status_code == 201 and r2.status_code == 201
    id1, id2 = r1.json()["id"], r2.json()["id"]

    # Patch first item
    patched = client.patch(
        f"/api/v1/admin/courses/{course.id}/syllabus/items/{id1}",
        headers=a_headers,
        json={"lesson_title": "Delta Lake Deep Dive", "is_visible": False},
    )
    assert patched.status_code == 200, patched.text
    assert patched.json()["lesson_title"] == "Delta Lake Deep Dive"
    assert patched.json()["is_visible"] is False

    # Unassigned instructor is blocked from editing or reordering
    forb = client.patch(
        f"/api/v1/admin/courses/{course.id}/syllabus/items/{id1}",
        headers=i_headers,
        json={"lesson_title": "Hacked"},
    )
    assert forb.status_code == 403

    # Reorder [id2, id1]
    reordered = client.post(
        f"/api/v1/admin/courses/{course.id}/syllabus/items/reorder",
        headers=a_headers,
        json={"item_ids": [id2, id1]},
    )
    assert reordered.status_code == 200, reordered.text

    items = client.get(
        f"/api/v1/admin/courses/{course.id}/syllabus/items", headers=a_headers
    ).json()["items"]
    assert [it["id"] for it in items] == [id2, id1]


def test_revenue_analytics_excludes_failed_deducts_refunds_and_exports_csv(
    client, db, make_user, auth_headers, make_course
):
    admin = make_user("erp_admin3@example.com", role=ROLE_ADMIN)
    student = make_user("erp_buyer3@example.com", role=ROLE_USER)
    a_headers = auth_headers(admin.email)
    s_headers = auth_headers(student.email)

    course = make_course(slug="analytics-course", title="Analytics Course", price="2000.00")
    now = utcnow()
    guest = GuestCustomer(
        email="buyer3@example.com", full_name="Buyer Three", phone="9999999999"
    )
    db.add(guest)
    db.flush()

    def _add_order(ref: str, status: str, sub: str, disc: str, tot: str, ts: datetime):
        o = Order(
            order_ref=ref,
            user_id=student.id,
            guest_customer_id=guest.id,
            status=status,
            subtotal_inr=Decimal(sub),
            discount_inr=Decimal(disc),
            total_inr=Decimal(tot),
            created_at=ts,
            paid_at=ts if status in (ORDER_PAID, ORDER_REFUNDED) else None,
        )
        db.add(o)
        db.flush()
        db.add(
            OrderItem(
                order_id=o.id,
                item_type="course",
                course_id=course.id,
                title_snapshot=course.title,
                unit_price_inr=Decimal(sub),
                quantity=1,
                line_total_inr=Decimal(tot),
            )
        )
        p = Payment(
            order_id=o.id,
            razorpay_order_id=f"rzp_{ref}",
            razorpay_payment_id=f"pay_{ref}" if status != ORDER_PENDING else None,
            amount_inr=Decimal(tot),
            status="captured" if status in (ORDER_PAID, ORDER_REFUNDED) else status,
        )
        db.add(p)
        db.flush()
        return o, p

    _add_order("ORD-PAID-01", ORDER_PAID, "2000.00", "200.00", "1800.00", now)
    _add_order("ORD-PEND-01", ORDER_PENDING, "500.00", "0.00", "500.00", now)
    _add_order("ORD-FAIL-01", ORDER_FAILED, "700.00", "0.00", "700.00", now)
    _, p_ref = _add_order("ORD-REF-01", ORDER_REFUNDED, "1000.00", "0.00", "1000.00", now)
    db.add(
        Refund(
            payment_id=p_ref.id,
            amount_inr=Decimal("1000.00"),
            reason="Student requested refund",
            status="processed",
            created_by=admin.id,
        )
    )
    db.commit()

    # Student blocked from ERP analytics
    assert client.get("/api/v1/admin/erp/revenue-analytics", headers=s_headers).status_code == 403

    dash = client.get("/api/v1/admin/erp/dashboard", headers=a_headers)
    assert dash.status_code == 200, dash.text
    m = dash.json()["metrics"]
    assert m["net_revenue"] >= 1800.0
    assert "previous_month_revenue" in m and "ytd_revenue" in m
    assert m["failed_payments"] >= 1
    assert m["pending_payments"] >= 1

    # Granular monthly & yearly analytics filtered cleanly to this course
    monthly = client.get(
        f"/api/v1/admin/erp/revenue-analytics?granularity=monthly&course_id={course.id}",
        headers=a_headers,
    )
    assert monthly.status_code == 200, monthly.text
    msum = monthly.json()["summary"]
    assert msum["net_revenue"] == 1800.0
    assert msum["discounts_total"] == 200.0
    assert msum["refunds_amount"] == 1000.0
    assert msum["paid_orders"] == 1
    assert msum["pending_orders"] == 1
    assert msum["failed_orders"] == 1
    assert len(monthly.json()["yearly_comparison"]) >= 1

    # CSV export returns attachment with order refs
    csv_res = client.get(
        f"/api/v1/admin/erp/transactions?course_id={course.id}&export=csv",
        headers=a_headers,
    )
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers.get("content-type", "")
    assert "ORD-PAID-01" in csv_res.text
    assert student.email in csv_res.text


def test_student_directory_10_tab_profile_notes_grants_and_batch_transfer(
    client, db, make_user, auth_headers, make_course
):
    admin = make_user("erp_admin4@example.com", role=ROLE_ADMIN)
    student = make_user("erp_student4@example.com", role=ROLE_USER)
    a_headers = auth_headers(admin.email)

    course = make_course(slug="batch-transfer-course", title="Cloud Data Architect")
    b1 = CourseBatch(course_id=course.id, name="Morning Batch", status="open")
    b2 = CourseBatch(course_id=course.id, name="Weekend Batch", status="open")
    db.add_all([b1, b2])
    db.flush()
    room = ChatRoom(
        course_id=course.id,
        batch_id=b2.id,
        slug=f"room-{course.id}-weekend",
        title="Weekend Batch Chat",
        room_type="batch",
    )
    db.add(room)
    db.commit()

    # Enroll into Batch 1
    enr = client.post(
        f"/api/v1/admin/users/{student.id}/enrollments",
        headers=a_headers,
        json={"course_id": course.id, "batch_id": b1.id, "days": 30},
    )
    assert enr.status_code == 201, enr.text
    eid = enr.json()["id"]

    # Transfer to Batch 2 & extend 15 days
    patch_enr = client.patch(
        f"/api/v1/admin/users/{student.id}/enrollments/{eid}",
        headers=a_headers,
        json={"batch_id": b2.id, "extend_days": 15, "status": "active"},
    )
    assert patch_enr.status_code == 200, patch_enr.text
    assert patch_enr.json()["batch_id"] == b2.id

    # Save admin notes on student
    note_res = client.patch(
        f"/api/v1/admin/users/{student.id}",
        headers=a_headers,
        json={"admin_notes": "VIP corporate learner — fast track batch"},
    )
    assert note_res.status_code == 200
    assert note_res.json()["admin_notes"] == "VIP corporate learner — fast track batch"

    # Grant +30 Interview Coach minutes
    grant = client.post(
        "/api/v1/admin/ai-products/grants",
        headers=a_headers,
        json={
            "user_id": student.id,
            "product_code": "INTERVIEW_COACH",
            "metric": "interview_minute",
            "quantity": 30,
            "grant_type": "admin_grant",
            "reason": "Mock test minute grant",
        },
    )
    assert grant.status_code == 201, grant.text

    # Filtered directory search locates student cleanly with summary metrics
    dir_res = client.get(
        f"/api/v1/admin/users?q={student.email}&course_id={course.id}",
        headers=a_headers,
    )
    assert dir_res.status_code == 200, dir_res.text
    found = dir_res.json()["items"]
    assert len(found) == 1
    assert found[0]["enrolled_courses_count"] == 1
    assert found[0]["interview_minutes_remaining"] >= 30

    # 10-tab student detail payload contains all ERP sections
    detail = client.get(f"/api/v1/admin/users/{student.id}", headers=a_headers)
    assert detail.status_code == 200, detail.text
    d = detail.json()
    assert d["user"]["admin_notes"] == "VIP corporate learner — fast track batch"
    assert d["enrollments"][0]["batch_id"] == b2.id
    assert len(d["entitlement_grants"]) >= 1
    assert len(d["chat_memberships"]) >= 1
    for key in ("payments", "coupons", "trials", "usage_ledger", "activity_history", "usage"):
        assert key in d


def test_admin_controls_homepage_top_banner(client, make_user, auth_headers):
    admin = make_user("banner_admin@example.com", role=ROLE_ADMIN)
    student = make_user("banner_student@example.com", role=ROLE_USER)
    a_headers = auth_headers(admin.email)
    s_headers = auth_headers(student.email)

    # Default banner is enabled and served publicly
    pub_default = client.get("/api/v1/public/homepage-banner")
    assert pub_default.status_code == 200
    assert pub_default.json()["enabled"] is True
    assert "Enrolment open" in pub_default.json()["badge_text"]

    # Student cannot edit homepage banner
    forb = client.put(
        "/api/v1/admin/homepage-banner",
        headers=s_headers,
        json={"enabled": False, "badge_text": "HACK", "message": "Unauthorized"},
    )
    assert forb.status_code == 403

    # Unsafe CTA scheme is rejected
    bad_url = client.put(
        "/api/v1/admin/homepage-banner",
        headers=a_headers,
        json={
            "enabled": True,
            "badge_text": "SALE",
            "message": "Flash sale live now",
            "primary_cta_text": "Go",
            "primary_cta_url": "javascript:alert(1)",
        },
    )
    assert bad_url.status_code == 422

    # Admin updates banner copy & CTAs
    upd = client.put(
        "/api/v1/admin/homepage-banner",
        headers=a_headers,
        json={
            "enabled": True,
            "badge_text": "NEW COHORT",
            "message": "Fabric & Databricks May Batch starting soon!",
            "secondary_cta_text": "View Syllabus",
            "secondary_cta_url": "/programs",
            "primary_cta_text": "Enroll Now →",
            "primary_cta_url": "/courses",
        },
    )
    assert upd.status_code == 200, upd.text
    assert upd.json()["badge_text"] == "NEW COHORT"

    # Public config + dedicated banner endpoint reflect change immediately
    pub = client.get("/api/v1/public/homepage-banner")
    assert pub.status_code == 200
    assert pub.json()["message"] == "Fabric & Databricks May Batch starting soon!"
    assert pub.json()["primary_cta_url"] == "/courses"

    cfg = client.get("/api/v1/public/config")
    assert cfg.status_code == 200
    assert cfg.json()["homepage_banner"]["badge_text"] == "NEW COHORT"

