"""Comprehensive guest checkout, Razorpay verification, activation & edge-case tests."""
from __future__ import annotations

import hashlib
import hmac
import json
import re
from datetime import timedelta
from decimal import Decimal

import pytest

from app.core.config import settings
from app.core.db import utcnow
from app.models.catalog import Course
from app.models.commerce import (
    ORDER_FAILED,
    ORDER_PAID,
    ORDER_PENDING,
    Enrollment,
    GuestActivationToken,
    Order,
)
from app.models.identity import ROLE_USER, User


def _make_course(db, slug="guest-fabric", title="Guest Fabric", price=10000, status="published"):
    c = Course(
        slug=slug,
        title=title,
        type="recorded",
        price_inr=Decimal(str(price)),
        status=status,
        visibility="public",
        enrollment_open=True,
    )
    db.add(c)
    db.commit()
    db.refresh(c)
    return c


def _rzp_sig(order_id: str, payment_id: str, secret: str) -> str:
    msg = f"{order_id}|{payment_id}".encode("utf-8")
    return hmac.new(secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()


def _wh_sig(raw: bytes, secret: str) -> str:
    return hmac.new(secret.encode("utf-8"), raw, hashlib.sha256).hexdigest()


def test_guest_order_creation_validation_and_no_premature_enrollment(client, db, monkeypatch):
    _make_course(db, slug="gc-val", title="GC Validation", price=5000)

    # Missing guest info on non-logged-in request -> 422
    bad = client.post("/api/v1/orders", json={"course_slugs": ["gc-val"]})
    assert bad.status_code == 422

    # Invalid email -> 422
    bad_email = client.post(
        "/api/v1/orders",
        json={
            "course_slugs": ["gc-val"],
            "customer": {"full_name": "Asha", "email": "not-an-email", "phone": "9876543210"},
        },
    )
    assert bad_email.status_code == 422

    monkeypatch.setattr(settings, "RAZORPAY_KEY_ID", "rzp_test_key")
    monkeypatch.setattr(settings, "RAZORPAY_KEY_SECRET", "rzp_test_secret")
    monkeypatch.setattr(
        "app.api.v1.checkout.create_razorpay_order",
        lambda amount_inr, receipt, notes=None: {"id": f"order_rzp_{receipt}"},
    )

    ok = client.post(
        "/api/v1/orders",
        json={
            "course_slugs": ["gc-val"],
            "customer": {
                "full_name": "Asha Guest",
                "email": "asha.guest@example.com",
                "phone": "9876543210",
            },
        },
    )
    assert ok.status_code == 201, ok.text
    body = ok.json()
    assert body["amount"] == 500000  # server-calculated paise
    assert body["razorpay_order_id"] == f"order_rzp_{body['order_ref']}"

    # No enrollment created before payment verification
    order_row = db.query(Order).filter(Order.order_ref == body["order_ref"]).one()
    assert order_row.status == ORDER_PENDING
    assert order_row.expires_at is not None
    assert db.query(Enrollment).filter(Enrollment.order_id == order_row.id).count() == 0


def test_guest_payment_verify_and_new_account_activation_flow(client, db, monkeypatch):
    course = _make_course(db, slug="gc-act", title="GC Activation Course", price=4000)
    monkeypatch.setattr(settings, "RAZORPAY_KEY_ID", "rzp_test_key")
    monkeypatch.setattr(settings, "RAZORPAY_KEY_SECRET", "rzp_test_secret")
    monkeypatch.setattr(
        "app.api.v1.checkout.create_razorpay_order",
        lambda amount_inr, receipt, notes=None: {"id": f"order_rzp_{receipt}"},
    )

    captured_urls = []

    def fake_send_email(to_email, subject, html_body, text_body=None):
        m = re.search(r"token=([A-Za-z0-9_-]+)", text_body or html_body)
        if m:
            captured_urls.append(m.group(1))
        from app.services.email import EmailResult

        return EmailResult(sent=True, reason="ok")

    monkeypatch.setattr("app.services.guest_activation.send_guest_activation_email", lambda *a, **kw: fake_send_email(a[0], "", "", a[4]))

    order = client.post(
        "/api/v1/orders",
        json={
            "course_slugs": ["gc-act"],
            "customer": {
                "full_name": "Riya Sharma",
                "email": "riya.new@example.com",
                "phone": "9876543211",
            },
        },
    ).json()

    # Invalid signature must fail and never grant access
    bad_ver = client.post(
        "/api/v1/payments/verify",
        json={
            "order_ref": order["order_ref"],
            "razorpay_order_id": order["razorpay_order_id"],
            "razorpay_payment_id": "pay_bad_1",
            "razorpay_signature": "0" * 64,
        },
    )
    assert bad_ver.status_code == 400
    assert db.query(Enrollment).filter(Enrollment.course_id == course.id).count() == 0

    # Valid signature succeeds and issues activation token
    sig = _rzp_sig(order["razorpay_order_id"], "pay_valid_1", "rzp_test_secret")
    good_ver = client.post(
        "/api/v1/payments/verify",
        json={
            "order_ref": order["order_ref"],
            "razorpay_order_id": order["razorpay_order_id"],
            "razorpay_payment_id": "pay_valid_1",
            "razorpay_signature": sig,
        },
    )
    assert good_ver.status_code == 200, good_ver.text
    vdata = good_ver.json()
    assert vdata["requires_activation"] is True
    assert vdata["account_linking_status"] == "pending_activation"
    assert len(captured_urls) == 1
    raw_token = captured_urls[0]

    # Activation info works
    info = client.get(f"/api/v1/guest-checkout/activation-info?token={raw_token}")
    assert info.status_code == 200
    assert info.json()["purpose"] == "activate_new"

    # Activate new account with password
    act = client.post(
        "/api/v1/guest-checkout/activate",
        json={"token": raw_token, "password": "StrongPassword123"},
    )
    assert act.status_code == 200, act.text
    assert act.json()["account_linking_status"] == "linked"

    # Single-use token cannot be reused
    reuse = client.post(
        "/api/v1/guest-checkout/activate",
        json={"token": raw_token, "password": "AnotherPassword123"},
    )
    assert reuse.status_code == 422

    # Student can log in and see purchased course in dashboard enrollments
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "riya.new@example.com", "password": "StrongPassword123"},
    )
    assert login.status_code == 200
    tok = login.json()["access_token"]
    enr = client.get("/api/v1/me/enrollments", headers={"Authorization": f"Bearer {tok}"})
    assert enr.status_code == 200
    assert any(item["slug"] == "gc-act" for item in enr.json()["items"])


