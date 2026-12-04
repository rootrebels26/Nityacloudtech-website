# EXISTING_FEATURES.md — What already works and must be preserved

Status codes: **KEEP** = working, preserve as-is · **KEEP+FIX** = works but needs hardening · **EXTEND** = exists, must grow into the new platform · **BROKEN** = non-functional today.

---

## 1. Website pages (Next.js App Router)

| # | Route | Status | Notes |
| --- | --- | --- | --- |
| 1 | `/` | KEEP | Homepage composed of 13 section components (`HeroSection`, `HomeHero`, `ServicesSection`, `FeaturedSection`, `MentorSection`, `TestimonialsSection`, `PlacedStudentsSection`, `TrustedPartnerStrips`, `HiringAndTrainingSection`, `TrainingDeployment`, `WhatWeDo`, `WhyChooseSection`, `FinalCTA`), wrapped by `SmoothScrolling` (Lenis) |
| 2 | `/about` | KEEP | 27 KB narrative page with team + partner sections |
| 3 | `/programs` | KEEP | Training hub |
| 4 | `/programs/live` | KEEP | Lists live programs from the `programs` map |
| 5 | `/programs/live/[slug]` | EXTEND | Detail page driven by `programData.ts` (title, duration, hero gradient, pdf, overview, highlights, curriculum phases, internship, career support, outcomes, fee). **Fee and syllabus PDF are hardcoded** — must move to DB in Phase 6 |
| 6 | `/programs/live/[slug]/apply` | KEEP+FIX | Guest checkout: name/email/phone/college → `/api/create_order` → Razorpay Checkout → `/api/save_payment`. **Coupons hardcoded here** |
| 7 | `/programs/live/[slug]/reviews` | KEEP+FIX | Reads + writes `testimonials`; no moderation, leaks SQL errors |
| 8 | `/programs/live/program-success` | KEEP | Post-purchase success screen |
| 9 | `/recorded` | KEEP | 3 recorded courses from `recordedData.ts` |
| 10 | `/recorded/[slug]` | KEEP+FIX | Course detail, tabs, curriculum accordion, `ProtectedVideoPlayer`, `RecordedAccessGate` (email + OTP), VdoCipher playback |
| 11 | `/recorded/[slug]/checkout` | KEEP+FIX | Guest checkout |
| 12 | `/recorded/success` | BROKEN | Needs `?slug=`, shows no order reference, no verification |
| 13 | `/workshops` | KEEP | 5 workshops from `workshopData.ts` |
| 14 | `/workshops/[slug]` | EXTEND | Detail page |
| 15 | `/workshops/[slug]/register` | KEEP+FIX | Free (`fees: 0`) path writes a registration directly; paid path uses Razorpay |
| 16 | `/workshops/success` | KEEP | – |
| 17 | `/consulting` + `/consulting/website-development` | KEEP | 7 + 5 marketing components |
| 18 | `/hire-talent` | KEEP | 8 components incl. `Stats`, `HiringProcess`, `TalentDomains`, `TrustedPartners` |
| 19 | `/services` | KEEP | 12 KB services page |
| 20 | `/proof` | KEEP | 22 KB proof wall (`proofData.ts`) |
| 21 | `/careers` + `internship`, `internship/internshipform`, `internship/success`, `placement`, `placement/placementform`, `placement/placement-success`, `work-opportunity`, `register-free`, `register-premium`, `register-success` | KEEP+FIX | **Forms post to an external PHP API** (`NEXT_PUBLIC_API_URL`) |
| 22 | `/contact` | KEEP+FIX | 19 KB page → `/api/contact` → MySQL `contact` |
| 23 | `/meta-register` + `/success` | KEEP | Meta-ads lead capture → `metastudent_leads` |
| 24 | `/book-consultation` | KEEP | Calendly embed |
| 25 | `/rules`, `/terms`, `/privacy-policy` | KEEP | Legal |
| 26 | `/admin/login`, `/admin/leads` | EXTEND | Becomes the entry point of the new admin ERP |

---

## 2. Global shell components (KEEP)

`Navbar.tsx` (10 KB, sticky glass nav, dropdowns, mobile drawer, external AI-Interview link), `NavbarWrapper`, `Footer.tsx` (8.8 KB), `Chatbot.tsx` (24 KB — lead-capture chat calling `/api/chatbot-ai` and storing a lead), `ChatbotVisibility`, `MetaPixel`, `SmoothScrolling`.

