# AI Resume Builder × Nitya Cloud Tech — Codebase & Compatibility Audit

**Date:** 2026-12-04  
**Scope:** Pre-integration audit of `Ai-resume-builder/` (Project A) and `nityacloud-tech/` (Project B).

---

## 1. Executive Summary

`nityacloud-tech` already has a foundational `/dashboard/resume` feature (`ResumeDocument` SQLAlchemy model, `/api/v1/resumes` endpoints, and a 3-template React page), while `Ai-resume-builder` is a standalone, database-free SPA (React 18 + Vite + FastAPI) with a significantly richer resume engine:

- **100 resume templates** across 10 categories (`templateRegistry.js` + `DynamicResumeCanvas.jsx` + `A4PageSheet.jsx`).
- **Multi-stage document extraction & OCR pipeline** supporting 9 formats (`.pdf`, `.docx`, `.doc`, `.txt`, `.rtf`, `.png`, `.jpg`, `.jpeg`, `.webp`) with magic-byte validation, deterministic section segmentation/heuristics, targeted AI repair, and grounding validation.
- **10-section editor** with 40-step Undo/Redo, live `CanvaDesignPanel` styling, `smartCondense` (`auto` / `1_page` / `2_pages`), and `ExtractionReviewModal`.
- **Client-side searchable ATS-parseable PDF export** (`html-to-image` + `jsPDF` invisible text layer + clickable `pdf.link` annotations) and **DOCX export** (`docx`).

The two applications share **FastAPI + Pydantic v2 + PyMuPDF + python-docx** on the backend and **React + Tailwind CSS + Lucide icons** on the frontend, making native integration into `nityacloud-tech` cleanly achievable without microservices or extra databases.

---

## 2. Application Architectures

### 2.1 Project A: `Ai-resume-builder`
- **Frontend (`Ai-resume-builder/frontend/`)**:
  - **Stack:** React `^18.3.1`, Vite `^6.0.7`, `react-router-dom` `^7.1.1`, Tailwind CSS `^3.4.17` (JSX, no TypeScript).
  - **Persistence:** Browser-only via `dexie` `^4.0.10` (IndexedDB `AIResumeBuilderDB`) and `localStorage` (`active_wizard_state`). No server-side resume storage.
  - **Auth:** Shared company access code (`POST /api/v1/auth/verify-code`) returning an HMAC-SHA256 token stored in `sessionStorage` (`resume_studio_access_token`). No user accounts or ownership.
  - **Export:** Client-side `pdfService.js` (`html-to-image` `^1.11.13` + `html2pdf.js` `^0.14.0` / `jsPDF` + `html2canvas`) and `docxService.js` (`docx` `^9.16.0`).
  - **API Client:** `axios` `^1.7.9` calling `VITE_API_BASE_URL/api/v1`.
- **Backend (`Ai-resume-builder/backend/`)**:
  - **Stack:** FastAPI `>=0.110.0`, Pydantic v2 `>=2.6.0`, Uvicorn, `pymupdf>=1.24.0`, `python-docx>=1.1.0`, `pillow>=10.0.0`, `rapidocr-onnxruntime>=1.3.0`.
  - **AI Providers:** `groq`, `google-generativeai`, OpenRouter HTTP, with mandatory `LocalHeuristicProvider` failover.
  - **Database:** None.
  - **Endpoints:** `/api/v1/resume/parse`, `/api/v1/resume/tailor`, `/api/v1/resume/smart-condense`, `/api/v1/ai/{generate-summary,improve-bullet,improve-project,review-resume}`, `/api/v1/ats/analyze`, `/api/v1/jobs/*`, `/api/v1/career/*`.

### 2.2 Project B: `nityacloud-tech`
- **Frontend (`nityacloud-tech/nitya-cloud-tech/`)**:
  - **Stack:** Next.js `16.1.6` (App Router, `reactCompiler: true`), React `19.2.3`, TypeScript `^5`, Tailwind CSS `^4.2.0` (`@tailwindcss/postcss`), `lucide-react` `^0.575.0`.
  - **Dashboard & Navigation:**
    - `src/app/dashboard/layout.tsx` checks `(await currentUser()) ?? (await currentAdmin())` and renders `<LearnerShell>`.
    - `src/Components/shell/learner-shell.tsx` configures `NAV` (`Learning`, `AI tools`, `Account`) and `INSTRUCTOR_NAV`.
    - `src/Components/shell/app-shell.tsx`, `sidebar.tsx`, `topbar.tsx` provide desktop collapsible sidebar + mobile slide-over drawer (`lg:hidden`) inside `.product-scope` semantic CSS variables (`--ui-*`).
  - **Auth & BFF Proxy:**
    - `src/middleware.ts` gates `/dashboard/*` on `nct_user` or `nct_admin` cookies.
    - `src/lib/adminSession.ts` signs/verifies HMAC-SHA256 httpOnly cookies (`nct_user`, `nct_admin`) containing the FastAPI JWT (`ADMIN_SESSION_SECRET`).
    - `src/app/api/user/proxy/[...path]/route.ts` + `src/lib/proxyPaths.ts` forward authenticated requests to `BACKEND_URL/api/v1/{resumes,interviews,me,...}` with `Authorization: Bearer <jwt>`.
