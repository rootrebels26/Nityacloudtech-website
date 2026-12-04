"""Razorpay order creation, signature verification and exactly-once fulfilment."""
from __future__ import annotations

import hashlib
import hmac

import pytest
from sqlalchemy import select

from app.core.config import settings
from app.models.catalog import Course
from app.models.commerce import Enrollment, Order, WhatsAppAccess


def _sign(order_id: str, payment_id: str) -> str:
    return hmac.new(
        settings.RAZORPAY_KEY_SECRET.encode(),
        f"{order_id}|{payment_id}".encode(),
        hashlib.sha256,
    ).hexdigest()


@pytest.fixture()
def mock_gateway(monkeypatch):
    """Never touch the real Razorpay API in tests."""
    monkeypatch.setattr(
        "app.api.v1.checkout.create_razorpay_order",
        lambda amount, receipt, notes=None: {
            "id": f"order_TEST_{receipt}",
            "amount": int(amount * 100),
            "currency": "INR",
            "status": "created",
        },
    )


GUEST = {
    "full_name": "Guest Buyer",
    "email": "guest.buyer@example.com",
    "phone": "+919876543210",
    "college": "Demo College",
}


def test_server_computes_the_price_and_ignores_client_amount(
    client, make_course, mock_gateway
):
    make_course(slug="price-check-course", price="5000.00", discounted_price_inr=None)

    response = client.post(
        "/api/v1/orders",
        json={
            "course_slugs": ["price-check-course"],
            "amount": 1,  # hostile client value; must be ignored
            "customer": {**GUEST, "email": "price.guest@example.com"},
        },
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["amount"] == 500000  # 5000 INR in paise, from the database
    assert body["order_ref"].startswith("NCT-")


def test_guest_checkout_requires_customer_details(client, make_course, mock_gateway):
    make_course(slug="needs-details-course")
    response = client.post("/api/v1/orders", json={"course_slugs": ["needs-details-course"]})
    assert response.status_code == 422


def test_guest_cannot_buy_a_plan(client, make_plan, mock_gateway):
    make_plan(slug="guest-plan")
    response = client.post("/api/v1/orders", json={"plan_slug": "guest-plan"})
    assert response.status_code == 422
    assert "sign in" in response.json()["error"]["message"].lower()


def test_valid_signature_grants_enrollment_and_whatsapp_link(
    client, db, make_course, mock_gateway
):
    make_course(slug="purchase-course", price="2000.00", discounted_price_inr=None)

    created = client.post(
        "/api/v1/orders",
        json={
            "course_slugs": ["purchase-course"],
            "customer": {**GUEST, "email": "buyer1@example.com"},
        },
    )
    assert created.status_code == 201, created.text
    order_ref = created.json()["order_ref"]
    gateway_order_id = created.json()["razorpay_order_id"]
    payment_id = "pay_TEST_0001"

    verified = client.post(
        "/api/v1/payments/verify",
        json={
            "order_ref": order_ref,
            "razorpay_order_id": gateway_order_id,
            "razorpay_payment_id": payment_id,
            "razorpay_signature": _sign(gateway_order_id, payment_id),
        },
    )
    assert verified.status_code == 200, verified.text
    body = verified.json()
    assert body["status"] == "paid"
    assert body["whatsapp_links"], "verified buyer must receive the group link"
    assert body["whatsapp_links"][0]["url"].startswith("https://chat.whatsapp.com/")

    # Scope the assertion to this purchase: the suite shares one database, so a
    # global count would depend on test order.
    course = db.execute(
        select(Course).where(Course.slug == "purchase-course")
    ).scalar_one()
    enrollments = db.execute(
        select(Enrollment).where(Enrollment.course_id == course.id)
    ).scalars().all()
    assert len(enrollments) == 1
    assert enrollments[0].whatsapp_access_granted_at is not None

    stored = db.execute(
        select(WhatsAppAccess).where(WhatsAppAccess.enrollment_id == enrollments[0].id)
    ).scalar_one()
    assert "SECRET-GROUP" not in (stored.link_ciphertext or "")  # encrypted at rest


def test_invalid_signature_is_rejected_and_grants_nothing(
    client, db, make_course, mock_gateway
):
    course = make_course(slug="forged-course", price="1500.00", discounted_price_inr=None)

    created = client.post(
        "/api/v1/orders",
        json={
            "course_slugs": ["forged-course"],
            "customer": {**GUEST, "email": "attacker@example.com"},
        },
    )
    order_ref = created.json()["order_ref"]
    gateway_order_id = created.json()["razorpay_order_id"]

    forged = client.post(
        "/api/v1/payments/verify",
        json={
            "order_ref": order_ref,
            "razorpay_order_id": gateway_order_id,
            "razorpay_payment_id": "pay_FORGED",
            "razorpay_signature": "0" * 64,
        },
    )
    assert forged.status_code == 400
    assert forged.json()["error"]["code"] == "PAYMENT_NOT_VERIFIED"

    assert (
        db.execute(select(Enrollment).where(Enrollment.course_id == course.id)).scalars().all()
        == []
    )
    order = db.execute(select(Order).where(Order.order_ref == order_ref)).scalar_one()
    assert order.status == "pending"


def test_replaying_verify_does_not_duplicate_the_enrollment(
    client, db, make_course, mock_gateway
):
    course = make_course(slug="replay-course", price="900.00", discounted_price_inr=None)

    created = client.post(
        "/api/v1/orders",
        json={
            "course_slugs": ["replay-course"],
            "customer": {**GUEST, "email": "replay@example.com"},
        },
    )
    order_ref = created.json()["order_ref"]
    gateway_order_id = created.json()["razorpay_order_id"]
    payment_id = "pay_TEST_REPLAY"
    payload = {
        "order_ref": order_ref,
        "razorpay_order_id": gateway_order_id,
        "razorpay_payment_id": payment_id,
        "razorpay_signature": _sign(gateway_order_id, payment_id),
    }

    first = client.post("/api/v1/payments/verify", json=payload)
    second = client.post("/api/v1/payments/verify", json=payload)

    assert first.status_code == 200
    assert second.status_code == 200
    rows = db.execute(
        select(Enrollment).where(Enrollment.course_id == course.id)
    ).scalars().all()
    assert len(rows) == 1


def test_order_status_never_releases_the_group_link(client, make_course, mock_gateway):
    make_course(slug="status-course", price="700.00", discounted_price_inr=None)
    created = client.post(
        "/api/v1/orders",
        json={
            "course_slugs": ["status-course"],
            "customer": {**GUEST, "email": "status@example.com"},
        },
    )
    order_ref = created.json()["order_ref"]

    status = client.get(f"/api/v1/orders/{order_ref}")
    assert status.status_code == 200
    body = status.json()
    assert body["status"] == "pending"
    assert "whatsapp" not in str(body).lower()


def test_unknown_order_reference_is_not_confirmed(client):
    response = client.get("/api/v1/orders/NCT-00000000-000000")
    assert response.status_code == 200
    assert response.json() == {"found": False}