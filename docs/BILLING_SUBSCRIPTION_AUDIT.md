# Billing & Subscription Audit

## 1. Configured Plans & Products (Verified Against Database)

| Plan ID | Slug | Name | Price (INR) | Validity | Quotas | Included Products | Status |
|---|---|---|---|---|---|---|---|
| `1` | `resume-starter` | Resume Starter | ₹100.00 | 30 days | `resume_limit=30` | `RESUME_BUILDER` | `VERIFIED` |
| `2` | `interview-starter` | Interview Starter | ₹499.00 | 30 days | `interview_minutes=900` | `INTERVIEW_COACH` | `VERIFIED` |
| `3` | `career-pro` | Career Pro (Bundle) | ₹699.00 | 30 days | `resume_limit=50`, `interview_minutes=1200` | `RESUME_BUILDER`, `INTERVIEW_COACH`, `COMBO` | `VERIFIED` |

## 2. Course Purchase Inventory (Verified Against Database)

| Course ID | Slug | Type | Price (INR) | Validity | Status |
|---|---|---|---|---|---|
| `1` | `microsoft-fabric-data-engineer` | `live` | ₹20,500.00 | Lifetime | `VERIFIED` |
| `2` | `microsoft-fabric` | `recorded` | ₹11,000.00 | Lifetime | `VERIFIED` |
| `3` | `powerbi` | `recorded` | ₹9,999.00 | Lifetime | `VERIFIED` |
| `4` | `sql` | `recorded` | ₹6,999.00 | Lifetime | `VERIFIED` |
| `5` | `test c` | `recorded` | ₹2,000.00 | 30 days | `REQUIRES BUSINESS APPROVAL` (test record in dev DB) |

## 3. Payment & Razorpay Readiness
- **Mock Payment & Signature Verification:** `FIXED AND VERIFIED` (`test_payments.py`, `test_webhook.py`, `test_commerce_audit_suite.py`, `test_full_platform_e2e_audit.py`).
  - Failed/pending orders do not activate subscriptions or enrollments.
  - Invalid HMAC signatures return `400 Bad Request`.
  - Webhook `_fulfil_from_webhook` (`backend/app/api/v1/checkout.py`) rejects `paid_paise < expected_paise`.
  - Duplicate `payments/verify` and duplicate webhooks are idempotent.
  - Workshop `seats_available` decrement (`backend/app/services/billing.py`) is atomic (`UPDATE ... WHERE seats_available > 0`).
- **Live Razorpay API Integration:** `BLOCKED BY MISSING CREDENTIALS` (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` required in production `.env`).
