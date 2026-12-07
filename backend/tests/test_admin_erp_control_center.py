"""End-to-end backend tests for Admin ERP Business Control Center workflows."""
from __future__ import annotations

from datetime import timedelta
from decimal import Decimal
import hashlib
import hmac
import secrets

import pytest
from sqlalchemy import select

from app.core.config import settings
from app.core.db import utcnow
from app.models.ai import InterviewQuestionBank
from app.models.billing import (
    METRIC_MINUTE,
    PRODUCT_INTERVIEW,
    PRODUCT_RESUME,
    Product,
)
from app.models.catalog import CourseBatch
from app.models.commerce import Enrollment, Order, Payment, Refund
from app.models.identity import ROLE_ADMIN, ROLE_INSTRUCTOR, ROLE_USER, AdminActivityLog


def _ensure_products(db):
    for code, name in (
        (PRODUCT_RESUME, "AI Resume Builder"),
        (PRODUCT_INTERVIEW, "AI Interview Coach"),
    ):
        if db.execute(select(Product).where(Product.code == code)).scalar_one_or_none() is None:
            db.add(Product(code=code, name=name, is_enabled=True))
    if db.execute(select(InterviewQuestionBank).limit(1)).scalar_one_or_none() is None:
        db.add(
            InterviewQuestionBank(
                role_slug="cloud-engineer",
                role_title="Cloud Engineer",
                difficulty="medium",
                category="technical",
                focus="Kubernetes",
                question="Explain how Kubernetes Readiness and Liveness probes differ.",
                summary="Readiness controls service endpoints; Liveness restarts hung containers.",
                source_url="https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/",
                source_confidence=0.95,
            )
        )
    db.commit()


def _minimal_pdf_bytes(text: str = "Module 1: Cloud Foundations") -> bytes:
    try:
        import fitz  # PyMuPDF

        doc = fitz.open()
        page = doc.new_page()
        page.insert_text((72, 72), f"{text}\nLesson 1: IAM Basics\nTopic 1: Roles & Policies")
        return doc.tobytes()
    except Exception:
        return b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"


def test_erp_dashboard_and_analytics_are_db_driven(client, db, make_user, auth_headers, make_course):
    _ensure_products(db)
    admin = make_user(f"erp.admin.{secrets.token_hex(4)}@test.example.com", role=ROLE_ADMIN)
    stu = make_user(f"erp.stu.{secrets.token_hex(4)}@test.example.com", role=ROLE_USER)
    ah = auth_headers(admin.email)

    # Non-admin users are denied access to /admin/erp/dashboard
    sh = auth_headers(stu.email)
    assert client.get("/api/v1/admin/erp/dashboard", headers=sh).status_code == 403

    r = client.get("/api/v1/admin/erp/dashboard", headers=ah)
    assert r.status_code == 200, r.text
    body = r.json()
    assert "metrics" in body and "charts" in body and "recent_activity" in body
    assert body["metrics"]["total_students"] >= 1
    assert isinstance(body["charts"]["revenue_over_time"], list)
    assert isinstance(body["charts"]["enrollment_trends"], list)
    assert isinstance(body["charts"]["product_usage_trends"], list)
    assert isinstance(body["charts"]["course_wise_revenue"], list)
    assert "trial_conversion" in body["charts"]