**Design tokens already defined in `globals.css`:** `--background #020617`, `--foreground #e2e8f0`,
`--primary-start #2563eb`, `--primary-mid #6366f1`, `--primary-end #06b6d4`, `--panel-dark #0f172a`,
`--glow-primary rgba(37,99,235,.5)`; utilities `.gradient-primary`, `.gradient-text`, `.glass-panel`, `.glow-primary`,
`.premium-card`, `.soft-grid`, `.section-headline`, `.section-description`, `.input`, `.layout-container`;
animations `blob`, `gradientShift`, `marqueeMove`, `scroll-left/right`, `float`.
Font: **Plus Jakarta Sans** via `next/font/google` → `--font-sans`.

> New UI must reuse these tokens instead of introducing a second design language.

---

## 3. Existing backend capabilities (KEEP+FIX)

| Capability | Where | What must change |
| --- | --- | --- |
| Razorpay order creation | `POST /api/create_order` | Add signature + server-side pricing |
| Razorpay Checkout wiring (3 pages) | apply / recorded-checkout / workshop-register | Keep the UX; move fulfilment behind verification |
| Enrollment persistence | `recorded_registration` | Preserve existing rows; add `orders/payments/enrollments` alongside |
| Enrollment PDF + email | `lib/generateEnrollmentPDF.ts` + `save_payment` | Reuse the PDF generator for invoices |
| WhatsApp group delivery | `save_payment` (link comes from client) | **Replace**: server-resolved, post-verification |
| OTP-gated recorded access | `recorded/{send_otp,verify_otp,check_access}` | Hashing, attempt limits, throttling |
| DRM video token issuance | `recorded/video_access` (VdoCipher) | Add entitlement check |
| Review collection | `save_reviews` | Add moderation flag |
| Lead capture (3 sources) | `contact`, `chatbot_leads`, `metastudent_leads` | Feed the new admin CRM |
| AI chatbot | `chatbot-ai` (Gemini 2.5 Flash) | Keep, add throttling; optionally route through the new AI service |
| Admin lead CRM | `/admin/leads` + `admin/chatbot-leads` | Rebuild behind real auth |
| Social-proof counters | `live-enrollments` | Keep, add caching |

---

## 4. Feature 1 — AI Resume Builder (EXTEND, do not rebuild)

**Working today:** 50+ template registry across 7 categories, 7-step wizard, live A4 canvas with pagination (`resumePaginator`, `smartCondenser`), PDF & DOCX ingestion (PyMuPDF + python-docx + OCR path), section segmentation/classification/heuristics, ATS scoring (`ats_service`), JD gap analysis, resume tailoring, career dashboard, IndexedDB drafts (`dexie`), browser-side PDF export (`html2pdf.js` + print stylesheet), provider abstraction with offline heuristic fallback.

**Must be added:** real user accounts and ownership, server-side persistence, per-action quota metering, plan gating, templates in DB, preview→PDF parity tests, DOCX export, duplicate/delete, plan-based template access.

## 5. Feature 2 — AI Interview Coach (EXTEND, do not rebuild)

**Working today:** 5-step journey (Home → Setup → Resume → Interview → Report), role/company/type/difficulty/JD inputs, live benchmark scraping, unlimited dynamic questions with a minimum of 6 before the report unlocks, per-answer 6-factor weighted evaluation, follow-ups, final report with 5 practice questions, print/PDF export, Whisper transcription fallback, MediaPipe posture + tab-switch monitoring (client-side only), speech synthesis.

**Must be added:** auth + ownership, session persistence, **minute metering**, plan gating, remaining-quota display, interview history, upgrade prompts, DeepSeek provider, timeouts/retries/rate-limit handling.

---

## 6. Things that are NOT working (do not claim otherwise)

1. Razorpay signature verification — **absent**.
2. Razorpay webhooks — **absent**.
3. Admin authentication — forgeable cookie, not authentication.
4. Duplicate-payment protection — absent.
5. Coupon system — three conflicting implementations, all client-trusted.
6. Refunds, invoices, reconciliation — absent.
7. Any admin control over pricing, courses, popups, plans — absent.
8. Any user account, subscription, trial, or quota — absent.
9. PDF parity between resume preview and download — unverified.
10. `/recorded/success` — no order reference or verification.