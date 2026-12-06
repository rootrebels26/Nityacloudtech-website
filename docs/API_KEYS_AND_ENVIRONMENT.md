# API KEYS AND ENVIRONMENT

Generated from a source-level scan (`process.env.*`, `os.getenv`, `Settings` fields) — not from the docs.
**Req** = required · **Opt** = optional · **Pub** = reaches the browser · **Priv** = server-only

---

## 1. Repository map (discovered, not assumed)

```
workspace root (NOT a git repo — do not initialise)
├── backend/              git · FastAPI · SQLAlchemy 2 · MySQL(pymysql)
│                         8 migrations (f1a9d4c2b801 head) · 115 pytest tests
├── nitya-cloud-tech/     git · Next.js 16 · React 19 · MySQL via mysql2
│                         public site + /admin ERP + /dashboard + /api/*
├── ai-resume-builder/    git · React 18 + Vite + FastAPI (standalone, DB-less)
├── ai-interview-coach/   git · React 19 + Vite + FastAPI (standalone, DB-less)
├── docs/  deploy/  scripts/  docker-compose.yml   (untracked)
```

Two MySQL schemas coexist: the **legacy** tables the website still uses
(`recorded_registration`, `contact`, `chatbot_leads`, `metastudent_leads`,
`testimonials`, `coupons`, `recorded_access_otps`, `workshop_registrations`) and the
**platform** tables owned by FastAPI. No table is duplicated.

---

## 2. `backend/` — FastAPI (`.env`)

| Variable | Req | Where referenced | Purpose / notes |
| --- | --- | --- | --- |
| `APP_ENV` | Opt | `core/config.py` | `development` / `test` / `production` |
| `APP_DEBUG` | Opt | `core/config.py` | verbose logging; must be false in prod |
| `SECRET_KEY` | **Req** | `core/config.py`, `core/security.py` | JWT signing **and** the Fernet key encrypting Drive/WhatsApp links. ≥32 chars. **Rotating it requires re-encrypting `courses.recording_drive_link_enc` and `whatsapp_access.link_ciphertext`.** |
| `ACCESS_TOKEN_MINUTES` | Opt | `core/security.py` | 15 |
| `REFRESH_TOKEN_DAYS` | Opt | `core/security.py` | 30 |
| `DATABASE_URL` | **Req** | `core/db.py`, `migrations/env.py` | `mysql+pymysql://…?charset=utf8mb4`; SQLite default for dev |
| `DB_POOL_SIZE` / `DB_MAX_OVERFLOW` | Opt | `core/db.py` | 5 / 5 |
| `ALLOWED_ORIGINS` | **Req** | `main.py` (CORS) | `*` rejected in production |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | **Req** | `services/billing.py`, `core/security.py` | order creation + payment-signature HMAC |
| `RAZORPAY_WEBHOOK_SECRET` | **Req** | `core/security.py` | raw-body HMAC; without it every event is rejected |
| `RAZORPAY_API_BASE` | Opt | `services/billing.py` | `https://api.razorpay.com/v1` |
| `AI_PROVIDER` | Opt | `services/ai/__init__.py` | `deepseek`; the factory rejects unknown names |
| `DEEPSEEK_API_KEY` | **Req for AI** | `services/ai/deepseek.py` | empty → `503 PROVIDER_UNAVAILABLE` (never a fake answer) |
| `DEEPSEEK_MODEL` / `DEEPSEEK_BASE_URL` | Opt | `services/ai/deepseek.py` | `deepseek-chat` / `https://api.deepseek.com` |
| `AI_TIMEOUT_SECONDS` / `AI_MAX_RETRIES` | Opt | `services/ai/deepseek.py` | 45 / 2 |
| `SMTP_*`, `EMAIL_FROM` | Opt | `.env.example` only | **configured, no sender wired** — email is still a gap |
| `UPLOAD_DIR` | **Req** | `api/v1/admin_courses.py` | must be **outside** the web root |
| `MAX_UPLOAD_MB` | Opt | `api/v1/admin_courses.py` | 10 |
| `BUSINESS_TIMEZONE` | Opt | `services/periods.py` | fixed +05:30 (IST has no DST) |
| `WHATSAPP_ACCESS_ENABLED`, `AI_RESUME_ENABLED`, `AI_INTERVIEW_ENABLED` | Opt | `api/v1/public.py` | flags exposed at `/public/config` |
| `FRONTEND_URL` / `BACKEND_URL` | Opt | docs / CORS helpers | |

**Production fail-fast** (`Settings.required_problems`) refuses to boot when `SECRET_KEY`
is missing/short, `DATABASE_URL` is SQLite, either Razorpay key or the webhook secret is
missing, `ALLOWED_ORIGINS` contains `*`, or `APP_DEBUG` is on.

---

