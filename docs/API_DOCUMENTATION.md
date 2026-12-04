# API_DOCUMENTATION.md

Two sections: **A. what exists today** (audited, so you know exactly what breaks and why) and **B. the target FastAPI contract** to be built in Phases 3–12.

---

# A. Existing API (Next.js Route Handlers) — as-built

Base: same origin as the website. No versioning. No OpenAPI. No auth middleware.

### A1. `POST /api/create_order`
```jsonc
// request
{ "amount": 20000 }
// response 200
{ "id": "order_...", "entity": "order", "amount": 2000000, "currency": "INR", "status": "created", ... }
```
* **SEC-02:** `amount` is trusted from the browser; the server never recomputes it from the course.
* Errors: `500 { error: "<raw Razorpay message>" }` — internal detail leak.
* Calls: `programs/live/[slug]/apply`, `recorded/[slug]/checkout`, `workshops/[slug]/register`.

### A2. `POST /api/save_payment` — **the fulfilment endpoint**
```jsonc
// request (all fields required)
{
  "name": "...", "email": "...", "phone": "...", "college": "...",
  "courseSlug": "...", "courseTitle": "...",
  "paymentId": "...", "orderId": "...", "type": "live|recorded|workshop",
  "whatsappLink": "...", "zoomMeetingLink": "...", "amount": 0
}
// response
{ "success": true, "message": "Enrollment saved and email sent successfully" }
```
* **SEC-01:** no `razorpay_signature` is accepted, sent, or verified.
* **SEC-07:** `whatsappLink` arrives **from the browser** and is echoed into the confirmation email.
* Side effects: INSERT into `recorded_registration` with `paymentStatus='paid'`, PDF generation, Gmail send, attachment.
* **No idempotency:** a second call duplicates the row and re-sends the email.
* `/workshops/[slug]/register` calls it **without any payment** for `fees: 0` workshops.

### A3. `POST /api/verify_coupon`
`{ code, workshopSlug } → { valid, message }` — reads MySQL `coupons (code, workshop_slug, is_active, expiry_date)`.
Not called by any checkout; real discounts come from `PROGRAM_COUPONS` inside the apply page.

### A4. `POST /api/registers`
`{ name, email, phone, workshop, amount } → { success }` — INSERT `workshop_registrations`. Leaks `error.message` (SEC-09).

### A5. `POST /api/meta-register`
`{ fullName, email, phone, college, qualification, currentYear, course } → { success, message }` — INSERT `metastudent_leads`.

### A6. `POST /api/contact`
`{ name, email, phone, subject, program?, career?, message } → { success }` — INSERT `contact` with `status='New'`, `source='Website Contact Form'`.

### A7. `POST /api/save_reviews`
`{ name, role, message, rating, slug } → { success }` — INSERT `testimonials`, **unmoderated**, leaks SQL errors (SEC-12).

### A8. `GET /api/live-enrollments`
`→ { success, names[20], total, todayTotal, recentTotal }` for `courseSlug='microsoft-fabric-data-engineer'`, `type='live'`, `paymentStatus='success'`.
⚠️ Note: writes use `'paid'`, this read uses `'success'` — a **data/behaviour inconsistency** in the current code.

### A9. `POST /api/recorded/check_access`
`{ email, courseSlug } → { success, hasAccess } | 403`. Requires `type='recorded'`, `paymentStatus='paid'`.

### A10. `POST /api/recorded/send_otp`
`{ email, courseSlug } → { success }` after verifying a paid recorded purchase. Inserts a **plaintext** OTP valid 10 min, emails it. **No rate limit** (SEC-08).

### A11. `POST /api/recorded/verify_otp`
`{ email, courseSlug, otp } → { success } | 401`. Marks `verified=1`. No attempt counter.

### A12. `POST /api/recorded/video_access`
`{ email, courseSlug, videoId } → { success, otp, playbackInfo }` — proxies VdoCipher `POST /videos/{id}/otp` with `ttl: 300`.
**SEC-04:** the row check omits `paymentStatus`.

### A13. `POST /api/chatbot-ai`
`{ question, selectedInterest? } → { success, answer }` — Gemini `gemini-2.5-flash` with a hardcoded system prompt containing course fees (⚠️ fee drift risk: prompt says ₹15,000, `programData.ts` says ₹20,000).

### A14. `POST /api/admin/login`
`{ password } → { success } | 401`. `password !== process.env.ADMIN_PASSWORD`. Sets `nitya_admin_auth=true` (`httpOnly`, `secure` in prod, `sameSite=strict`, 24 h). Plaintext compare, no throttling (SEC-05).

