# Security Audit — Nitya CloudTech Platform

| Control | Implementation | Verification | Status |
|---|---|---|---|
| RBAC Enforcement | Backend role checks on `/api/v1/admin/*` and `/api/v1/instructor/*` | `test_rbac.py`, `test_production_security_audit.py` | `VERIFIED` |
| Cross-User & Batch/Chat Isolation | Ownership checks on orders, invoices, courses, resumes, interviews, batch chats | `test_batches_lms_and_chat_security.py`, `test_commerce_audit_suite.py`, `test_full_platform_e2e_audit.py` | `VERIFIED` |
| Security Headers & HSTS | `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, HSTS in prod | `test_production_security_audit.py` | `VERIFIED` |
| Webhook Amount & Signature Validation | HMAC check + `paid_paise < expected_paise` check in `_fulfil_from_webhook` | `test_webhook.py`, `test_full_platform_e2e_audit.py` | `FIXED AND VERIFIED` |
| Workshop Seat Concurrency | Atomic `UPDATE ... WHERE seats_available > 0` in `_grant_course_entitlements` | `test_full_platform_e2e_audit.py`, `test_admin_lms_management_audit.py` | `FIXED AND VERIFIED` |
| OTP & Reset Token Security | CSPRNG, keyed HMAC/digest storage, atomic single-use, SMTP failure preservation | `test_auth.py`, `next build` | `FIXED AND VERIFIED` |
| Production Secret Enforcement | `lifespan` raises `RuntimeError` if `APP_ENV=production` has weak/missing secrets | `test_production_security_audit.py` | `VERIFIED` |