## 3. `nitya-cloud-tech/` — Next.js (`.env.local`)

| Variable | Req | Pub/Priv | Where referenced | Notes |
| --- | --- | --- | --- | --- |
| `DB_HOST` `DB_PORT` `DB_USER` `DB_PASSWORD` `DB_NAME` | **Req** | Priv | `lib/db.ts`, `api/{contact,admin/chatbot-leads,live-enrollments,recorded/*}` | legacy MySQL |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | **Req** | Priv | `api/create_order`, `api/save_payment` | creation **and** SEC-01 signature verification |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | **Req** | **Pub** | 3 checkout pages | Checkout `key:` — public by design |
| `EMAIL_USER` / `EMAIL_PASS` | Req for mail | Priv | `api/save_payment`, `api/recorded/send_otp` | Gmail SMTP |
| `GEMINI_API_KEY` | Opt | Priv | `api/chatbot-ai` | **only** the legacy site chatbot; the AI products use DeepSeek |
| `VDOCIPHER_API_SECRET` | Opt | Priv | `api/recorded/video_access` | **removal candidate**, see §6 |
| `NEXT_PUBLIC_API_URL` | Req for careers | **Pub** | `careers/register-*`, `internshipform` | legacy PHP endpoints |
| `NEXT_PUBLIC_META_PIXEL_ID` | Opt | **Pub** | `Components/MetaPixel.tsx` | ads |
| `ADMIN_SESSION_SECRET` | **Req** | Priv | `lib/adminSession.ts` | HMAC for admin **and** student session cookies; ≥24 chars |
| `OTP_SECRET` | Opt | Priv | `api/recorded/{send,verify}_otp` | keyed HMAC for stored OTPs; falls back to `ADMIN_SESSION_SECRET` |
| `TRUST_PROXY` | Opt | Priv | `lib/rateLimit.ts` | `1` **only** behind Nginx/Cloudflare; otherwise one shared bucket |
| `BACKEND_URL` | **Req for /admin** | Priv | `api/admin/*`, `api/session`, `api/user/proxy` | FastAPI base, e.g. `http://127.0.0.1:8000` |
| `ADMIN_PASSWORD` | **Unused** | Priv | — | legacy login returns `410`; nothing reads it → remove |
| `BACKEND_API_TOKEN` | **Unused** | Priv | — | no middleware reads it → remove |
| `AI_PROVIDER`, `DEEPSEEK_*` | **Unused** | – | – | Next never calls DeepSeek (proxies to FastAPI) → remove to avoid confusion |
| `FRONTEND_URL`, `BUSINESS_TIMEZONE`, `WHATSAPP_ACCESS_ENABLED`, `AI_*_ENABLED` | **Unused** | – | – | flags live in DB / `/public/config` → remove |
| `RAZORPAY_WEBHOOK_SECRET` | — | Priv | *not used here* | belongs to `backend/.env`; the stale comment was corrected |

**Never public:** `RAZORPAY_KEY_SECRET`, `ADMIN_SESSION_SECRET`, `OTP_SECRET`,
`DB_PASSWORD`, `EMAIL_PASS`, `GEMINI_API_KEY`, `VDOCIPHER_API_SECRET`, `BACKEND_URL`.
Only `NEXT_PUBLIC_*` leaves the server.

---

## 4. The two standalone AI apps (not deployed by this stack)

`ai-resume-builder/backend/.env`: `AI_PROVIDER`, `AI_MODEL`, `GEMINI_API_KEY`,
`GROQ_API_KEY`, `OPENROUTER_API_KEY`, `COMPANY_ACCESS_CODE`, `AUTH_SECRET_KEY`.
`ai-interview-coach/backend/.env`: `GROQ_API_KEY`, `GROQ_MODEL`, `GEMINI_API_KEY`,
`GEMINI_MODEL`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `DEBUG`, `PORT`, `HOST`.

⚠️ Both hold **hardcoded default secrets inside `config.py`** (`COMPANY_ACCESS_CODE`,
`AUTH_SECRET_KEY`). They are dev artefacts, are imported by nothing in the platform, and
must not be deployed as-is. Their lasting value is the parsers they contain.

---

## 5. Credential policy while no keys are supplied

| Provider | Adapter | Behaviour without a key |
| --- | --- | --- |
| DeepSeek | `services/ai/base.py` `AIProvider` protocol | tests inject a fake via `set_provider()`; real calls return `503`, never a fabricated answer |
| Razorpay | `httpx` + HMAC | tests sign payloads with a dummy secret |
| Email | none wired | enrollment still succeeds; the route does not fail |
| Gemini | direct SDK call | chatbot degrades to "please contact us on WhatsApp" |

Hard rule: a mock must never write `status='paid'`. The only code paths that do are
`services/billing.fulfil_order` (after HMAC) and the verified webhook.

---