### A15. `POST /api/admin/logout`
Clears the cookie.

### A16. `GET|PATCH /api/admin/chatbot-leads`
Guard: `req.headers.cookie.includes("nitya_admin_auth=true")` (**SEC-03**).
GET → `{ success, leads[], stats{totalLeads,newLeads,contactedLeads,followUpLeads,convertedLeads,notInterestedLeads} }`.
PATCH `{ id, status, notes }` → `{ success }`.

### A17. `GET /api/test-pdf`
Returns a sample enrollment PDF. Debug artefact (SEC-11).

### A18. External dependency (not in this repo)
`POST ${NEXT_PUBLIC_API_URL}/intern_free.php`, `/submitfreelance.php`, `/submitfreelance_premium.php` — careers forms (`multipart/form-data`).

---

# B. Target API — FastAPI core (`/api/v1`)

Auto-documented at `/docs` (OpenAPI 3.1) and `/redoc`.
**Auth:** `Authorization: Bearer <access_jwt>` (15 min) + `nct_refresh` httpOnly cookie (30 d, rotating).
**Errors:** `{ "error": { "code": "QUOTA_EXCEEDED", "message": "...", "details": {...} } }` — never raw exceptions.

| Code | HTTP | Meaning |
| --- | --- | --- |
| `VALIDATION_ERROR` | 422 | Pydantic failure |
| `UNAUTHENTICATED` | 401 | missing/expired token |
| `FORBIDDEN` | 403 | wrong role/permission |
| `NOT_FOUND` | 404 | |
| `CONFLICT` | 409 | duplicate (email, replayed webhook) |
| `PAYMENT_NOT_VERIFIED` | 400 | signature mismatch |
| `QUOTA_EXCEEDED` | 402 | returns `remaining`, `plan`, `upgrade_url` |
| `RATE_LIMITED` | 429 | returns `retry_after` |
| `PROVIDER_UNAVAILABLE` | 503 | AI/upstream failure after retries |

## B1. Health & public config
| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | – | liveness |
| GET | `/health/ready` | – | DB + config readiness |
| GET | `/public/config` | – | brand, contact, social, maintenance flag, enabled products |
| GET | `/public/plans` | – | **pricing from DB** (price, promo, limits, features, trial) |
| GET | `/public/courses`, `/public/courses/{slug}` | – | catalogue — no private fields, **no WhatsApp links** |
| GET | `/public/popups?path=` | – | active popups only |
| GET | `/public/announcements` | – | active announcements |

## B2. Auth
| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/auth/register` | create `USER`; 409 on duplicate email |
| POST | `/auth/login` | throttled; access token + refresh cookie |
| POST | `/auth/refresh` | rotation + family revocation on reuse |
| POST | `/auth/logout` | revoke family |
| GET | `/auth/me` | profile + role + permissions |
| POST | `/auth/forgot-password`, `/auth/reset-password` | only if email configured |
| PATCH | `/users/me` | update profile |
| POST | `/users/me/change-password` | requires current password |

## B3. Subscriptions, trials, usage
| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/me/subscription` | user | active plan, period, status |
| GET | `/me/usage` | user | `{ resumes_used, resumes_limit, minutes_used, minutes_limit, period, resets_on }` |
| POST | `/me/trial` | user | start trial once per product (409 if used) |
| POST | `/me/subscribe` | user | create order for a plan → Razorpay |
| GET | `/me/billing` | user | invoices + payments |
| GET | `/me/invoices/{id}/pdf` | owner | invoice download |

## B4. AI — Resume Builder
| Method | Path | Quota |
| --- | --- | --- |
| GET/POST | `/resumes`, `/resumes/{id}` | – |
| POST | `/resumes/{id}/duplicate`, DELETE `/resumes/{id}` | – |
| POST | `/resumes/upload` (PDF/DOCX) | parse only |
| POST | `/resumes/{id}/generate` | **−1 resume** |
| POST | `/resumes/{id}/optimize` | −1 |
| POST | `/resumes/{id}/ats-score`, `/jd-match` | – |
| GET | `/resumes/{id}/pdf`, `/docx` | – |
| GET | `/templates` | – |

## B5. AI — Interview Coach
| Method | Path | Quota |
| --- | --- | --- |
| POST | `/interviews` (role, company, JD, level, difficulty, duration) | checks remaining minutes |
| POST | `/interviews/{id}/answer` | accumulates **measured** minutes |
| POST | `/interviews/{id}/finish` | closes session, bills minutes |
| GET | `/interviews`, `/interviews/{id}`, `/interviews/{id}/report` | – |

