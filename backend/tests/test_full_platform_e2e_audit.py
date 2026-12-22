"""Full Nitya CloudTech SaaS platform E2E audit suite (Tests A-K)."""
from __future__ import annotations

import hashlib
import hmac
import json
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from decimal import Decimal

import fitz
import pytest

from app.core.config import settings
from app.core.db import utcnow
from app.models.billing import (
    PRODUCT_COMBO,
    PRODUCT_INTERVIEW,
    PRODUCT_RESUME,
    PlanProduct,
    Product,
    Subscription,
    SubscriptionPlan,
)
from app.models.catalog import Course
from app.models.commerce import Enrollment
from app.models.content import Coupon
from app.models.identity import ROLE_INSTRUCTOR


def _rzp_sig(order_id: str, payment_id: str) -> str:
    msg = f"{order_id}|{payment_id}".encode()
    return hmac.new(settings.RAZORPAY_KEY_SECRET.encode(), msg, hashlib.sha256).hexdigest()


def _webhook_sig(raw: bytes) -> str:
    return hmac.new(settings.RAZORPAY_WEBHOOK_SECRET.encode(), raw, hashlib.sha256).hexdigest()


def _make_pdf() -> bytes:
    doc = fitz.open()
    p = doc.new_page()
    p.insert_text((50, 60), "Riya Patel\nriya@example.com\nSKILLS: Python, SQL, FastAPI\nEXPERIENCE: SWE at CloudCo (2022-2024)", fontsize=11)
    b = doc.tobytes()
    doc.close()
    return b


def _ensure_products(db):
    for code, name in [
        (PRODUCT_RESUME, "AI Resume Builder"),
        (PRODUCT_INTERVIEW, "AI Interview Coach"),
        (PRODUCT_COMBO, "Resume + Interview Bundle"),
    ]:
        if db.query(Product).filter(Product.code == code).first() is None:
            db.add(Product(code=code, name=name))
    db.commit()


def test_tests_a_b_c_individual_and_combo_plan_purchases(
    client, db, make_user, auth_headers, monkeypatch
):
    uid = uuid.uuid4().hex[:6]
    _ensure_products(db)

    p_res = SubscriptionPlan(slug=f"res-{uid}", name="Resume Starter", price_inr=Decimal("100.00"), validity_days=30, resume_limit=30, status="active")
    p_int = SubscriptionPlan(slug=f"int-{uid}", name="Interview Starter", price_inr=Decimal("499.00"), validity_days=30, interview_minutes=900, status="active")
    p_cmb = SubscriptionPlan(slug=f"cmb-{uid}", name="Career Pro", price_inr=Decimal("699.00"), validity_days=30, resume_limit=50, interview_minutes=1200, status="active")
    db.add_all([p_res, p_int, p_cmb])
    db.flush()

    prod_r = db.query(Product).filter(Product.code == PRODUCT_RESUME).first()
    prod_i = db.query(Product).filter(Product.code == PRODUCT_INTERVIEW).first()
    prod_c = db.query(Product).filter(Product.code == PRODUCT_COMBO).first()
    db.add_all([
        PlanProduct(plan_id=p_res.id, product_id=prod_r.id),
        PlanProduct(plan_id=p_int.id, product_id=prod_i.id),
        PlanProduct(plan_id=p_cmb.id, product_id=prod_r.id),
        PlanProduct(plan_id=p_cmb.id, product_id=prod_i.id),
        PlanProduct(plan_id=p_cmb.id, product_id=prod_c.id),
    ])
    db.commit()

    monkeypatch.setattr(
        "app.api.v1.checkout.create_razorpay_order",
        lambda amount, receipt, notes=None: {"id": f"order_rzp_{receipt}"},
    )

    # Test A: Resume Builder individual purchase
    u_a = make_user(f"plana.{uid}@example.com")
    h_a = auth_headers(u_a.email)
    o_a = client.post("/api/v1/orders", headers=h_a, json={"plan_slug": p_res.slug}).json()
    v_a = client.post("/api/v1/payments/verify", headers=h_a, json={
        "order_ref": o_a["order_ref"],
        "razorpay_order_id": o_a["razorpay_order_id"],
        "razorpay_payment_id": f"pay_a_{uid}",
        "razorpay_signature": _rzp_sig(o_a["razorpay_order_id"], f"pay_a_{uid}"),
    })
    assert v_a.status_code == 200, v_a.text
    usage_a = client.get("/api/v1/me/usage", headers=h_a).json()
    assert usage_a["RESUME_BUILDER"]["resumes_remaining"] == 30
    assert usage_a["INTERVIEW_COACH"]["allowed"] is False

    # Test B: Interview Coach individual purchase
    u_b = make_user(f"planb.{uid}@example.com")
    h_b = auth_headers(u_b.email)
    o_b = client.post("/api/v1/orders", headers=h_b, json={"plan_slug": p_int.slug}).json()
    v_b = client.post("/api/v1/payments/verify", headers=h_b, json={
        "order_ref": o_b["order_ref"],
        "razorpay_order_id": o_b["razorpay_order_id"],
        "razorpay_payment_id": f"pay_b_{uid}",
        "razorpay_signature": _rzp_sig(o_b["razorpay_order_id"], f"pay_b_{uid}"),
    })
    assert v_b.status_code == 200
    usage_b = client.get("/api/v1/me/usage", headers=h_b).json()
    assert usage_b["INTERVIEW_COACH"]["minutes_remaining"] == 900
    assert usage_b["RESUME_BUILDER"]["allowed"] is False

    # Test C: Combo purchase activates BOTH products with independent quotas
    u_c = make_user(f"planc.{uid}@example.com")
    h_c = auth_headers(u_c.email)
    o_c = client.post("/api/v1/orders", headers=h_c, json={"plan_slug": p_cmb.slug}).json()
    v_c = client.post("/api/v1/payments/verify", headers=h_c, json={
        "order_ref": o_c["order_ref"],
        "razorpay_order_id": o_c["razorpay_order_id"],
        "razorpay_payment_id": f"pay_c_{uid}",
        "razorpay_signature": _rzp_sig(o_c["razorpay_order_id"], f"pay_c_{uid}"),
    })
    assert v_c.status_code == 200
    usage_c = client.get("/api/v1/me/usage", headers=h_c).json()
    assert usage_c["RESUME_BUILDER"]["resumes_remaining"] == 50
    assert usage_c["INTERVIEW_COACH"]["minutes_remaining"] == 1200

    # Use 1 resume credit -> interview minutes remain untouched at 1200
    r_p = client.post("/api/v1/resumes/studio/parse", headers=h_c, files={"file": ("cv.pdf", _make_pdf(), "application/pdf")})
    assert r_p.status_code == 200
    usage_c2 = client.get("/api/v1/me/usage", headers=h_c).json()
    assert usage_c2["RESUME_BUILDER"]["resumes_remaining"] == 49
    assert usage_c2["INTERVIEW_COACH"]["minutes_remaining"] == 1200

    # Expire combo -> both products blocked
    sub_c = db.query(Subscription).filter(Subscription.user_id == u_c.id).first()
    sub_c.current_period_end = utcnow() - timedelta(days=1)
    db.commit()
    assert client.post("/api/v1/resumes/studio/parse", headers=h_c, files={"file": ("cv.pdf", _make_pdf(), "application/pdf")}).status_code == 402
    assert client.post("/api/v1/interviews", headers=h_c, json={"job_role": "Python Developer"}).status_code == 402


