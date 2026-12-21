"""Comprehensive SaaS Commerce Audit Suite:
Pricing, Coupons, Course Validity & Expiry, Product Credits, Interview Minutes,
Mock Payment Gateway, Concurrency, and Security/Abuse tests.
"""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from decimal import Decimal

import pytest
from sqlalchemy import select

from app.core.db import SessionLocal, utcnow
from app.core.errors import Conflict, QuotaExceeded, ValidationError
from app.models.billing import (
    METRIC_MINUTE,
    METRIC_RESUME,
    METRIC_RESUME_DOWNLOAD,
    PRODUCT_INTERVIEW,
    PRODUCT_RESUME,
    Subscription,
    Trial,
)
from app.models.catalog import Course, CourseMaterial
from app.models.commerce import Enrollment, ORDER_PAID, ORDER_REFUNDED, Order
from app.models.content import Coupon, CouponRedemption
from app.models.identity import ROLE_INSTRUCTOR, ROLE_USER
from app.services.billing import _validate_coupon, complete_free_order, create_pending_order
from app.services.mock_payment_gateway import MockRazorpayGateway
from app.services.periods import add_calendar_months
from app.services.quota import consume, get_usage_summary


@pytest.fixture()
def mock_rzp(monkeypatch):
    gw = MockRazorpayGateway()
    monkeypatch.setattr(
        "app.api.v1.checkout.create_razorpay_order",
        lambda amount, receipt, notes=None: gw.create_order(amount, receipt, notes),
    )
    return gw


# =====================================================================
# 1. ADMIN PRICING & SERVER-AUTHORITATIVE SNAPSHOTS
# =====================================================================
def test_admin_pricing_and_snapshot_isolation(
    client, db, make_user, auth_headers, mock_rzp
):
    make_user("admin.price@example.com", role="ADMIN")
    make_user("buyer.price@example.com", role=ROLE_USER)
    admin_hdr = auth_headers("admin.price@example.com")
    buyer_hdr = auth_headers("buyer.price@example.com")

    # Admin creates course with ₹1999 price
    res = client.post(
        "/api/v1/admin/courses",
        headers=admin_hdr,
        json={
            "slug": "audit-python-pro",
            "title": "Python Pro",
            "type": "recorded",
            "price_inr": 1999.00,
            "validity_months": 6,
            "status": "published",
        },
    )
    assert res.status_code == 201, res.text
    course_id = res.json()["id"]

    # Negative price rejected
    bad = client.patch(
        f"/api/v1/admin/courses/{course_id}",
        headers=admin_hdr,
        json={"price_inr": -50},
    )
    assert bad.status_code == 422

    # Student creates order (snapshot = ₹1999), ignoring client-supplied amount
    order_res = client.post(
        "/api/v1/orders",
        headers=buyer_hdr,
        json={"course_slugs": ["recorded:audit-python-pro"], "amount": 1},
    )
    assert order_res.status_code == 201, order_res.text
    order_data = order_res.json()
    assert order_data["amount"] == 199900

    # Admin changes course price AFTER order is created
    upd = client.patch(
        f"/api/v1/admin/courses/{course_id}",
        headers=admin_hdr,
        json={"price_inr": 4999.00},
    )
    assert upd.status_code == 200

    # Open order keeps its original ₹1999 snapshot
    status_res = client.get(f"/api/v1/orders/{order_data['order_ref']}")
    assert status_res.json()["total"] == 1999.0


def test_free_catalog_item_without_coupon_completes_cleanly(
    client, db, make_user, make_course, auth_headers
):
    make_user("free.buyer@example.com", role=ROLE_USER)
    make_course(slug="free-workshop-audit", type="workshop", price="0.00", discounted_price_inr=None)
    hdr = auth_headers("free.buyer@example.com")

    created = client.post(
        "/api/v1/orders",
        headers=hdr,
        json={"course_slugs": ["workshop:free-workshop-audit"]},
    )
    assert created.status_code == 201, created.text
    assert created.json()["free_checkout"] is True

    done = client.post(
        f"/api/v1/orders/{created.json()['order_ref']}/complete-free",
        headers=hdr,
    )
    assert done.status_code == 200, done.text
    assert done.json()["status"] == "paid"
    assert done.json()["source"] == "free_checkout"


