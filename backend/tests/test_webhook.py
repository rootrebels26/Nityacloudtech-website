"""Razorpay webhook: signature enforcement and idempotent delivery."""
from __future__ import annotations

import hashlib
import hmac
import json

import pytest
from sqlalchemy import select

from app.core.config import settings
from app.models.commerce import Enrollment, WebhookEvent


def _webhook_signature(body: bytes) -> str:
    return hmac.new(
        settings.RAZORPAY_WEBHOOK_SECRET.encode(), body, hashlib.sha256
    ).hexdigest()


@pytest.fixture()
def prepared_order(client, make_course, monkeypatch):
    """Factory so each test gets its own course, order and buyer."""
    monkeypatch.setattr(
        "app.api.v1.checkout.create_razorpay_order",
        lambda amount, receipt, notes=None: {
            "id": f"order_WH_{receipt}",
            "amount": int(amount * 100),
            "currency": "INR",
            "status": "created",
        },
    )

    def _make(slug: str, email: str):
        course = make_course(slug=slug, price="1200.00", discounted_price_inr=None)
        created = client.post(
            "/api/v1/orders",
            json={
                "course_slugs": [slug],
                "customer": {
                    "full_name": "Wh Buyer",
                    "email": email,
                    "phone": "+919000000000",
                },
            },
        )
        assert created.status_code == 201, created.text
        return created.json(), course

    return _make


def _payload(order_ref: str, gateway_order_id: str, payment_id: str, event_id: str) -> dict:
    return {
        "id": event_id,
        "event": "payment.captured",
        "payload": {
            "payment": {
                "entity": {
                    "id": payment_id,
                    "order_id": gateway_order_id,
                    "method": "upi",
                    "notes": {"order_ref": order_ref},
                }
            }
        },
    }


def test_webhook_without_valid_signature_is_rejected(client, prepared_order, db):
    order, course = prepared_order("webhook-bad-sig", "wh.bad@example.com")
    body = json.dumps(
        _payload(order["order_ref"], order["razorpay_order_id"], "pay_WH_BAD", "evt_bad_sig")
    ).encode()

    response = client.post(
        "/api/v1/webhooks/razorpay",
        content=body,
        headers={"content-type": "application/json", "x-razorpay-signature": "deadbeef"},
    )
    assert response.status_code == 200
    assert response.json()["status"] == "rejected"

    event = db.execute(
        select(WebhookEvent).where(WebhookEvent.event_id == "evt_bad_sig")
    ).scalar_one()
    assert event.signature_valid is False
    assert (
        db.execute(select(Enrollment).where(Enrollment.course_id == course.id)).scalars().all()
        == []
    )


def test_valid_webhook_fulfils_the_order(client, prepared_order, db):
    order, course = prepared_order("webhook-ok", "wh.ok@example.com")
    body = json.dumps(
        _payload(order["order_ref"], order["razorpay_order_id"], "pay_WH_OK", "evt_ok_1")
    ).encode()

    response = client.post(
        "/api/v1/webhooks/razorpay",
        content=body,
        headers={
            "content-type": "application/json",
            "x-razorpay-signature": _webhook_signature(body),
        },
    )
    assert response.status_code == 200
    assert response.json()["status"] == "ok"

    status = client.get(f"/api/v1/orders/{order['order_ref']}").json()
    assert status["status"] == "paid"
    assert len(
        db.execute(select(Enrollment).where(Enrollment.course_id == course.id)).scalars().all()
    ) == 1


def test_duplicate_webhook_delivery_is_ignored(client, prepared_order, db):
    order, course = prepared_order("webhook-dup", "wh.dup@example.com")
    body = json.dumps(
        _payload(order["order_ref"], order["razorpay_order_id"], "pay_WH_DUP", "evt_dup_1")
    ).encode()
    headers = {
        "content-type": "application/json",
        "x-razorpay-signature": _webhook_signature(body),
    }

    first = client.post("/api/v1/webhooks/razorpay", content=body, headers=headers)
    second = client.post("/api/v1/webhooks/razorpay", content=body, headers=headers)

    assert first.json()["status"] == "ok"
    assert second.json()["status"] == "ignored"
    assert second.json()["reason"] == "duplicate"
    assert len(
        db.execute(select(Enrollment).where(Enrollment.course_id == course.id)).scalars().all()
    ) == 1
