"""Tests for Email-First Course Checkout (no OTP before payment) and SMTP confirmation."""
from __future__ import annotations

import hashlib
import hmac
import json
from decimal import Decimal

from app.core.config import settings
from app.models.catalog import Course
from app.models.commerce import Enrollment, Order
from app.models.identity import ROLE_USER
from app.services.email import EmailResult


def _make_course(db, slug="ef-course", title="Email First Course", price=4999, status="published"):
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
    return hmac.new(secret.encode("utf-8"), f"{order_id}|{payment_id}".encode("utf-8"), hashlib.sha256).hexdigest()


def _wh_sig(raw: bytes, secret: str) -> str:
    return hmac.new(secret.encode("utf-8"), raw, hashlib.sha256).hexdigest()


def test_check_email_new_and_existing_no_otp_sent(client, db, make_user, monkeypatch):
    sent_calls = []
    monkeypatch.setattr("app.services.email.send_email", lambda *a, **kw: sent_calls.append(a) or EmailResult(True))
    make_user("known.ef@example.com", role=ROLE_USER, password="StrongPass123")

    r_new = client.post("/api/v1/auth/check-email", json={"email": "fresh.ef@example.com"})
    assert r_new.status_code == 200
    assert r_new.json() == {"exists": False}

    r_old = client.post("/api/v1/auth/check-email", json={"email": "known.ef@example.com"})
    assert r_old.status_code == 200
    assert r_old.json() == {"exists": True}
    assert len(sent_calls) == 0


def test_new_registration_no_premature_access_and_duplicate_conflict(client, db):
    course = _make_course(db, slug="ef-reg-course", title="EF Reg Course", price=2000)

    r1 = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Neha Student",
            "email": "neha.ef@example.com",
            "phone": "9876500001",
            "password": "StrongPassword123",
        },
    )
    assert r1.status_code == 201, r1.text
    tok = r1.json()["access_token"]

    # No enrollment before payment
    enr = client.get("/api/v1/me/enrollments", headers={"Authorization": f"Bearer {tok}"})
    assert enr.status_code == 200
    assert not any(i["slug"] == course.slug for i in enr.json()["items"])

    # Duplicate / simultaneous registration returns 409
    r2 = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Neha Duplicate",
            "email": "neha.ef@example.com",
            "phone": "9876500001",
            "password": "StrongPassword123",
        },
    )
    assert r2.status_code == 409