# =====================================================================
# 2. COMPLETE COUPON SYSTEM AUDIT
# =====================================================================
def test_coupon_preview_for_plan_works_without_attribute_error(
    client, db, make_user, make_plan, auth_headers
):
    make_user("plan.coupon@example.com", role=ROLE_USER)
    plan = make_plan(slug="audit-plan-pro", price="1000.00", product_code=PRODUCT_INTERVIEW)
    coupon = Coupon(
        code="PLAN20",
        scope="plan",
        plan_id=plan.id,
        product_code=PRODUCT_INTERVIEW,
        discount_type="percent",
        discount_value=Decimal("20.00"),
        is_active=True,
    )
    db.add(coupon)
    db.commit()

    res = client.post(
        "/api/v1/orders/preview-coupon",
        headers=auth_headers("plan.coupon@example.com"),
        json={"plan_slug": "audit-plan-pro", "coupon_code": "  plan20 "},
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["valid"] is True
    assert body["code"] == "PLAN20"
    assert body["original_price"] == 1000.0
    assert body["discount"] == 200.0
    assert body["final_price"] == 800.0


def test_coupon_validation_matrix_and_product_scope(db, make_user, make_course, make_plan):
    user = make_user("coupon.matrix@example.com")
    course = make_course(slug="coupon-course", price="1000.00", discounted_price_inr=None)
    plan_res = make_plan(slug="coupon-res-plan", price="1000.00", product_code=PRODUCT_RESUME)
    plan_int = make_plan(slug="coupon-int-plan", price="1000.00", product_code=PRODUCT_INTERVIEW)
    now = utcnow()

    c_expired = Coupon(
        code="EXPIRED", discount_type="percent", discount_value=Decimal("10"),
        ends_at=now - timedelta(days=1), is_active=True,
    )
    c_future = Coupon(
        code="FUTURE", discount_type="percent", discount_value=Decimal("10"),
        starts_at=now + timedelta(days=1), is_active=True,
    )
    c_disabled = Coupon(
        code="DISABLED", discount_type="percent", discount_value=Decimal("10"), is_active=False,
    )
    c_min = Coupon(
        code="MIN2000", discount_type="fixed", discount_value=Decimal("100"),
        min_order_inr=Decimal("2000"), is_active=True,
    )
    c_cap = Coupon(
        code="CAP150", discount_type="percent", discount_value=Decimal("50"),
        max_discount_inr=Decimal("150"), is_active=True,
    )
    c_over = Coupon(
        code="OVER5000", discount_type="fixed", discount_value=Decimal("5000"), is_active=True,
    )
    c_prod = Coupon(
        code="INTONLY", scope="all", product_code=PRODUCT_INTERVIEW,
        discount_type="percent", discount_value=Decimal("25"), is_active=True,
    )
    db.add_all([c_expired, c_future, c_disabled, c_min, c_cap, c_over, c_prod])
    db.commit()

    for bad_code in ("NONEXISTENT", "EXPIRED", "FUTURE", "DISABLED", "MIN2000"):
        with pytest.raises(ValidationError):
            _validate_coupon(db, bad_code, Decimal("1000.00"), [course.id], user_id=user.id)

    # Cap respected
    _, disc = _validate_coupon(db, "CAP150", Decimal("1000.00"), [course.id], user_id=user.id)
    assert disc == Decimal("150.00")

    # Discount never exceeds subtotal (no negative total)
    _, disc_over = _validate_coupon(db, "OVER5000", Decimal("1000.00"), [course.id], user_id=user.id)
    assert disc_over == Decimal("1000.00")

    # Product-specific coupon rejected on course and wrong AI product, accepted on matching AI product
    with pytest.raises(ValidationError):
        _validate_coupon(db, "INTONLY", Decimal("1000.00"), [course.id], user_id=user.id)
    with pytest.raises(ValidationError):
        _validate_coupon(
            db, "INTONLY", Decimal("1000.00"), [], plan_id=plan_res.id,
            plan_product_codes=[PRODUCT_RESUME], user_id=user.id,
        )
    _, disc_int = _validate_coupon(
        db, "INTONLY", Decimal("1000.00"), [], plan_id=plan_int.id,
        plan_product_codes=[PRODUCT_INTERVIEW], user_id=user.id,
    )
    assert disc_int == Decimal("250.00")


def test_guest_per_user_coupon_limit_enforced_by_email(db, make_course):
    make_course(slug="guest-limit-course", price="500.00", discounted_price_inr=None)
    c = Coupon(
        code="GUEST100",
        discount_type="percent",
        discount_value=Decimal("100"),
        per_user_limit=1,
        is_active=True,
    )
    db.add(c)
    db.commit()

    guest = {"full_name": "Guest One", "email": "guest.limit@example.com", "phone": "9999999999"}
    o1 = create_pending_order(db, course_slugs=["guest-limit-course"], coupon_code="GUEST100", guest=guest)
    complete_free_order(db, order_ref=o1.order_ref)

    with pytest.raises(ValidationError):
        create_pending_order(db, course_slugs=["guest-limit-course"], coupon_code="GUEST100", guest=guest)


def test_coupon_concurrency_prevents_over_redemption(db, make_user, make_course):
    u1 = make_user("race1@example.com")
    u2 = make_user("race2@example.com")
    make_course(slug="race-course", price="1000.00", discounted_price_inr=None)
    c = Coupon(
        code="LASTONE",
        discount_type="percent",
        discount_value=Decimal("100"),
        usage_limit=1,
        per_user_limit=1,
        is_active=True,
    )
    db.add(c)
    db.commit()

    o1 = create_pending_order(db, course_slugs=["race-course"], coupon_code="LASTONE", user=u1)
    o2 = create_pending_order(db, course_slugs=["race-course"], coupon_code="LASTONE", user=u2)

    def _redeem(order_ref: str) -> str:
        local_db = SessionLocal()
        try:
            complete_free_order(local_db, order_ref=order_ref)
            return "ok"
        except Conflict:
            return "conflict"
        finally:
            local_db.close()

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(_redeem, [o1.order_ref, o2.order_ref]))

    assert sorted(results) == ["conflict", "ok"]
    db.expire_all()
    c_refreshed = db.execute(select(Coupon).where(Coupon.code == "LASTONE")).scalar_one()
    assert c_refreshed.used_count == 1
    redemptions = db.execute(
        select(CouponRedemption).where(CouponRedemption.coupon_id == c_refreshed.id)
    ).scalars().all()
    assert len(redemptions) == 1