- **Backend (`nityacloud-tech/backend/`)**:
  - **Stack:** FastAPI `0.115.6`, Pydantic `2.10.4`, SQLAlchemy `2.0.36`, Alembic `1.14.0`, PyJWT `2.10.1`, bcrypt `4.2.1`, PyMuPDF `1.24.14`, python-docx `1.1.2`.
  - **Database:** SQLite (`nitya_dev.db`) in dev, MySQL (`mysql+pymysql`) in production.
  - **Existing Resume Model (`app/models/ai.py`):** `ResumeDocument` (`id`, `user_id` FK `users.id`, `title`, `template_id`, `target_role`, `data_json`, `ats_score`, `jd_match_score`, `status`, `generated_count`, `created_at`, `updated_at`).
  - **Existing Resume API (`app/api/v1/resumes.py`):** Ownership-scoped (`_owned`) CRUD, `/import` (PDF/DOCX), `/generate`, `/optimize`, `/ats`, `/ats/local`, `/export/docx`, `/export/pdf`, metered via `app/services/quota.py`.

---

## 3. Technology Stack Comparison

| Layer | `Ai-resume-builder` (Source) | `nityacloud-tech` (Target) | Compatibility & Action |
| --- | --- | --- | --- |
| Frontend Framework | React 18.3 + Vite 6 (JSX) | Next.js 16.1.6 + React 19.2 (TSX) | Port UI as `"use client"` TypeScript/React 19 components; replace `react-router-dom` with Next.js App Router |
| Styling | Tailwind v3 (`tailwind.config.js`) | Tailwind v4 (`globals.css` + `.product-scope`) | Scope resume canvas styles cleanly; use `.product-scope` tokens for shell/editor UI |
| Client Persistence | Dexie (IndexedDB) + `localStorage` | Server-side SQL via BFF Proxy | Replace Dexie/localStorage primary store with `ResumeDocument` API via `/api/user/proxy/resumes` |
| PDF/DOCX Export | `html-to-image` + `html2pdf.js` (`jspdf`) + `docx` | `pdf-lib` (server also has `pymupdf`) | Add `html-to-image`, `jspdf`, `html2canvas`, `docx` to `nitya-cloud-tech/package.json` |
| Backend Framework | FastAPI + Pydantic v2 | FastAPI 0.115.6 + Pydantic 2.10.4 | Directly compatible; port extraction/parsing/ATS/condense services into `backend/app/services/resume_studio/` |
| Auth | Shared access code (`sessionStorage`) | JWT + httpOnly `nct_user` cookie + RBAC | Discard access-code auth; enforce `get_current_user` + `_owned` on all routes |
| Database | None | SQLAlchemy 2.0 (SQLite / MySQL) | Reuse `ResumeDocument` (`data_json` holds full `1.1.0` schema) — no destructive migrations needed |

---

## 4. Existing Resume Functionality vs. Source Capabilities

| Capability | `nityacloud-tech` (Existing) | `Ai-resume-builder` (Source) | Integration Goal |
| --- | --- | --- | --- |
| Templates | 3 (`classic`, `modern`, `minimal`) | 100 across 10 categories (`DynamicResumeCanvas`) | Integrate all 100 templates + `A4PageSheet` + `ScaledTemplatePreview` |
| File Upload Formats | `.pdf`, `.docx` | `.pdf`, `.docx`, `.doc`, `.txt`, `.rtf`, `.png`, `.jpg`, `.jpeg`, `.webp` | Port `validate_uploaded_file` + `DocumentExtractor` (9 formats) |
| Parsing & Extraction | Basic text + regex/LLM | `SectionSegmenter` + `section_heuristic` + AI repair + grounding validator + `LocalHeuristicProvider` | Port full multi-stage pipeline with deterministic fallback |
| Editor | Basic form fields | 10 sections, 40-step Undo/Redo, `CanvaDesignPanel`, `smartCondense`, `ExtractionReviewModal` | Integrate full editor & design panel |
| Preview & Pagination | Simple HTML preview | `A4PageSheet` + `resumePaginator` (`auto`, `1_page`, `2_pages`) | Port pagination & A4/Letter preview |
| PDF / DOCX Download | Server `build_resume_pdf` / `build_resume_docx` | Client-side searchable ATS PDF (`pdfService.js`) + `docxService.js` | Port client-side searchable PDF + DOCX export |
| Multi-Resume Management | `GET/POST/PATCH/DELETE /api/v1/resumes` | Single active draft in IndexedDB | Combine: multi-resume CRUD in SQL DB + rich studio editor |