def test_tests_d_e_f_g_h_i_j_k_courses_coupons_webhooks_isolation_and_rbac(
    client, db, make_user, auth_headers, monkeypatch
):
    uid = uuid.uuid4().hex[:6]
    monkeypatch.setattr(
        "app.api.v1.checkout.create_razorpay_order",
        lambda amount, receipt, notes=None: {"id": f"order_rzp_{receipt}"},
    )

    # Create 4 course types: self_paced, recorded, workshop (1 seat!), live
    c_self = Course(slug=f"sp-{uid}", title="Self Paced SQL", type="self_paced", price_inr=Decimal("999.00"), validity_days=180, status="published")
    c_rec = Course(slug=f"rec-{uid}", title="Recorded Spark", type="recorded", price_inr=Decimal("1999.00"), validity_days=90, status="published")
    c_ws = Course(slug=f"ws-{uid}", title="Live Workshop", type="workshop", price_inr=Decimal("499.00"), seats_total=1, seats_available=1, enrollment_open=True, status="published")
    c_live = Course(slug=f"lv-{uid}", title="Live Cohort", type="live", price_inr=Decimal("4999.00"), enrollment_open=True, status="published")
    db.add_all([c_self, c_rec, c_ws, c_live])
    db.flush()

    # Coupon: 100% off for self_paced course
    cp = Coupon(code=f"FREE{uid.upper()}", discount_type="percent", discount_value=Decimal("100.00"), scope="course", course_id=c_self.id, usage_limit=5, is_active=True)
    db.add(cp)
    db.commit()

    stu1 = make_user(f"stu1.{uid}@example.com")
    stu2 = make_user(f"stu2.{uid}@example.com")
    inst = make_user(f"inst.{uid}@example.com", role=ROLE_INSTRUCTOR)
    h1, h2, hi = auth_headers(stu1.email), auth_headers(stu2.email), auth_headers(inst.email)

    # Test H: Abandoned coupon order does NOT increment used_count
    o_abandoned = client.post("/api/v1/orders", headers=h1, json={"course_slugs": [c_self.slug], "coupon_code": cp.code}).json()
    assert o_abandoned["free_checkout"] is True
    db.refresh(cp)
    assert cp.used_count == 0

    # Complete free coupon order -> enrolls stu1 & increments used_count
    fin_free = client.post(f"/api/v1/orders/{o_abandoned['order_ref']}/complete-free", headers=h1)
    assert fin_free.status_code == 200
    db.refresh(cp)
    assert cp.used_count == 1
    assert client.get(f"/api/v1/me/courses/{c_self.slug}", headers=h1).status_code == 200

    # Test D/E/G: Recorded + Live purchase via Razorpay verify, plus expiry enforcement
    for crs in (c_rec, c_live):
        ord_d = client.post("/api/v1/orders", headers=h1, json={"course_slugs": [crs.slug]}).json()
        # Test I: Bad signature rejected
        bad_v = client.post("/api/v1/payments/verify", headers=h1, json={
            "order_ref": ord_d["order_ref"],
            "razorpay_order_id": ord_d["razorpay_order_id"],
            "razorpay_payment_id": f"pay_{crs.slug}",
            "razorpay_signature": "bad_signature_0000000000000000",
        })
        assert bad_v.status_code == 400
        # Valid signature succeeds
        ok_v = client.post("/api/v1/payments/verify", headers=h1, json={
            "order_ref": ord_d["order_ref"],
            "razorpay_order_id": ord_d["razorpay_order_id"],
            "razorpay_payment_id": f"pay_{crs.slug}",
            "razorpay_signature": _rzp_sig(ord_d["razorpay_order_id"], f"pay_{crs.slug}"),
        })
        assert ok_v.status_code == 200
        assert client.get(f"/api/v1/me/courses/{crs.slug}", headers=h1).status_code == 200

    # Expire recorded course -> access denied (403) while /lms/me/orders preserved (200)
    enr_rec = db.query(Enrollment).filter(Enrollment.user_id == stu1.id, Enrollment.course_id == c_rec.id).first()
    enr_rec.access_expires_at = utcnow() - timedelta(hours=1)
    db.commit()
    assert client.get(f"/api/v1/me/courses/{c_rec.slug}", headers=h1).status_code == 403
    assert client.get("/api/v1/lms/me/orders", headers=h1).status_code == 200

    # Test J: Cross-user isolation (stu2 cannot access stu1's course)
    assert client.get(f"/api/v1/me/courses/{c_live.slug}", headers=h2).status_code == 403

    # Test F: Workshop last-seat concurrency (1 seat left, 2 simultaneous orders -> 1 succeeds, 1 fails)
    o_ws1 = client.post("/api/v1/orders", headers=h1, json={"course_slugs": [c_ws.slug]}).json()
    o_ws2 = client.post("/api/v1/orders", headers=h2, json={"course_slugs": [c_ws.slug]}).json()

    def _pay(hdr, ord_d, tag):
        return client.post("/api/v1/payments/verify", headers=hdr, json={
            "order_ref": ord_d["order_ref"],
            "razorpay_order_id": ord_d["razorpay_order_id"],
            "razorpay_payment_id": f"pay_ws_{tag}_{uid}",
            "razorpay_signature": _rzp_sig(ord_d["razorpay_order_id"], f"pay_ws_{tag}_{uid}"),
        }).status_code

    with ThreadPoolExecutor(max_workers=2) as ex:
        ws_statuses = list(ex.map(lambda args: _pay(*args), [(h1, o_ws1, "1"), (h2, o_ws2, "2")]))
    assert sorted(ws_statuses) == [200, 409], f"Expected [200, 409], got {ws_statuses}"

    # Test I: Partial-amount webhook rejected & duplicate webhook ignored
    o_wh = client.post("/api/v1/orders", headers=h2, json={"course_slugs": [c_live.slug]}).json()
    wh_body = json.dumps({
        "id": f"evt_{uid}",
        "event": "payment.captured",
        "payload": {
            "payment": {
                "entity": {
                    "id": f"pay_wh_{uid}",
                    "order_id": o_wh["razorpay_order_id"],
                    "amount": 100,  # tampered partial amount (1 INR vs 4999 INR)
                    "notes": {"order_ref": o_wh["order_ref"]},
                }
            }
        },
    }).encode()
    wh_r = client.post("/api/v1/webhooks/razorpay", content=wh_body, headers={"x-razorpay-signature": _webhook_sig(wh_body)})
    assert wh_r.status_code == 200 and wh_r.json()["status"] == "error"
    wh_dup = client.post("/api/v1/webhooks/razorpay", content=wh_body, headers={"x-razorpay-signature": _webhook_sig(wh_body)})
    assert wh_dup.json()["reason"] == "duplicate"

    # Test K: RBAC - student and instructor cannot access admin endpoints
    assert client.get("/api/v1/admin/plans", headers=h1).status_code == 403
    assert client.get("/api/v1/admin/plans", headers=hi).status_code == 403
    assert client.post("/api/v1/admin/ai-products/grants", headers=hi, json={}).status_code == 403