# =====================================================================
# 3. LMS COURSE VALIDITY, CALENDAR MONTHS, EXPIRY & RENEWAL
# =====================================================================
def test_calendar_month_validity_and_month_end_clamping():
    # 21 Dec 2026 + 6 calendar months = 21 Jun 2027
    assert add_calendar_months(datetime(2026, 12, 21, 10, 30), 6) == datetime(2027, 6, 21, 10, 30)
    # 31 Aug 2026 + 6 calendar months = 28 Feb 2027 (no invalid Feb 31)
    assert add_calendar_months(datetime(2026, 8, 31, 12, 0), 6) == datetime(2027, 2, 28, 12, 0)
    # 29 Feb 2024 + 12 calendar months = 28 Feb 2025
    assert add_calendar_months(datetime(2024, 2, 29, 9, 0), 12) == datetime(2025, 2, 28, 9, 0)


def test_course_expiry_blocks_materials_and_hides_from_active_dashboard_preserving_history(
    client, db, make_user, make_course, auth_headers, tmp_path, monkeypatch, mock_rzp
):
    from app.core.config import settings

    monkeypatch.setattr(settings, "UPLOAD_DIR", str(tmp_path))
    pdf_path = tmp_path / "secret_notes.pdf"
    pdf_path.write_bytes(b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF")

    student = make_user("expiry.student@example.com")
    course = make_course(slug="expiry-python", price="999.00", discounted_price_inr=None)
    course.validity_months = 6
    mat = CourseMaterial(
        course_id=course.id,
        title="Secret Notes",
        kind="pdf",
        storage_path="secret_notes.pdf",
        is_public=False,
    )
    db.add(mat)
    db.commit()

    hdr = auth_headers("expiry.student@example.com")
    order_res = client.post("/api/v1/orders", headers=hdr, json={"course_slugs": ["expiry-python"]})
    assert order_res.status_code == 201
    o_ref = order_res.json()["order_ref"]
    gw_oid = order_res.json()["razorpay_order_id"]
    pid = "pay_EXP_001"
    sig = mock_rzp.sign_payment(gw_oid, pid)
    verify = client.post(
        "/api/v1/payments/verify",
        headers=hdr,
        json={"order_ref": o_ref, "razorpay_order_id": gw_oid, "razorpay_payment_id": pid, "razorpay_signature": sig},
    )
    assert verify.status_code == 200

    # Active: dashboard, room, and material download work
    assert client.get("/api/v1/me/enrollments", headers=hdr).json()["count"] == 1
    assert client.get("/api/v1/me/courses/expiry-python", headers=hdr).status_code == 200
    assert client.get(f"/api/v1/courses/expiry-python/materials/{mat.id}", headers=hdr).status_code == 200

    # Admin changes course validity to 1 month AFTER purchase -> must NOT alter existing enrollment!
    enr = db.execute(select(Enrollment).where(Enrollment.user_id == student.id, Enrollment.course_id == course.id)).scalar_one()
    orig_exp = enr.access_expires_at
    assert orig_exp is not None
    course.validity_months = 1
    db.commit()
    db.refresh(enr)
    assert enr.access_expires_at == orig_exp

    # Simulate expiry
    enr.access_expires_at = utcnow() - timedelta(minutes=5)
    db.commit()

    # Expired: disappears from active items, appears in expired_items, room & material blocked!
    enr_list = client.get("/api/v1/me/enrollments", headers=hdr).json()
    assert enr_list["count"] == 0
    assert len(enr_list["expired_items"]) == 1
    assert enr_list["expired_items"][0]["slug"] == "expiry-python"
    assert client.get("/api/v1/me/courses/expiry-python", headers=hdr).status_code == 403
    assert client.get(f"/api/v1/courses/expiry-python/materials/{mat.id}", headers=hdr).status_code == 403

    # Financial & enrollment history preserved
    orders = client.get("/api/v1/lms/me/orders", headers=hdr).json()["items"]
    assert any(o["order_ref"] == o_ref and o["status"] == "paid" for o in orders)


# =====================================================================
# 4. TRIAL CROSS-MONTH QUOTA & FAILED EXPORT PROTECTION
# =====================================================================
def test_trial_usage_does_not_reset_across_month_boundary(db, make_user, make_plan):
    user = make_user("trial.month@example.com")
    plan = make_plan(slug="trial-cross-month", product_code=PRODUCT_RESUME, resume_limit=3)
    trial = Trial(
        user_id=user.id,
        product_code=PRODUCT_RESUME,
        plan_id=plan.id,
        started_at=utcnow() - timedelta(days=2),
        ends_at=utcnow() + timedelta(days=5),
        resumes_granted=2,
        downloads_granted=1,
        resumes_used=2,
        downloads_used=0,
        status="active",
    )
    db.add(trial)
    db.commit()

    # Even with an empty UsageCounter for the current month, trial.resumes_used == 2 blocks consumption!
    summary = get_usage_summary(db, user, PRODUCT_RESUME)
    assert summary["resumes_used"] == 2
    assert summary["resumes_remaining"] == 0
    with pytest.raises(QuotaExceeded):
        consume(db, user, PRODUCT_RESUME, METRIC_RESUME, 1)


def test_failed_resume_export_does_not_deduct_download_credit(
    client, db, make_user, make_plan, activate_subscription, auth_headers, monkeypatch
):
    user = make_user("export.fail@example.com")
    plan = make_plan(slug="export-plan", product_code=PRODUCT_RESUME, resume_limit=5)
    activate_subscription(user.id, plan.id)
    # Give 1 download grant so downloads_limit is enforced
    from app.models.entitlement import EntitlementGrant

    db.add(
        EntitlementGrant(
            user_id=user.id,
            product_code=PRODUCT_RESUME,
            metric=METRIC_RESUME_DOWNLOAD,
            quantity=1,
            remaining=1,
            reason="Test export credit",
        )
    )
    db.commit()

    hdr = auth_headers("export.fail@example.com")
    created = client.post(
        "/api/v1/resumes",
        headers=hdr,
        json={"title": "My Resume", "target_role": "Engineer", "data": {}},
    )
    rid = created.json()["id"]

    # Force PDF builder failure
    def _boom(*args, **kwargs):
        raise RuntimeError("PDF renderer crashed")

    monkeypatch.setattr("app.api.v1.resumes.build_resume_pdf", _boom)
    with pytest.raises(RuntimeError):
        client.get(f"/api/v1/resumes/{rid}/export/pdf", headers=hdr)

    # Credit must still be 1 (not deducted on failed export)
    summary = get_usage_summary(db, user, PRODUCT_RESUME)
    assert summary["downloads_granted_remaining"] == 1


# =====================================================================
# 5. PAYMENT SIMULATION MODES, WEBHOOKS & REFUND REVOCATION
# =====================================================================
def test_order_paid_webhook_and_full_refund_revokes_subscription(
    client, db, make_user, make_plan, auth_headers, mock_rzp
):
    make_user("admin.ref@example.com", role="ADMIN")
    buyer = make_user("buyer.ref@example.com", role=ROLE_USER)
    make_plan(slug="refund-plan", price="500.00", product_code=PRODUCT_INTERVIEW, interview_minutes=60)

    buyer_hdr = auth_headers("buyer.ref@example.com")
    admin_hdr = auth_headers("admin.ref@example.com")

    created = client.post("/api/v1/orders", headers=buyer_hdr, json={"plan_slug": "refund-plan"})
    assert created.status_code == 201
    o_ref = created.json()["order_ref"]
    gw_oid = created.json()["razorpay_order_id"]

    # Simulate order.paid webhook
    raw, sig = mock_rzp.build_webhook(
        event_type="order.paid",
        order_ref=o_ref,
        razorpay_order_id=gw_oid,
    )
    wh = client.post(
        "/api/v1/webhooks/razorpay",
        content=raw,
        headers={"content-type": "application/json", "x-razorpay-signature": sig},
    )
    assert wh.status_code == 200
    assert wh.json()["status"] == "ok"

    # Subscription is active
    sub = db.execute(select(Subscription).where(Subscription.user_id == buyer.id)).scalar_one()
    assert sub.status == "active"

    # Admin issues full refund -> order refunded AND subscription revoked!
    ref = client.post(
        f"/api/v1/admin/erp/orders/{o_ref}/refund",
        headers=admin_hdr,
        json={"amount_inr": 500.0, "reason": "Student requested refund", "revoke_access": True},
    )
    assert ref.status_code == 201, ref.text
    assert ref.json()["order_status"] == ORDER_REFUNDED

    db.expire_all()
    sub_after = db.execute(select(Subscription).where(Subscription.id == sub.id)).scalar_one()
    assert sub_after.status == "revoked"


# =====================================================================
# 6. SECURITY & RBAC ABUSE TESTS
# =====================================================================
def test_security_cross_user_and_rbac_enforcement(
    client, db, make_user, make_course, auth_headers, mock_rzp
):
    make_user("sec.student1@example.com", role=ROLE_USER)
    make_user("sec.student2@example.com", role=ROLE_USER)
    make_user("sec.instructor@example.com", role=ROLE_INSTRUCTOR)
    make_course(slug="sec-course", price="1000.00", discounted_price_inr=None)

    s1_hdr = auth_headers("sec.student1@example.com")
    s2_hdr = auth_headers("sec.student2@example.com")
    inst_hdr = auth_headers("sec.instructor@example.com")

    # Student 1 creates order
    o_res = client.post("/api/v1/orders", headers=s1_hdr, json={"course_slugs": ["sec-course"]})
    o_ref = o_res.json()["order_ref"]
    gw_oid = o_res.json()["razorpay_order_id"]
    pid = "pay_SEC_1"
    sig = mock_rzp.sign_payment(gw_oid, pid)

    # Student 2 cannot verify/claim Student 1's order
    hijack = client.post(
        "/api/v1/payments/verify",
        headers=s2_hdr,
        json={"order_ref": o_ref, "razorpay_order_id": gw_oid, "razorpay_payment_id": pid, "razorpay_signature": sig},
    )
    assert hijack.status_code == 422

    # Student & Instructor cannot call admin pricing, coupons, grants, or refunds
    for hdr in (s1_hdr, inst_hdr):
        assert client.post("/api/v1/admin/plans", headers=hdr, json={"slug": "hack", "name": "Hack"}).status_code == 403
        assert client.post("/api/v1/admin/coupons", headers=hdr, json={"code": "HACK", "discount_value": 100}).status_code == 403
        assert client.post(f"/api/v1/admin/erp/orders/{o_ref}/refund", headers=hdr, json={"amount_inr": 10, "reason": "hack"}).status_code == 403