def test_categories_courses_and_private_syllabus_flow(
    client, db, make_user, auth_headers, make_course
):
    admin = make_user(f"erp.catadmin.{secrets.token_hex(4)}@test.example.com", role=ROLE_ADMIN)
    enrolled_stu = make_user(f"erp.enrstu.{secrets.token_hex(4)}@test.example.com", role=ROLE_USER)
    outsider = make_user(f"erp.out.{secrets.token_hex(4)}@test.example.com", role=ROLE_USER)
    ah = auth_headers(admin.email)
    eh = auth_headers(enrolled_stu.email)
    oh = auth_headers(outsider.email)

    slug = f"cloud-arch-{secrets.token_hex(3)}"
    cat = client.post(
        "/api/v1/admin/courses/categories",
        headers=ah,
        json={"slug": slug, "name": "Cloud Architecture", "sort_order": 1},
    )
    assert cat.status_code == 201, cat.text
    cat_id = cat.json()["id"]

    cat_list = client.get("/api/v1/admin/courses/categories", headers=ah)
    assert cat_list.status_code == 200
    assert any(c["id"] == cat_id for c in cat_list.json()["items"])

    c_slug = f"erp-course-{secrets.token_hex(3)}"
    course_res = client.post(
        "/api/v1/admin/courses",
        headers=ah,
        json={
            "slug": c_slug,
            "title": "ERP DevOps Bootcamp",
            "type": "live",
            "category_id": cat_id,
            "price_inr": 1999,
            "discounted_price_inr": 1499,
            "prerequisites": "Basic Linux",
            "learning_objectives": ["Deploy Kubernetes", "CI/CD"],
            "tags": ["devops", "k8s"],
            "is_featured": True,
            "visibility": "public",
            "status": "published",
        },
    )
    assert course_res.status_code == 201, course_res.text
    cid = course_res.json()["id"]

    # Reject non-PDF spoofed uploads
    bad = client.post(
        f"/api/v1/admin/courses/{cid}/syllabus",
        headers=ah,
        files={"file": ("malware.exe", b"MZ\x90\x00notapdf", "application/octet-stream")},
    )
    assert bad.status_code in (400, 422)

    bad_magic = client.post(
        f"/api/v1/admin/courses/{cid}/syllabus",
        headers=ah,
        files={"file": ("fake.pdf", b"NOT_A_PDF_HEADER", "application/pdf")},
    )
    assert bad_magic.status_code in (400, 422)

    # Valid PDF upload succeeds & saves outside public tree
    pdf_bytes = _minimal_pdf_bytes("Module 1: Cloud Foundations")
    up = client.post(
        f"/api/v1/admin/courses/{cid}/syllabus",
        headers=ah,
        files={"file": ("devops_syllabus.pdf", pdf_bytes, "application/pdf")},
    )
    assert up.status_code == 201, up.text
    assert up.json()["syllabus_path"].startswith("syllabi/")

    # Assisted parser returns suggestions without overwriting anything
    parsed = client.post(f"/api/v1/admin/courses/{cid}/syllabus/parse", headers=ah)
    assert parsed.status_code == 200, parsed.text
    assert "suggested_items" in parsed.json()

    # Structured syllabus items CRUD
    item_res = client.post(
        f"/api/v1/admin/courses/{cid}/syllabus/items",
        headers=ah,
        json={
            "module_title": "Module 1: Cloud Foundations",
            "lesson_title": "IAM & VPC",
            "topic_title": "Least privilege roles",
            "sort_order": 1,
        },
    )
    assert item_res.status_code == 201, item_res.text
    item_id = item_res.json()["id"]

    items_list = client.get(f"/api/v1/admin/courses/{cid}/syllabus/items", headers=ah)
    assert len(items_list.json()["items"]) == 1

    # Private syllabus access check: outsider -> 403, admin -> 200, enrolled student -> 200
    assert client.get(f"/api/v1/admin/courses/{cid}/syllabus", headers=oh).status_code == 403
    assert client.get(f"/api/v1/admin/courses/{cid}/syllabus", headers=ah).status_code == 200

    enr_res = client.post(
        f"/api/v1/admin/users/{enrolled_stu.id}/enrollments",
        headers=ah,
        json={"course_id": cid},
    )
    assert enr_res.status_code in (200, 201), enr_res.text
    dl = client.get(f"/api/v1/admin/courses/{cid}/syllabus", headers=eh)
    assert dl.status_code == 200
    assert dl.content.startswith(b"%PDF-")

    assert (
        client.delete(f"/api/v1/admin/courses/{cid}/syllabus/items/{item_id}", headers=ah).status_code
        == 200
    )