## 6. Removal candidates (dependency-checked)

| Item | Depends on it | Safe action |
| --- | --- | --- |
| `ADMIN_PASSWORD` | nothing | delete the variable; keep the `410` route one release |
| `BACKEND_API_TOKEN` | nothing | delete |
| Frontend `DEEPSEEK_*`, `AI_PROVIDER`, `BUSINESS_TIMEZONE`, `AI_*_ENABLED`, `FRONTEND_URL` | nothing | delete from the template |
| **VdoCipher** | `api/recorded/video_access`, `ProtectedVideoPlayer.tsx`, `recordedData.ts → videos[]` | replace with instructor Drive links, **then** remove the route, player, `videos[]` and the env var. Deleting first breaks playback for paid students. |
| `next-auth`, `jsonwebtoken`, `bcryptjs`, `openai`, `pdfkit`, `sweetalert2`, `camera-control` | **grep: zero imports** | uninstall in one PR, rebuild |
| `GEMINI_API_KEY` | `api/chatbot-ai` only | keep until the chatbot is ported to DeepSeek via FastAPI |

---

## 7. Template files to keep in sync

`backend/.env.example` (FastAPI) · `nitya-cloud-tech/.env.example` (Next.js) ·
`docs/DEPLOYMENT_GUIDE.md §1.3` (cross-check).

Rule: a new variable must land in its `.env.example` and be validated or explicitly
documented as optional in the **same commit**. Production secrets are freshly generated:

```
python -c "import secrets;print(secrets.token_urlsafe(48))"
node   -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

## Addendum - 2026-12-01 (resume extraction, class resources, chat)

**No new API key or environment variable was introduced in this session.**

| Item | Type | Required | What breaks if missing |
| --- | --- | --- | --- |
| `TESSERACT_CMD` (optional backend var) | Host binary path | No | Only scanned-PDF OCR. PDFs with a text layer and all DOCX files are unaffected; the API returns `ocr_unavailable` instead of guessing |
| Google Drive | None | No | Nothing: instructors paste Drive URLs by hand, so no OAuth client and no API key exist. Sharing permissions stay in Google Drive |
| WebSocket chat | None | No | Nothing: the browser falls back to the 5-second polling endpoint `/me/courses/{slug}/messages` |

**Dependency additions (backend only, all free and offline):**
`pymupdf==1.24.14`, `python-docx==1.1.2`, `pytesseract==0.3.13`.
`pytesseract` is a thin wrapper; it needs the operating-system `tesseract` binary
to OCR. No paid OCR service is used and no key is required.

**Deliberately not added:** VdoCipher, HeyGen, D-ID, ElevenLabs, OpenAI-hosted
embeddings. Recordings are Drive links; the interviewer voice is the browser
Speech Synthesis API and the avatar is the existing Three.js scene.

## Verified state (current session)

| Variable | Service | Required for | Behaviour without the key (verified) |
| --- | --- | --- | --- |
| `DEEPSEEK_API_KEY` | DeepSeek | AI resume generation, interview evaluation | `/public/config` → `ai.configured=false`; AI endpoints return **503**; resume page shows an honest banner; upload/parse/ATS still work |
| `DEEPSEEK_MODEL`, `DEEPSEEK_BASE_URL` | DeepSeek | optional overrides | defaults `deepseek-chat`, `https://api.deepseek.com` |
| `GEMINI_API_KEY` | Gemini | legacy chatbot only | chatbot degrades; no other feature depends on it |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | Razorpay | order + signature verification | endpoints refuse unsigned requests; **no order is ever marked paid** |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay | webhook fulfilment | webhooks rejected; duplicate protection untested |
| `SMTP_HOST/PORT/USER/PASSWORD` or `EMAIL_USER/EMAIL_PASS` | SMTP | email delivery | delivery skipped, flow continues |
| `ADMIN_SESSION_SECRET` | Next sessions | signed httpOnly cookie | `/api/session` + `/api/admin/session` return **500**; dev value lives in git-ignored `.env.local` |
| `OTP_SECRET` | OTP hashing | legacy recorded-access OTP | falls back to `ADMIN_SESSION_SECRET` |
| `VDOCIPHER_API_SECRET` | VdoCipher | legacy recorded video gate | optional; Google Drive is the supported delivery path |

**Frontend copies of server secrets:** `DEEPSEEK_*`, `AI_PROVIDER`, `RAZORPAY_KEY_SECRET` have no
reference in frontend source and must stay server-side. `BACKEND_API_TOKEN` has no reference at
all. `ADMIN_PASSWORD` belongs to the legacy `/api/admin/login` (removal pending SEC-05).

**New this session:** `GET /api/v1/public/config` now returns `ai: { provider, configured }`
(1 new backend test). The frontend reads it through `/api/public-config` so no key or secret is
ever exposed to the browser.
