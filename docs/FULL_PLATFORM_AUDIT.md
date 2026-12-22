# Full Platform Audit — Nitya CloudTech

## 1. Architecture Overview
- **Frontend:** Next.js 16 (`nitya-cloud-tech/src/`), TypeScript (`npx tsc --noEmit` exits `0`).
- **Backend:** FastAPI (`backend/app/`), SQLAlchemy ORM, Alembic migrations, `242` registered HTTP/WebSocket routes.
- **Database:** SQLite in local dev/test (`nitya.db`), MySQL-compatible schema for production.
- **Payment Gateway:** Razorpay integration (`app/services/billing.py`, `app/api/v1/checkout.py`). Live Razorpay API calls are `BLOCKED BY MISSING CREDENTIALS` (`RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` not configured for live mode); HMAC verification and webhook processing were verified using test secrets and mocked order creation.

## 2. Commercial Areas Audited
1. **AI Resume Builder:** Plans, quota/credit enforcement, atomic deductions, admin-granted entitlements, PDF/DOCX export & extraction protection.
2. **AI Interview Coach:** Minute-based plans (`interview_minutes`), session metering, proctoring/camera lifecycle, quota exhaustion blocking.
3. **Combo Plans:** `career-pro` bundle activating both `RESUME_BUILDER` and `INTERVIEW_COACH` entitlements in a single atomic transaction.
4. **LMS Courses:** `self_paced`, `recorded`, `workshop` (atomic `seats_available` decrement), and `live` courses, `validity_days` / `access_expires_at` enforcement, syllabus PDFs, and coupons.

## 3. Defects Found & Fixed During Audit
| Severity | Component | Finding | Fix Applied |
|---|---|---|---|
| High | `backend/app/services/billing.py` | Non-atomic workshop `seats_available` decrement in `_grant_course_entitlements` could oversell seats under concurrency | Replaced with atomic conditional `UPDATE ... WHERE seats_available > 0` raising `Conflict` if `rowcount == 0` |
| High | `backend/app/api/v1/checkout.py` | `_fulfil_from_webhook` did not verify paid `amount` in paise against `order.final_amount_inr` | Added strict `paid_paise < expected_paise` check raising `ValueError` |
| Medium | `nitya-cloud-tech/src/app/pricing/page.tsx` | Empty-plans fallback linked to removed `/programs/live` route | Updated link to `/courses` |

## 4. Test Execution Summary
- `tests/test_full_platform_e2e_audit.py`: **2/2 passed**
- Core 8 regression suites (`test_payments.py`, `test_webhook.py`, `test_quota.py`, `test_entitlements_and_admin_unlimited.py`, `test_student.py`, `test_batches_lms_and_chat_security.py`, `test_rbac.py`, `test_production_security_audit.py`): **40/40 passed**
- `tests/test_admin_lms_management_audit.py` + `tests/test_commerce_audit_suite.py`: **16/16 passed** (note: when all 12 files run in a single pytest process sharing `testclient` IP, the in-memory `POST /api/v1/orders` rate limiter triggers `429 Too Many Requests` on later suites; running separately passes `16/16`)
- Frontend TypeScript check (`npx tsc --noEmit`): **0 errors**
