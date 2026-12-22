# Payment Integration Readiness

## 1. Live Razorpay Status
- **Status:** `BLOCKED BY MISSING CREDENTIALS` for live Razorpay API calls (`RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` are not configured in the environment; `create_razorpay_order` raises `ProviderUnavailable`).

## 2. Verified Payment & Webhook Controls
- **Signature Verification (`POST /api/v1/payments/verify`):** Invalid Razorpay HMAC signatures are rejected with `400 Bad Request` (`Signature verification failed for order ...`).
- **Webhook Verification (`POST /api/v1/webhooks/razorpay`):**
  - Rejects invalid `X-Razorpay-Signature` headers.
  - **Amount Tampering Protection (Fixed):** `_fulfil_from_webhook` in `app/api/v1/checkout.py` now checks `paid_paise < expected_paise` and raises `ValueError` if a webhook payload under-reports the paid amount.
  - **Duplicate Delivery Idempotency:** Replaying `payment.captured` or `order.paid` webhooks for an already-fulfilled order does not double-grant courses, seats, or plan credits.
  - **Refund Handling:** Full refund webhooks revoke associated subscriptions/enrollments (`test_order_paid_webhook_and_full_refund_revokes_subscription`).
- **Verification:** Covered by `tests/test_payments.py`, `tests/test_webhook.py`, `tests/test_commerce_audit_suite.py`, and `tests/test_full_platform_e2e_audit.py`.