> Minutes are measured server-side from `started_at` → `finished_at` (capped by the requested duration) and cross-checked per turn. The client can never submit usage.

## B6. Courses & guest checkout
| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/orders` | optional | `{ items:[{course_slug}], coupon_code?, customer:{name,email,phone,college}? }` → **server-computed** totals + Razorpay order + `order_ref` |
| POST | `/payments/verify` | optional | `{ order_ref, razorpay_order_id, razorpay_payment_id, razorpay_signature }` → HMAC verify → fulfil |
| POST | `/webhooks/razorpay` | signature | raw body; idempotent by `event_id` |
| GET | `/orders/{order_ref}` | optional | status page data |
| POST | `/guest/lookup` | – | `{ email }` → sends a one-time access link (returns nothing before verification) |
| GET | `/guest/enrollments?token=` | token | purchased courses + **WhatsApp link only for verified enrollments** |
| GET | `/courses/{slug}/materials/{id}` | entitlement | streams a private PDF (403 otherwise) |

## B7. Admin (`ADMIN`/`SUPER_ADMIN`, permission-checked, fully audit-logged)
| Group | Endpoints |
| --- | --- |
| Overview | `GET /admin/overview` — revenue today/month, orders, users, active subs, failed payments, refunds, recent transactions |
| Plans | `GET/POST/PATCH/DELETE /admin/plans`, `/admin/plans/{id}/archive`, `/admin/products/{code}` (enable/disable, free/paid) |
| Trials | `GET/PATCH /admin/trials/config` |
| Coupons | `GET/POST/PATCH/DELETE /admin/coupons` |
| Courses | `GET/POST/PATCH/DELETE /admin/courses`, `/publish`, `/batches`, `/materials` (upload), `/videos` |
| Enrollments | `GET /admin/enrollments`, `POST /admin/enrollments/{id}/whatsapp`, `POST /admin/enrollments/{id}/revoke` |
| Orders | `GET /admin/orders`, `GET /admin/orders/{ref}`, `POST /admin/orders/{ref}/refund`, `GET /admin/orders/export.csv` |
| Popups | `GET/POST/PATCH/DELETE /admin/popups`, `/admin/announcements` |
| Analytics | `GET /admin/analytics/revenue?range=`, `/sales`, `/products`, `/users`, `/forecast` |
| Users | `GET /admin/users`, `PATCH /admin/users/{id}`, `POST /admin/users/{id}/grant-plan` |
| Settings | `GET/PATCH /admin/settings`, `/admin/settings/test-email`, `/admin/settings/ai` |
| Audit | `GET /admin/activity` |

## B8. Contracts the Next.js site consumes
1. `GET /api/v1/public/plans` → pricing page (no hardcoded prices anywhere).
2. `GET /api/v1/public/courses` → `/programs`, `/recorded`, `/workshops` (identical slugs).
3. `POST /api/v1/orders` + `POST /api/v1/payments/verify` → replaces the unverified `/api/save_payment` **without changing the three checkout UIs**, because the BFF route keeps its existing request/response shape.
4. `GET /api/v1/me/usage` → dashboard quota widgets.

## B9. Backward-compatibility guarantees
| Legacy endpoint | After Phase 7 |
| --- | --- |
| `POST /api/create_order` | Kept, but price is recomputed server-side and the client `amount` is ignored (logged when mismatched) |
| `POST /api/save_payment` | Kept as a thin BFF: verifies the signature via `/payments/verify`, then dual-writes. Requests without a valid signature get `400` |
| `GET /api/admin/chatbot-leads` | Replaced by `/admin/leads`; legacy path returns 401 unless a valid admin session cookie is present |
| `GET /api/test-pdf` | Removed (needs G4 approval) |

---

## B10. Security controls enforced at the API layer (not in the browser)

| Control | Implementation |
| --- | --- |
| Price authority | `services/billing.compute_totals()` — the only place a price is calculated |
| Payment verification | HMAC-SHA256 of `order_id|payment_id` with `RAZORPAY_KEY_SECRET`, constant-time compare |
| Webhook verification | `X-Razorpay-Signature` over the **raw** body with `RAZORPAY_WEBHOOK_SECRET`; rejected events are still stored with `signature_valid=0` |
| Idempotency | `webhook_events.event_id`, `payments.razorpay_payment_id`, `enrollments.order_item_id` unique keys |
| Quota | counter row + `SELECT … FOR UPDATE`, ledger insert in the same transaction |
| RBAC | FastAPI dependency chain `require_permission("plans.write")` on every admin route |
| Rate limit | `auth_throttle` + Redis optional; `scope`-based |
| Upload safety | extension **and** magic-byte checks, size cap, private storage, streamed download |
| Auditing | every admin mutation writes `admin_activity_logs` with before/after JSON |


---

## 13. Topic-wise classes, Drive resources and course chat (Session 2)

All endpoints below are mounted under `/api/v1`. The student proxy
(`/api/user/proxy/*`) and the admin proxy (`/api/admin/proxy/*`) forward any
path, so the browser never holds an access token.

### 13.1 Classes (instructor / admin)

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/admin/courses/{course_id}/classes` | Includes each class's resources |
| `POST` | `/admin/courses/{course_id}/classes` | `title`, `starts_at`, `duration_minutes`, `meet_link`, `recording_link`, `description`, `batch_id`, `visibility_from` |
| `PATCH` | `/admin/courses/{course_id}/classes/{class_id}` | Partial edit; instructor must own the course |
| `DELETE` | `/admin/courses/{course_id}/classes/{class_id}` | Cascade-deletes its resources |

### 13.2 Class resources

| Method | Path |
| --- | --- |
| `GET` | `/admin/courses/{course_id}/classes/{class_id}/resources` |
| `POST` | `/admin/courses/{course_id}/classes/{class_id}/resources` |
| `PATCH` | `/admin/courses/{course_id}/classes/{class_id}/resources/{resource_id}` |
| `DELETE` | `/admin/courses/{course_id}/classes/{class_id}/resources/{resource_id}` |

Body: `{ title, resource_type, url, description, sort_order, visibility_from }`
where `resource_type ∈ {recording, pdf, document, notes, assignment, link}`.

**URL rules** (`services/course_resources.normalize_url`): https only, no
embedded credentials, no control characters, ≤ 500 chars, private/loopback/
link-local hosts rejected, Drive file links normalised to
`https://drive.google.com/file/d/<id>/view`. The stored value is Fernet-encrypted
(`class_resources.url_enc`); responses decrypt only for authorised callers.

The API **cannot** verify Drive sharing permissions — that stays with the
instructor, and every resource payload carries `sharing_note` saying so.

### 13.3 Student room

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/me/courses/{slug}` | Room: access links, classes (+ visible resources), `messages`, `pinned`, `unread`, `seen_through`, `has_more` |
| `GET` | `/me/courses/{slug}/classes/{class_id}` | 404 when the class is not yet visible |
| `GET` | `/me/courses/{slug}/messages?after_id=&before_id=&limit=` | Polling fallback / load older |
| `POST` | `/me/courses/{slug}/messages` | `{ body }` (1–2000 chars) |
| `PATCH` | `/me/courses/{slug}/messages/{id}` | Own message, 15-minute window |
| `DELETE` | `/me/courses/{slug}/messages/{id}` | Soft delete (row kept) |
| `POST` | `/me/courses/{slug}/read` | `{ last_read_message_id }`, monotonic |
| `POST` | `/me/courses/{slug}/socket-ticket` | 90-second single-course WebSocket ticket |

Instructors reach their own course room without buying it (they answer
questions); students always need an active, unexpired enrollment. Every message
payload carries `read_by` (how many other members read up to it), `is_mine`,
`edited_at` and `is_deleted`.

### 13.4 WebSocket

`GET /api/v1/ws/courses/{slug}?token=<access token or socket ticket>`

* Close code **4401** when unauthenticated/unauthorised, **4429** when the room
  is full (200 sockets per course).
* Frames in: `{"type":"message","body":"…"}`, `{"type":"ping"}`.
* Frames out: `ready`, `message`, `pong`, `error`.
* Persisted before broadcast, so the HTTP fallback always converges.
* In-process hub: one uvicorn worker. Two workers would need Redis pub/sub.

### 13.5 Resume import

| Method | Path | Notes |
| --- | --- | --- |
| `POST` | `/resumes/import` | multipart `file` (+ optional `title`); local extraction, **no AI quota** |
| `GET` | `/resumes/{id}/source` | Original upload, owner only |

Response: `{ resume, extraction: {kind, pages, ocr_used, warnings, confidence,
missing_sections, detected_sections}, ats }`. Validation is content-based
(`%PDF-` / `PK\x03\x04`), capped at `MAX_UPLOAD_MB`. A scanned PDF without the
Tesseract binary returns **422** with `warnings: ["ocr_unavailable: …"]` — the
API never invents text.