def test_instructor_onboarding_audit_sanitization_and_announcements(
    client, db, make_user, auth_headers, make_course
):
    admin = make_user(f"erp.instadmin.{secrets.token_hex(4)}@test.example.com", role=ROLE_ADMIN)
    stu_in_batch = make_user(f"erp.stu_b.{secrets.token_hex(4)}@test.example.com", role=ROLE_USER)
    stu_other = make_user(f"erp.stu_o.{secrets.token_hex(4)}@test.example.com", role=ROLE_USER)
    ah = auth_headers(admin.email)

    course = make_course(slug=f"inst-course-{secrets.token_hex(3)}")
    batch = CourseBatch(course_id=course.id, name="Morning Cohort", status="open")
    db.add(batch)
    db.commit()
    db.refresh(batch)
    enr_batch = client.post(
        f"/api/v1/admin/users/{stu_in_batch.id}/enrollments",
        headers=ah,
        json={"course_id": course.id, "batch_id": batch.id},
    )
    assert enr_batch.status_code in (200, 201), enr_batch.text

    secret_pw = "SuperSecret!Pass123"
    inst_email = f"erp.inst.{secrets.token_hex(4)}@test.example.com"
    created = client.post(
        "/api/v1/admin/erp/instructors",
        headers=ah,
        json={
            "full_name": "Prof. Ada Lovelace",
            "email": inst_email,
            "bio": "Distributed systems engineer",
            "expertise": "Go, Kubernetes, AWS",
            "password": secret_pw,
            "course_ids": [course.id],
            "batch_ids": [batch.id],
        },
    )
    assert created.status_code == 201, created.text
    inst_id = created.json()["id"]

    # Audit log must never expose plaintext password
    logs_res = client.get("/api/v1/admin/erp/audit-logs?action=instructor.create", headers=ah)
    assert logs_res.status_code == 200
    assert secret_pw not in str(logs_res.json())

    # Suspend then reactivate instructor
    assert (
        client.patch(
            f"/api/v1/admin/erp/instructors/{inst_id}/profile",
            headers=ah,
            json={"is_active": False, "expertise": "Kubernetes, Terraform"},
        ).status_code
        == 200
    )
    listed = client.get("/api/v1/admin/erp/instructors", headers=ah).json()["items"]
    match = next(i for i in listed if i["id"] == inst_id)
    assert match["is_active"] is False
    assert "Terraform" in (match["expertise"] or "")

    # Targeted Announcements: global, batch-targeted, draft, expired
    ann_global = client.post(
        "/api/v1/admin/announcements",
        headers=ah,
        json={
            "title": "Global Maintenance Window",
            "message": "Read-only at midnight.",
            "target_audience": "everyone",
            "priority": 10,
            "is_published": True,
        },
    )
    assert ann_global.status_code == 201, ann_global.text
    global_id = ann_global.json()["id"]

    ann_batch = client.post(
        "/api/v1/admin/announcements",
        headers=ah,
        json={
            "title": "Morning Cohort Live URL",
            "message": "Link updated.",
            "target_audience": "batch",
            "batch_id": batch.id,
            "is_published": True,
        },
    )
    assert ann_batch.status_code == 201
    batch_ann_id = ann_batch.json()["id"]

    # Draft announcement (is_published=False) and expired announcement must be hidden
    draft = client.post(
        "/api/v1/admin/announcements",
        headers=ah,
        json={"title": "Hidden Draft", "target_audience": "everyone", "is_published": False},
    )
    assert draft.status_code == 201
    draft_id = draft.json()["id"]

    expired = client.post(
        "/api/v1/admin/announcements",
        headers=ah,
        json={
            "title": "Old Promo",
            "target_audience": "everyone",
            "starts_at": (utcnow() - timedelta(days=5)).isoformat(),
            "ends_at": (utcnow() - timedelta(days=1)).isoformat(),
            "is_published": True,
        },
    )
    assert expired.status_code == 201
    expired_id = expired.json()["id"]

    b_headers = auth_headers(stu_in_batch.email)
    o_headers = auth_headers(stu_other.email)

    b_items = client.get("/api/v1/lms/me/announcements", headers=b_headers).json()["items"]
    b_ids = {i["id"] for i in b_items}
    assert global_id in b_ids
    assert batch_ann_id in b_ids
    assert draft_id not in b_ids
    assert expired_id not in b_ids

    o_items = client.get("/api/v1/lms/me/announcements", headers=o_headers).json()["items"]
    o_ids = {i["id"] for i in o_items}
    assert global_id in o_ids
    assert batch_ann_id not in o_ids

    # Dismissing hides it on subsequent fetch
    assert client.post(f"/api/v1/lms/me/announcements/{global_id}/dismiss", headers=o_headers).status_code == 200
    o_after = {
        i["id"] for i in client.get("/api/v1/lms/me/announcements", headers=o_headers).json()["items"]
    }
    assert global_id not in o_after


