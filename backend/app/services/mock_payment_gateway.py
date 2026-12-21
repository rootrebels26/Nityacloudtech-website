"""Safe Mock Razorpay Gateway Adapter for test/dev environments without live credentials.

SECURITY: Never enabled in production (`settings.is_production`). Uses real HMAC-SHA256
signatures with the configured test secrets so `fulfil_order` and `razorpay_webhook`
execute their genuine verification and idempotency logic.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import secrets
from decimal import Decimal
from typing import Optional

from app.core.config import settings


class MockRazorpayGateway:
    """In-memory mock Razorpay adapter for non-production end-to-end testing."""

    def __init__(self, key_secret: Optional[str] = None, webhook_secret: Optional[str] = None):
        if settings.is_production:
            raise RuntimeError("MockRazorpayGateway cannot be instantiated in production.")
        self.key_secret = key_secret or settings.RAZORPAY_KEY_SECRET or "rzp_test_secret"
        self.webhook_secret = (
            webhook_secret or settings.RAZORPAY_WEBHOOK_SECRET or "rzp_test_webhook_secret"
        )
        self.orders: dict[str, dict] = {}
        self.refunds: dict[str, dict] = {}

    def create_order(self, amount_inr: Decimal, receipt: str, notes: Optional[dict] = None) -> dict:
        gw_id = f"order_MOCK_{receipt}_{secrets.token_hex(3)}"
        record = {
            "id": gw_id,
            "entity": "order",
            "amount": int(round(float(amount_inr) * 100)),
            "currency": "INR",
            "receipt": receipt,
            "status": "created",
            "notes": notes or {},
        }
        self.orders[gw_id] = record
        return record

    def sign_payment(self, razorpay_order_id: str, razorpay_payment_id: str) -> str:
        return hmac.new(
            self.key_secret.encode("utf-8"),
            f"{razorpay_order_id}|{razorpay_payment_id}".encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()

    def build_webhook(
        self,
        *,
        event_type: str,
        order_ref: str,
        razorpay_order_id: str,
        razorpay_payment_id: Optional[str] = None,
        event_id: Optional[str] = None,
        method: str = "upi",
    ) -> tuple[bytes, str]:
        eid = event_id or f"evt_MOCK_{secrets.token_hex(6)}"
        pid = razorpay_payment_id or f"pay_MOCK_{secrets.token_hex(6)}"
        if event_type == "order.paid":
            payload = {
                "id": eid,
                "event": "order.paid",
                "payload": {
                    "order": {
                        "entity": {
                            "id": razorpay_order_id,
                            "status": "paid",
                            "notes": {"order_ref": order_ref},
                        }
                    }
                },
            }
        else:
            payload = {
                "id": eid,
                "event": event_type,
                "payload": {
                    "payment": {
                        "entity": {
                            "id": pid,
                            "order_id": razorpay_order_id,
                            "method": method,
                            "notes": {"order_ref": order_ref},
                        }
                    }
                },
            }
        raw = json.dumps(payload).encode("utf-8")
        sig = hmac.new(
            self.webhook_secret.encode("utf-8"), raw, hashlib.sha256
        ).hexdigest()
        return raw, sig
