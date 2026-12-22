# API Endpoint Audit

## 1. Discovery Summary
- **Total FastAPI Routes:** `242` registered routes (`app.main.app.routes`).
- **Next.js App & API Routes:** `67` static/dynamic pages and API routes compiled via `next build`.

## 2. Endpoint Verification Matrix

| Method | Route Group | Role | Auth & Authz | Business Outcome & Test Evidence | Status |
|---|---|---|---|---|---|
| `GET` | `/api/v1/health`, `/api/v1/health/ready` | Public | None | Liveness + DB/config readiness (`test_health.py`) | `VERIFIED` |
| `POST` | `/api/v1/auth/register`, `/login`, `/refresh`, `/logout`, `/forgot-password`, `/reset-password` | Public / User | JWT + `AuthThrottle` | Account lifecycle, SMTP failure `503`, token expiry/single-use (`test_auth.py`) | `FIXED AND VERIFIED` |
| `GET` | `/api/v1/public/plans`, `/courses`, `/courses/{slug}`, `/syllabus`, `/products` | Public | None | Live DB catalog & pricing (`test_public_config.py`, browser QA) | `VERIFIED` |
| `POST` | `/api/v1/public/chat` | Public | `AuthThrottle` | DB-grounded catalog assistant, injection guard (`public.py`, browser QA) | `FIXED AND VERIFIED` |
| `POST` | `/api/v1/orders`, `/orders/{ref}/complete-free`, `/payments/verify`, `/webhooks/razorpay` | Student / Guest / Razorpay | JWT + HMAC | Mock Razorpay verification, amount tampering check, idempotency (`test_payments.py`, `test_webhook.py`, `test_commerce_audit_suite.py`, `test_full_platform_e2e_audit.py`) | `FIXED AND VERIFIED` |
| `GET/POST` | `/api/v1/me/*` | Student | JWT (`ROLE_USER`) | Courses, expired course `403`, entitlements, invoices (`test_student.py`, `test_full_platform_e2e_audit.py`) | `VERIFIED` |
| `GET/POST` | `/api/v1/resumes/*`, `/resume-studio/*`, `/interviews/*` | Student | JWT + Entitlements | Quota deduction, exhaustion blocking (`test_quota.py`, `test_resume_entitlement_and_e2e_audit.py`, `test_entitlements_and_admin_unlimited.py`) | `VERIFIED` |
| `GET/POST/PATCH` | `/api/v1/admin/*`, `/instructor/*`, `/lms/*`, `/chat-rooms/*` | Admin / Instructor / Student | RBAC + Ownership | `403` for unauthorized roles, batch/chat isolation (`test_rbac.py`, `test_admin_lms_management_audit.py`, `test_batches_lms_and_chat_security.py`) | `VERIFIED` |
| `POST` | `/api/recorded/send_otp`, `/api/recorded/verify_otp` | Recorded Buyer | IP Rate Limit + Purchase Check | CSPRNG OTP, atomic `verified=0` update (`tsc --noEmit` + `next build`) | `FIXED AND VERIFIED` |