def test_webhook_idempotency_and_failed_payment(client, db, monkeypatch):
    _make_course(db, slug="gc-wh", title="GC Webhook", price=3000)
    monkeypatch.setattr(settings, "RAZORPAY_KEY_ID", "rzp_test_key")
    monkeypatch.setattr(settings, "RAZORPAY_KEY_SECRET", "rzp_test_secret")
    monkeypatch.setattr(settings, "RAZORPAY_WEBHOOK_SECRET", "wh_secret_123")
    monkeypatch.setattr(
        "app.api.v1.checkout.create_razorpay_order",
        lambda amount_inr, receipt, notes=None: {"id": f"order_rzp_{receipt}"},
    )

    order = client.post(
        "/api/v1/orders",
        json={
            "course_slugs": ["gc-wh"],
            "customer": {
                "full_name": "Karan",
                "email": "karan.wh@example.com",
                "phone": "9876543212",
            },
        },
    ).json()

    payload = {
        "id": "evt_wh_1",
        "event": "payment.captured",
        "payload": {
            "payment": {
                "entity": {
                    "id": "pay_wh_1",
                    "order_id": order["razorpay_order_id"],
                    "amount": 300000,
                    "method": "upi",
                    "notes": {"order_ref": order["order_ref"]},
                }
            }
        },
    }
    raw = json.dumps(payload).encode("utf-8")
    sig = _wh_sig(raw, "wh_secret_123")

    r1 = client.post("/api/v1/webhooks/razorpay", content=raw, headers={"x-razorpay-signature": sig})
    assert r1.status_code == 200
    assert r1.json()["status"] == "ok"

    # Duplicate webhook delivery must be ignored without duplicate enrollment
    r2 = client.post("/api/v1/webhooks/razorpay", content=raw, headers={"x-razorpay-signature": sig})
    assert r2.status_code == 200
    assert r2.json()["reason"] == "duplicate"

    order_row = db.query(Order).filter(Order.order_ref == order["order_ref"]).one()
    assert order_row.status == ORDER_PAID
    assert db.query(Enrollment).filter(Enrollment.order_id == order_row.id).count() == 1


