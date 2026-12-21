# Payment Simulation and Razorpay Readiness

**Date:** 2026-12-21  
**Status:** SIMULATED (Mock Gateway Verified) | BLOCKED (Live Razorpay Credentials Not Provided)

## 1. Mock Payment Gateway (`backend/app/services/mock_payment_gateway.py`)
- `MockRazorpayGateway` is restricted to non-production (`if settings.is_production: raise RuntimeError(...)`).
- Uses real HMAC-SHA256 signatures with `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` so `fulfil_order()` and `razorpay_webhook()` execute genuine verification, idempotency, and DB side effects.

## 2. Simulated Scenarios Verified
- Successful payment & signature verification (`test_payments.py`, `test_commerce_audit_suite.py`)
- Invalid signature rejected & payment marked `failed` (`test_payments.py`, `test_webhook.py`)
- Duplicate payment callback & duplicate `payment_id` reuse rejected (`test_payments.py`)
- `payment.captured` webhook & `order.paid` webhook (fixed in `checkout.py`)
- Duplicate webhook delivery ignored idempotently (`test_webhook.py`)
- Free Rs.0 catalog item & 100%-coupon free checkout (`test_commerce_audit_suite.py`)
- Full & partial refund + access revocation (`admin_erp.py`, `test_commerce_audit_suite.py`)

## 3. Future Razorpay Production Setup Checklist
1. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in `/opt/nitya/.env` (`chmod 600`).
2. Set `NEXT_PUBLIC_RAZORPAY_KEY_ID` in `nitya-cloud-tech/.env.production`.
3. Configure Razorpay Dashboard Webhook URL to `https://yourdomain.com/api/v1/webhooks/razorpay` with events `payment.captured` and `order.paid`.
4. Run one ₹1 authorized test-mode transaction before opening live traffic.