---

## 5. Compatibility Issues, Security & Integration Risks

1. **React 19 + `reactCompiler: true` in Next.js 16**:
   - Ported JSX components from React 18 must avoid legacy patterns (`defaultProps` on function components, mutating refs during render) and be typed cleanly in TypeScript/TSX (or strict JS with proper types) to pass `next build` and ESLint.
2. **Tailwind v4 & `.product-scope` CSS**:
   - `Ai-resume-builder/frontend/tailwind.config.js` defines custom colors (`canvas`, `ink`, `volt`, `violet`, etc.) and `index.css` defines print/A4 styles. We must **not** overwrite `globals.css` or `tailwind.config.ts`; instead, scope A4 resume print/canvas CSS in a dedicated stylesheet imported only by the AI Resume Builder components.
3. **XSS / Malicious Uploads**:
   - Porting `validate_uploaded_file` (magic-byte checks, executable signature rejection `MZ`/`\x7fELF`/`#!`, 10MB size cap, `temporary_upload_file` cleanup) prevents spoofed uploads.
   - `DynamicResumeCanvas` must render all user-supplied strings as React text nodes (no `dangerouslySetInnerHTML`) and sanitize URLs (`http://`, `https://`, `mailto:` only).
4. **OCR Dependencies on Windows / Production**:
   - `Ai-resume-builder` uses `rapidocr-onnxruntime` + `pillow` for local image/scanned-PDF OCR. If `rapidocr-onnxruntime` is optional/absent in an environment, `DocumentExtractor` should gracefully fall back to `pytesseract` (already in `nityacloud-tech/backend/requirements.txt`) or return an explicit warning without crashing.
5. **Preserving Existing Functionality**:
   - Existing `/dashboard/resume` and `/api/v1/resumes/*` endpoints (and `tests/test_resume_import.py`, `tests/test_ai.py`) must remain 100% intact. New studio endpoints will live under `/api/v1/resumes/studio/*` (or additive endpoints) and the new UI under `/dashboard/ai-resume-builder`.

---

## 6. Recommended Implementation Strategy

**Option B — Dedicated Resume Studio module within `nityacloud-tech/backend` + Native Next.js integration in `nityacloud-tech/nitya-cloud-tech`:**

1. **Backend (`nityacloud-tech/backend`)**:
   - Add `app/services/resume_studio/` containing the ported `Ai-resume-builder` extraction (`document_extractor.py`, `security.py`), deterministic + AI-assisted parsing (`section_segmenter.py`, `section_heuristic.py`, `resume_parser.py`, `extraction_validator.py`, `local_heuristic.py`), `ats_analyzer.py`, and `smart_condenser.py`.
   - Add authenticated, ownership-scoped endpoints under `/api/v1/resumes/*` (e.g. `POST /api/v1/resumes/studio/parse`, `POST /api/v1/resumes/studio/ats`, `POST /api/v1/resumes/studio/smart-condense`, `POST /api/v1/resumes/studio/improve-bullet`, `POST /api/v1/resumes/studio/improve-project`, `POST /api/v1/resumes/studio/generate-summary`) protected by `Depends(get_current_user)`, `SystemSetting` (`AI_RESUME_ENABLED`), and `ResumeDocument` ownership (`_owned`).
   - Reuse `ResumeDocument` (`data_json`, `template_id`, `ats_score`, `title`, `target_role`) — zero breaking schema changes.
2. **Frontend (`nityacloud-tech/nitya-cloud-tech`)**:
   - Add **AI Resume Builder** (`/dashboard/ai-resume-builder`) to `LearnerShell` (`src/Components/shell/learner-shell.tsx`).
   - Create `src/app/dashboard/ai-resume-builder/page.tsx` and modular components in `src/Components/ai-resume-builder/` (template registry with 100 templates, `DynamicResumeCanvas`, `A4PageSheet`, `ScaledTemplatePreview`, `CanvaDesignPanel`, `ExtractionReviewModal`, 10-section editor, `pdfService`, `docxService`).
   - Route all API calls through `/api/user/proxy/resumes/*` (BFF proxy).
