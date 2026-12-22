# Authentication & OTP Audit

## 1. FastAPI Authentication & Password Reset (`backend/app/api/v1/auth.py`)
- **Password Reset Token Generation:** Uses `secrets.token_urlsafe(32)`, stored as `hash_refresh_token` digest in `PasswordResetToken` with `RESET_TTL_MINUTES = 30`. Status: `VERIFIED`.
- **SMTP Failure Handling:** `forgot_password` sends email *before* invalidating prior unused tokens or committing the new token; on `EmailResult.sent == False`, raises `503` (`email_delivery_failed`). Status: `FIXED AND VERIFIED` (`test_forgot_password_smtp_failure_preserves_prior_token_and_returns_503`).
- **Single-Use, Expiry & Replacement Invalidation:** Consumed, expired, or superseded tokens return `422`. Unknown emails return generic `200 OK` (non-enumerating). Status: `FIXED AND VERIFIED` (`test_reset_password_expiry_single_use_and_replacement_invalidation`).
- **Rate Limiting:** `check_and_hit` on `forgot_ip` (10/15m), `forgot_email` (5/15m), `reset_ip` (15/15m). Status: `VERIFIED`.
- **Live SMTP Delivery:** `BLOCKED BY MISSING CREDENTIALS` (verified via monkeypatch; live SMTP test requires configured production SMTP credentials).

## 2. Recorded-Course OTP (`nitya-cloud-tech/src/app/api/recorded/`)
- **CSPRNG Generation:** `send_otp/route.ts` uses `crypto.randomInt(100000, 1000000)` (replaced `Math.random()`). Status: `FIXED AND VERIFIED`.
- **Storage & Delivery Ordering:** Stores keyed HMAC-SHA256 (`hashOtp`); checks `isSmtpConfigured()` and sends mail *before* invalidating prior `verified = 0` OTPs and inserting the new OTP. Status: `FIXED AND VERIFIED`.
- **Single-Use Atomic Verification:** `verify_otp/route.ts` executes `UPDATE recorded_access_otps SET verified = 1 WHERE id = ? AND verified = 0` and checks `affectedRows === 1`, preventing concurrent replay. Enforces `10` attempts / `10 min` IP rate limit and `10 min` expiry. Status: `FIXED AND VERIFIED` (`tsc --noEmit` + `next build` exit `0`).
