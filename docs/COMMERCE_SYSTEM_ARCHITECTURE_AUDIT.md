# Commerce System Architecture Audit

**Date:** 2026-12-21  
**Repository:** Nitya CloudTech (`nitya-cloud-tech/` Next.js 16 + `backend/` FastAPI + SQLAlchemy MySQL/SQLite)

---

## 1. Actual Stack Discovered
- **Frontend:** Next.js 16 (App Router, React, TypeScript) in `nitya-cloud-tech/` (not Vue 3 + Vite).
- **Backend:** FastAPI (`backend/app/main.py`) with SQLAlchemy 2.x ORM (`backend/app/models/`).
- **Database:** MySQL 8 in production (`DATABASE_URL=mysql+pymysql://...`), SQLite (`test_app.db`) in automated pytest.

## 2. Core Commerce Database Tables
| Table | Model File | Purpose |
|---|---|---|
| `products` | `backend/app/models/billing.py` | `RESUME_BUILDER`, `INTERVIEW_COACH`, `COMBO` |
| `subscription_plans` | `backend/app/models/billing.py` | Admin-configured plans (`price_inr`, `promo_price_inr`, `validity_days`, limits) |
| `plan_products` | `backend/app/models/billing.py` | Many-to-many plan-to-product mapping |
| `subscriptions` | `backend/app/models/billing.py` | User plan entitlements (`status`, `source`, `current_period_end`, `razorpay_payment_id`) |
| `trials` | `backend/app/models/billing.py` | One-per-(user, product) trial tracking (`resumes_used`, `downloads_used`, `minutes_used`) |
| `usage_records` | `backend/app/models/billing.py` | Append-only usage/grant/revocation ledger |
| `usage_counters` | `backend/app/models/billing.py` | Monthly fast-read counters (`period_key`) |
| `product_policies` | `backend/app/models/entitlement.py` | `paid`, `free_trial`, `free_for_eligible`, `free_for_all`, `temporarily_free`, `disabled` |
| `entitlement_grants` | `backend/app/models/entitlement.py` | Admin-issued extra credits/minutes with expiry & revocation |
| `usage_reservations` | `backend/app/models/entitlement.py` | Two-phase idempotent reservation table |
| `courses` | `backend/app/models/catalog.py` | `price_inr`, `discounted_price_inr`, `is_free_override`, `validity_days`, `validity_months` |
| `orders` / `order_items` | `backend/app/models/commerce.py` | Server-computed price snapshots, coupon reference, status |
| `payments` | `backend/app/models/commerce.py` | `razorpay_order_id` (unique), `razorpay_payment_id` (unique), `razorpay_signature` |
| `webhook_events` | `backend/app/models/commerce.py` | Idempotent `event_id` deduplication & signature audit |
| `enrollments` | `backend/app/models/commerce.py` | Course access (`status`, `access_expires_at`, unique `order_item_id`) |
| `invoices` / `refunds` | `backend/app/models/commerce.py` | FY-numbered invoices (`NCT/YYYY-YY/NNNNNN`) & refund ledger |
| `coupons` / `coupon_redemptions` | `backend/app/models/content.py` | Discount rules, limits, and unique-per-order redemptions |

## 3. End-to-End Checkout & Fulfilment Flow
1. **Frontend:** `/courses/[slug]/purchase` or `/ai-interview-kit/purchase` calls `/api/user/proxy/orders/preview-coupon` → `/api/user/proxy/orders` → Razorpay Checkout (or `/complete-free` for Rs.0 orders) → `/api/user/proxy/payments/verify`.
2. **Backend:** `checkout.py` → `billing.py::create_pending_order()` computes `subtotal_inr`, `discount_inr`, `total_inr` strictly from DB models.
3. **Fulfilment:** `fulfil_order()` or `razorpay_webhook()` verifies HMAC-SHA256 signature, marks order `paid`, grants `Enrollment` / `Subscription`, issues `Invoice`, and atomically records `CouponRedemption`.

## 4. Legacy Path Warning
- `nitya-cloud-tech/src/app/recorded/[slug]/checkout/page.tsx` still calls Next.js `/api/create_order` and `/api/save_payment` using static `courseCatalog.ts` and `mysql2` (`recorded_registration`). It bypasses FastAPI `orders`, `enrollments`, `coupons`, and `validity_days`/`validity_months`. Recommended to migrate `/recorded/[slug]/checkout` onto `/courses/[slug]/purchase`.