def test_existing_login_payment_smtp_outage_and_retry(client, db, make_user, monkeypatch):
    course = _make_course(db, slug="ef-smtp-course", title="EF SMTP Course", price=3500)
    make_user("buyer.ef@example.com", role=ROLE_USER, password="BuyerPassword123")

    # Wrong password rejected
    bad_login = client.post(
        "/api/v1/auth/login", json={"email": "buyer.ef@example.com", "password": "WrongPassword"}
    )
    assert bad_login.status_code == 401

    # Correct password succeeds
    ok_login = client.post(
        "/api/v1/auth/login", json={"email": "buyer.ef@example.com", "password": "BuyerPassword123"}
    )
    assert ok_login.status_code == 200
    headers = {"Authorization": f"Bearer {ok_login.json()['access_token']}"}

    monkeypatch.setattr(settings, "RAZORPAY_KEY_ID", "rzp_test_key")
    monkeypatch.setattr(settings, "RAZORPAY_KEY_SECRET", "rzp_test_secret")
    monkeypatch.setattr(
        "app.api.v1.checkout.create_razorpay_order",
        lambda amount_inr, receipt, notes=None: {"id": f"order_rzp_{receipt}"},
    )

    ord_res = client.post("/api/v1/orders", headers=headers, json={"course_slugs": [course.slug]})
    assert ord_res.status_code == 201
    odata = ord_res.json()

    # Simulate SMTP outage during payment verification
    def fail_smtp(*args, **kwargs):
        raise RuntimeError("SMTP unavailable")

    monkeypatch.setattr("app.services.email.send_course_enrollment_confirmation_email", fail_smtp)

    sig = _rzp_sig(odata["razorpay_order_id"], "pay_ef_1", "rzp_test_secret")
    ver = client.post(
        "/api/v1/payments/verify",
        headers=headers,
        json={
            "order_ref": odata["order_ref"],
            "razorpay_order_id": odata["razorpay_order_id"],
            "razorpay_payment_id": "pay_ef_1",
            "razorpay_signature": sig,
        },
    )
    assert ver.status_code == 200
    assert ver.json()["confirmation_email_sent"] is False

    # Enrollment MUST still be active despite SMTP failure
    enr = client.get("/api/v1/me/enrollments", headers=headers)
    assert any(i["slug"] == course.slug for i in enr.json()["items"])

    order_row = db.query(Order).filter(Order.order_ref == odata["order_ref"]).one()
    assert order_row.confirmation_email_error == "RuntimeError"
    assert order_row.confirmation_email_sent_at is None

    # Recover SMTP and retry confirmation email
    sent_emails = []
    monkeypatch.setattr(
        "app.services.email.send_course_enrollment_confirmation_email",
        lambda *a, **kw: sent_emails.append(a) or EmailResult(True),
    )
    resend = client.post(f"/api/v1/orders/{odata['order_ref']}/resend-confirmation", headers=headers)
    assert resend.status_code == 200
    assert resend.json()["sent"] is True
    assert len(sent_emails) == 1

    # Duplicate purchase of same course rejected
    dup = client.post("/api/v1/orders", headers=headers, json={"course_slugs": [course.slug]})
    assert dup.status_code == 422


def test_browser_closed_delayed_webhook_and_no_duplicate_email(client, db, make_user, auth_headers, monkeypatch):
    course = _make_course(db, slug="ef-wh-course", title="EF Webhook Course", price=2200)
    make_user("whbuyer.ef@example.com", role=ROLE_USER, password="BuyerPassword123")
    headers = auth_headers("whbuyer.ef@example.com", "BuyerPassword123")

    monkeypatch.setattr(settings, "RAZORPAY_KEY_ID", "rzp_test_key")
    monkeypatch.setattr(settings, "RAZORPAY_KEY_SECRET", "rzp_test_secret")
    monkeypatch.setattr(settings, "RAZORPAY_WEBHOOK_SECRET", "wh_sec_ef")
    monkeypatch.setattr(
        "app.api.v1.checkout.create_razorpay_order",
        lambda amount_inr, receipt, notes=None: {"id": f"order_rzp_{receipt}"},
    )

    sent_emails = []
    monkeypatch.setattr(
        "app.services.email.send_course_enrollment_confirmation_email",
        lambda *a, **kw: sent_emails.append(a) or EmailResult(True),
    )

    odata = client.post("/api/v1/orders", headers=headers, json={"course_slugs": [course.slug]}).json()

    payload = {
        "id": "evt_ef_1",
        "event": "payment.captured",
        "payload": {
            "payment": {
                "entity": {
                    "id": "pay_ef_wh_1",
                    "order_id": odata["razorpay_order_id"],
                    "amount": 220000,
                    "method": "card",
                    "notes": {"order_ref": odata["order_ref"]},
                }
            }
        },
    }
    raw = json.dumps(payload).encode("utf-8")
    sig = _wh_sig(raw, "wh_sec_ef")

    w1 = client.post("/api/v1/webhooks/razorpay", content=raw, headers={"x-razorpay-signature": sig})
    assert w1.status_code == 200
    assert w1.json()["status"] == "ok"

    w2 = client.post("/api/v1/webhooks/razorpay", content=raw, headers={"x-razorpay-signature": sig})
    assert w2.status_code == 200
    assert w2.json()["reason"] == "duplicate"

    # Exactly 1 enrollment and 1 confirmation email
    assert db.query(Enrollment).filter(Enrollment.course_id == course.id).count() == 1
    assert len(sent_emails) == 1