def test_interview_templates_entitlement_and_admin_unlimited(
    client, db, make_user, auth_headers, make_plan
):
    _ensure_products(db)
    admin = make_user(f"erp.tpladmin.{secrets.token_hex(4)}@test.example.com", role=ROLE_ADMIN)
    stu = make_user(f"erp.tplstu.{secrets.token_hex(4)}@test.example.com", role=ROLE_USER)
    ah = auth_headers(admin.email)
    sh = auth_headers(stu.email)

    # Give student interview minutes so quota passes and only template authorization is tested
    grant_q = client.post(
        "/api/v1/admin/ai-products/grants",
        headers=ah,
        json={
            "user_id": stu.id,
            "product_code": PRODUCT_INTERVIEW,
            "metric": METRIC_MINUTE,
            "quantity": 30,
            "reason": "Test interview access",
        },
    )
    assert grant_q.status_code in (200, 201), grant_q.text

    tpl_res = client.post(
        "/api/v1/admin/erp/interview-templates",
        headers=ah,
        json={
            "slug": f"sre-premium-{secrets.token_hex(3)}",
            "title": "FAANG SRE Incident Pack",
            "role_title": "Site Reliability Engineer",
            "category": "system_design",
            "difficulty": "hard",
            "is_default": False,
        },
    )
    assert tpl_res.status_code == 201, tpl_res.text
    tpl_id = tpl_res.json()["id"]

    # Student sees allowed=False before grant & cannot start session with this template (403)
    stu_tpls = client.get("/api/v1/interviews/templates", headers=sh).json()["items"]
    t_row = next(t for t in stu_tpls if t["id"] == tpl_id)
    assert t_row["allowed"] is False

    denied = client.post(
        "/api/v1/interviews",
        headers=sh,
        json={"job_role": "Site Reliability Engineer", "template_id": tpl_id},
    )
    assert denied.status_code == 403

    # Admin Unlimited CAN start session on non-default template without grant
    adm_start = client.post(
        "/api/v1/interviews",
        headers=ah,
        json={"job_role": "Site Reliability Engineer", "template_id": tpl_id},
    )
    assert adm_start.status_code == 201, adm_start.text

    # Grant template to student
    gr = client.post(
        "/api/v1/admin/erp/interview-templates/grant",
        headers=ah,
        json={
            "user_id": stu.id,
            "template_ids": [tpl_id],
            "source": "admin_grant",
            "reason": "Cohort winner bonus",
        },
    )
    assert gr.status_code == 201, gr.text
    grant_id = gr.json()["granted"][0]["id"]

    stu_start = client.post(
        "/api/v1/interviews",
        headers=sh,
        json={"job_role": "Site Reliability Engineer", "template_id": tpl_id},
    )
    assert stu_start.status_code == 201, stu_start.text

    # Revoke grant -> student loses access to new template starts
    rev = client.post(
        f"/api/v1/admin/erp/interview-templates/grants/{grant_id}/revoke",
        headers=ah,
        json={"reason": "Expired promotion"},
    )
    assert rev.status_code == 200
    assert (
        client.post(
            "/api/v1/interviews",
            headers=sh,
            json={"job_role": "Site Reliability Engineer", "template_id": tpl_id},
        ).status_code
        == 403
    )


