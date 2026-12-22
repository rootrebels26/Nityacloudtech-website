# Course Pricing, Payment, and Validity Audit

**Date:** 2026-12-22  
**Status:** VERIFIED / SIMULATED (Mock Razorpay) | BLOCKED (Live Razorpay Credentials Missing)

## 1. Pricing Controls
- Admin sets `price_inr`, `discounted_price_inr`, `is_free_override` (`/make-free`, `/restore-price`), `validity_months`, and `validity_days`.
- Backend `billing.py` computes `subtotal_inr`, `discount_inr`, and `total_inr` strictly from DB records and snapshots them on `Order` / `OrderItem`.

## 2. Calendar-Month Validity
- `add_calendar_months()` in `backend/app/services/periods.py` calculates `access_expires_at` from `order.paid_at` with month-end clamping (`22 Dec 2026 + 6m -> 22 Jun 2027`, `31 Aug 2026 + 6m -> 28 Feb 2027`).
- Existing `Enrollment.access_expires_at` snapshots are preserved when admins later change course validity.

## 3. Payment Simulation
- Paid courses verified with `MockRazorpayGateway` (real HMAC-SHA256 signature verification); free courses (`price_inr = 0` or `is_free_override = True` or 100% coupon) complete via `POST /api/v1/orders/{ref}/complete-free`.
- Live Razorpay verification remains **BLOCKED** without credentials.