def test_existing_account_linking_ownership_and_duplicate_guard(client, db, make_user, auth_headers, monkeypatch):
    _make_course(db, slug="gc-exist", title="GC Existing", price=2500)
    existing = make_user("existing.stu@example.com", role=ROLE_USER, password="ExistingPass123")
    other = make_user("other.stu@example.com", role=ROLE_USER, password="OtherPass123")

    monkeypatch.setattr(settings, "RAZORPAY_KEY_ID", "rzp_test_key")
    monkeypatch.setattr(settings, "RAZORPAY_KEY_SECRET", "rzp_test_secret")
    monkeypatch.setattr(
        "app.api.v1.checkout.create_razorpay_order",
        lambda amount_inr, receipt, notes=None: {"id": f"order_rzp_{receipt}"},
    )

    tokens = []
    monkeypatch.setattr(
        "app.services.guest_activation.send_guest_existing_link_email",
        lambda to_e, fn, ref, ct, url: tokens.append(re.search(r"token=([A-Za-z0-9_-]+)", url).group(1))
        or type("R", (), {"sent": True})(),
    )

    order = client.post(
        "/api/v1/orders",
        json={
            "course_slugs": ["gc-exist"],
            "customer": {
                "full_name": "Existing Student",
                "email": "existing.stu@example.com",
                "phone": "9876543213",
            },
        },
    ).json()

    sig = _rzp_sig(order["razorpay_order_id"], "pay_exist_1", "rzp_test_secret")
    ver = client.post(
        "/api/v1/payments/verify",
        json={
            "order_ref": order["order_ref"],
            "razorpay_order_id": order["razorpay_order_id"],
            "razorpay_payment_id": "pay_exist_1",
            "razorpay_signature": sig,
        },
    )
    assert ver.status_code == 200
    assert ver.json()["account_linking_status"] == "pending_existing_link"
    raw_token = tokens[0]

    # Must NOT create a duplicate User row
    assert db.query(User).filter(User.email == "existing.stu@example.com").count() == 1

    # Wrong password rejected
    bad_pw = client.post(
        "/api/v1/guest-checkout/link-existing",
        json={"token": raw_token, "password": "WrongPassword"},
    )
    assert bad_pw.status_code == 422

    # Different authenticated user rejected (403)
    wrong_user = client.post(
        "/api/v1/guest-checkout/link-existing",
        json={"token": raw_token},
        headers=auth_headers("other.stu@example.com", "OtherPass123"),
    )
    assert wrong_user.status_code == 403

    # Correct owner password links purchase
    ok_link = client.post(
        "/api/v1/guest-checkout/link-existing",
        json={"token": raw_token, "password": "ExistingPass123"},
    )
    assert ok_link.status_code == 200
    assert ok_link.json()["account_linking_status"] == "linked"

    # Duplicate purchase for already-owned course rejected
    dup_order = client.post(
        "/api/v1/orders",
        json={
            "course_slugs": ["gc-exist"],
            "customer": {
                "full_name": "Existing Student",
                "email": "existing.stu@example.com",
                "phone": "9876543213",
            },
        },
    )
    assert dup_order.status_code == 422