def test_100_percent_coupon_free_checkout_and_refund_flow(
    client, db, make_user, auth_headers, make_course, monkeypatch
):
    monkeypatch.setattr(
        "app.api.v1.checkout.create_razorpay_order",
        lambda amount_inr, receipt, notes=None: {"id": f"order_test_{receipt}"},
    )
    admin = make_user(f"erp.payadmin.{secrets.token_hex(4)}@test.example.com", role=ROLE_ADMIN)
    stu = make_user(f"erp.paystu.{secrets.token_hex(4)}@test.example.com", role=ROLE_USER)
    ah = auth_headers(admin.email)
    sh = auth_headers(stu.email)

    course = make_course(
        slug=f"free-cpn-course-{secrets.token_hex(3)}",
        price="2000.00",
        discounted_price_inr=None,
    )
    cpn_code = f"FREE100_{secrets.token_hex(3).upper()}"
    cpn = client.post(
        "/api/v1/admin/coupons",
        headers=ah,
        json={
            "code": cpn_code,
            "scope": "course",
            "course_id": course.id,
            "discount_type": "percent",
            "discount_value": 100,
            "per_user_limit": 1,
        },
    )
    assert cpn.status_code == 201, cpn.text
    cpn_id = cpn.json()["id"]

    # Create free-checkout order with 100% coupon
    order_res = client.post(
        "/api/v1/orders",
        headers=sh,
        json={"course_slugs": [course.slug], "coupon_code": cpn_code},
    )
    assert order_res.status_code == 201, order_res.text
    assert order_res.json()["free_checkout"] is True
    assert order_res.json()["amount"] == 0
    order_ref = order_res.json()["order_ref"]

    # Explicit complete-free activates enrollment with source=coupon_free and no fake gateway signature
    comp = client.post(f"/api/v1/orders/{order_ref}/complete-free", headers=sh)
    assert comp.status_code == 200, comp.text
    assert comp.json()["status"] == "paid"
    assert comp.json()["source"] == "coupon_free"

    # Second use by same student blocked by per_user_limit=1
    reuse = client.post(
        "/api/v1/orders",
        headers=sh,
        json={"course_slugs": [course.slug], "coupon_code": cpn_code},
    )
    assert reuse.status_code in (400, 422)

    # Coupon analytics reports redemption & discount
    analytics = client.get(f"/api/v1/admin/coupons/{cpn_id}/analytics", headers=ah)
    assert analytics.status_code == 200
    assert analytics.json()["metrics"]["total_redemptions"] == 1
    assert analytics.json()["metrics"]["discount_impact_inr"] == pytest.approx(2000.0)

    # Paid Razorpay-verified order -> Admin full refund & access revocation
    course2 = make_course(
        slug=f"paid-rf-course-{secrets.token_hex(3)}",
        price="1000.00",
        discounted_price_inr=None,
    )
    o2 = client.post(
        "/api/v1/orders",
        headers=sh,
        json={"course_slugs": [course2.slug]},
    )
    assert o2.status_code == 201
    o2_ref = o2.json()["order_ref"]
    rzp_oid = o2.json()["razorpay_order_id"]
    rzp_pid = f"pay_{secrets.token_hex(6)}"
    sig = hmac.new(
        settings.RAZORPAY_KEY_SECRET.encode("utf-8"),
        f"{rzp_oid}|{rzp_pid}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    ver = client.post(
        "/api/v1/payments/verify",
        headers=sh,
        json={
            "order_ref": o2_ref,
            "razorpay_order_id": rzp_oid,
            "razorpay_payment_id": rzp_pid,
            "razorpay_signature": sig,
        },
    )
    assert ver.status_code == 200, ver.text

    # Full refund revokes enrollment
    rf = client.post(
        f"/api/v1/admin/erp/orders/{o2_ref}/refund",
        headers=ah,
        json={"amount_inr": 1000.0, "reason": "Student requested cancellation", "revoke_access": True},
    )
    assert rf.status_code == 201, rf.text
    assert rf.json()["order_status"] == "refunded"

    db.expire_all()
    order_row = db.execute(select(Order).where(Order.order_ref == o2_ref)).scalar_one()
    enr_row = db.execute(select(Enrollment).where(Enrollment.order_id == order_row.id)).scalar_one()
    assert enr_row.status == "revoked"