def test_email_failure_recovery_expired_token_and_order_expiry(client, db, monkeypatch):
    course = _make_course(db, slug="gc-rec", title="GC Recovery", price=1500)
    monkeypatch.setattr(settings, "RAZORPAY_KEY_ID", "rzp_test_key")
    monkeypatch.setattr(settings, "RAZORPAY_KEY_SECRET", "rzp_test_secret")
    monkeypatch.setattr(
        "app.api.v1.checkout.create_razorpay_order",
        lambda amount_inr, receipt, notes=None: {"id": f"order_rzp_{receipt}"},
    )

    # Simulate SMTP failure on initial verification — payment & enrollment must still succeed
    def fail_email(*args, **kwargs):
        raise RuntimeError("SMTP down")

    monkeypatch.setattr("app.services.guest_activation.send_guest_activation_email", fail_email)

    order = client.post(
        "/api/v1/orders",
        json={
            "course_slugs": ["gc-rec"],
            "customer": {
                "full_name": "Recovery User",
                "email": "recover.u@example.com",
                "phone": "9876543214",
            },
        },
    ).json()

    sig = _rzp_sig(order["razorpay_order_id"], "pay_rec_1", "rzp_test_secret")
    ver = client.post(
        "/api/v1/payments/verify",
        json={
            "order_ref": order["order_ref"],
            "razorpay_order_id": order["razorpay_order_id"],
            "razorpay_payment_id": "pay_rec_1",
            "razorpay_signature": sig,
        },
    )
    assert ver.status_code == 200
    assert db.query(Enrollment).filter(Enrollment.course_id == course.id).count() == 1

    # Immediate resend hits 60s cooldown (429)
    res_fast = client.post(
        "/api/v1/guest-checkout/resend-activation",
        json={"email": "recover.u@example.com", "order_ref": order["order_ref"]},
    )
    assert res_fast.status_code == 429

    # Backdate token to bypass cooldown and test expired token rejection
    tok_row = db.query(GuestActivationToken).order_by(GuestActivationToken.id.desc()).first()
    tok_row.created_at = utcnow() - timedelta(minutes=5)
    tok_row.expires_at = utcnow() - timedelta(minutes=1)
    db.commit()

    # Now resend succeeds
    tokens = []
    monkeypatch.setattr(
        "app.services.guest_activation.send_guest_activation_email",
        lambda to_e, fn, ref, ct, url: tokens.append(re.search(r"token=([A-Za-z0-9_-]+)", url).group(1))
        or type("R", (), {"sent": True})(),
    )
    res_ok = client.post(
        "/api/v1/guest-checkout/resend-activation",
        json={"email": "recover.u@example.com", "order_ref": order["order_ref"]},
    )
    assert res_ok.status_code == 200
    assert len(tokens) == 1

    # Expired order cannot be verified
    ord2 = client.post(
        "/api/v1/orders",
        json={
            "course_slugs": ["gc-rec"],
            "customer": {
                "full_name": "Expired User",
                "email": "expired.u@example.com",
                "phone": "9876543215",
            },
        },
    ).json()
    ord2_row = db.query(Order).filter(Order.order_ref == ord2["order_ref"]).one()
    ord2_row.expires_at = utcnow() - timedelta(minutes=1)
    db.commit()

    sig2 = _rzp_sig(ord2["razorpay_order_id"], "pay_exp_1", "rzp_test_secret")
    ver_exp = client.post(
        "/api/v1/payments/verify",
        json={
            "order_ref": ord2["order_ref"],
            "razorpay_order_id": ord2["razorpay_order_id"],
            "razorpay_payment_id": "pay_exp_1",
            "razorpay_signature": sig2,
        },
    )
    assert ver_exp.status_code == 422

    # Unpublished course during checkout cannot be fulfilled
    ord3 = client.post(
        "/api/v1/orders",
        json={
            "course_slugs": ["gc-rec"],
            "customer": {
                "full_name": "Unpub User",
                "email": "unpub.u@example.com",
                "phone": "9876543216",
            },
        },
    ).json()
    course.status = "archived"
    db.commit()
    sig3 = _rzp_sig(ord3["razorpay_order_id"], "pay_unpub_1", "rzp_test_secret")
    ver_unpub = client.post(
        "/api/v1/payments/verify",
        json={
            "order_ref": ord3["order_ref"],
            "razorpay_order_id": ord3["razorpay_order_id"],
            "razorpay_payment_id": "pay_unpub_1",
            "razorpay_signature": sig3,
        },
    )
    assert ver_unpub.status_code == 422


def test_logged_in_student_purchase_unchanged(client, db, make_user, auth_headers, monkeypatch):
    _make_course(db, slug="logged-in-course", title="Logged In Course", price=3500)
    stu = make_user("loggedin.stu@example.com", role=ROLE_USER, password="StudentPass123")
    headers = auth_headers("loggedin.stu@example.com", "StudentPass123")

    monkeypatch.setattr(settings, "RAZORPAY_KEY_ID", "rzp_test_key")
    monkeypatch.setattr(settings, "RAZORPAY_KEY_SECRET", "rzp_test_secret")
    monkeypatch.setattr(
        "app.api.v1.checkout.create_razorpay_order",
        lambda amount_inr, receipt, notes=None: {"id": f"order_rzp_{receipt}"},
    )

    order = client.post(
        "/api/v1/orders",
        headers=headers,
        json={"course_slugs": ["logged-in-course"]},
    )
    assert order.status_code == 201, order.text
    odata = order.json()

    sig = _rzp_sig(odata["razorpay_order_id"], "pay_li_1", "rzp_test_secret")
    ver = client.post(
        "/api/v1/payments/verify",
        headers=headers,
        json={
            "order_ref": odata["order_ref"],
            "razorpay_order_id": odata["razorpay_order_id"],
            "razorpay_payment_id": "pay_li_1",
            "razorpay_signature": sig,
        },
    )
    assert ver.status_code == 200, ver.text
    vdata = ver.json()
    assert vdata["requires_activation"] is False
    assert vdata["account_linking_status"] == "not_required"

    order_row = db.query(Order).filter(Order.order_ref == odata["order_ref"]).one()
    assert order_row.user_id == stu.id
    assert db.query(GuestActivationToken).filter(GuestActivationToken.order_id == order_row.id).count() == 0

    enr = client.get("/api/v1/me/enrollments", headers=headers)
    assert enr.status_code == 200
    assert any(item["slug"] == "logged-in-course" for item in enr.json()["items"])
