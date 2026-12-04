# AI Resume Builder × Nitya Cloud Tech — Integration Architecture

**Selected Approach:** Option B — Dedicated Resume Studio module inside `nityacloud-tech/backend` + Native Next.js App Router integration inside `nityacloud-tech/nitya-cloud-tech` (`/dashboard/ai-resume-builder`).

---

## 1. High-Level Architecture

```mermaid
flowchart LR
    Browser["Authenticated User Browser (/dashboard/ai-resume-builder)"]
    NextBFF["Next.js 16 BFF Proxy (/api/user/proxy/resumes/*)"]
    FastAPI["FastAPI Backend (/api/v1/resumes/*)"]
    StudioSvc["Resume Studio Services (app/services/resume_studio/)"]
    DB[("SQLite / MySQL (ResumeDocument)")]

    Browser -->|"httpOnly nct_user / nct_admin cookie"| NextBFF
    NextBFF -->|"Authorization: Bearer <JWT>"| FastAPI
    FastAPI -->|"get_current_user + _owned()"| DB
    FastAPI --> StudioSvc
    Browser -->|"Client-side Searchable PDF / DOCX"| Browser
```

### Why Option B?
- **Zero extra infrastructure:** Reuses Nitya CloudTech's existing FastAPI process (`:8000`), SQLAlchemy DB (`nitya_dev.db` / MySQL), Nginx reverse proxy, and Next.js BFF (`:3000`).
- **Unified Authentication & Ownership:** Every request passes through Next.js `nct_user`/`nct_admin` HMAC cookie verification -> FastAPI `get_current_user` JWT validation -> `ResumeDocument.user_id == user.id` (`_owned`).
- **Backward Compatible:** Existing `/dashboard/resume` and `/api/v1/resumes/*` endpoints remain untouched.

---

## 2. Authentication & Data Ownership Flow

```mermaid
sequenceDiagram
    participant U as User Browser
    participant MW as Next.js middleware.ts
    participant BFF as /api/user/proxy/resumes/*
    participant API as FastAPI /api/v1/resumes/*
    participant DB as SQLAlchemy (users, resume_documents)

    U->>MW: GET /dashboard/ai-resume-builder
    MW->>MW: Verify nct_user or nct_admin cookie exists
    U->>BFF: GET /api/user/proxy/resumes
    BFF->>BFF: currentUser() ?? currentAdmin() (HMAC-SHA256)
    BFF->>API: GET /api/v1/resumes (Bearer JWT)
    API->>DB: get_current_user() -> User.id
    API->>DB: SELECT * FROM resume_documents WHERE user_id = User.id
    DB-->>API: Owned ResumeDocument rows
    API-->>BFF: 200 OK { items, count }
    BFF-->>U: 200 OK { items, count }
```

- **No separate login or access code:** `Ai-resume-builder`'s `verify-code` and `sessionStorage` token are completely replaced by Nitya CloudTech's `nct_user` / `nct_admin` session.
- **No frontend-supplied `user_id`:** `user.id` is always derived server-side from the verified JWT.
- **Cross-user isolation:** `_owned(db, user, resume_id)` returns `404 Not Found` for both non-existent IDs and IDs owned by another user.

---

## 3. Data Flow: Upload -> Parse -> Edit -> Save -> Export

1. **List / Load Resumes:** `GET /api/user/proxy/resumes` fetches all `ResumeDocument` records for `user.id`.
2. **Upload & Parse:**
   - User drops a file (`.pdf`, `.docx`, `.doc`, `.txt`, `.rtf`, `.png`, `.jpg`, `.jpeg`, `.webp`, max 10MB).
   - `POST /api/user/proxy/resumes/studio/parse` forwards `multipart/form-data` to FastAPI `POST /api/v1/resumes/studio/parse`.
   - FastAPI runs `validate_uploaded_file` (extension, size, magic-byte & executable-signature check) -> `DocumentExtractor` -> `parse_resume_document_pipeline` -> returns `{ resume_data, confidence_score, warnings, validation, source_document }`.
   - Frontend opens `ExtractionReviewModal`; on accept, loads `resume_data` into editor state.
3. **Edit, Design & Template Selection:**
   - 10-section editor (`personal`, `summary`, `experience`, `internships`, `education`, `skills`, `projects`, `extras`, `languages`, `custom`) with 40-step Undo/Redo.
   - `CanvaDesignPanel` customizes fonts, accent colors, margins, dividers, bullets, and section ordering/visibility.
   - 100 templates across 10 categories rendered via `DynamicResumeCanvas` + `A4PageSheet` (`auto`, `1_page`, `2_pages`).
4. **AI / ATS / Smart Condense (Optional Assist):**
   - `POST /api/user/proxy/resumes/studio/ats`: Deterministic + optional AI ATS analysis.
   - `POST /api/user/proxy/resumes/studio/smart-condense`: Page-fit condensing (`1_page` / `2_pages`).
   - `POST /api/user/proxy/resumes/studio/improve-bullet` / `generate-summary`: Bullet & summary enhancement.
5. **Save / Update / Delete:**
   - `POST /api/user/proxy/resumes` creates a new `ResumeDocument` (`title`, `template_id`, `target_role`, `data`).
   - `PATCH /api/user/proxy/resumes/{id}` updates `title`, `template_id`, `target_role`, `data` (`ResumeData` v1.1.0 JSON stored in `data_json`).
   - `DELETE /api/user/proxy/resumes/{id}` deletes an owned `ResumeDocument`.
6. **PDF & DOCX Download:**
   - Client-side `pdfService.ts` renders `.resume-a4-page` DOM nodes to high-DPI PNG via `html-to-image` + `jsPDF`, overlays an invisible searchable text layer for ATS compatibility, and adds clickable `pdf.link` annotations.
   - Client-side `docxService.ts` exports a structured `.docx` via `docx`.

---

## 4. API Contracts (Additions to `/api/v1/resumes`)

All endpoints require `Authorization: Bearer <JWT>` (`get_current_user`) and respect `AI_RESUME_ENABLED`.

| Method & Path | Purpose | Request | Response |
| --- | --- | --- | --- |
| `POST /api/v1/resumes/studio/parse` | Validate, extract & parse uploaded resume (9 formats) | `multipart/form-data` (`file`) | `{ success, resume_data, raw_text_preview, confidence_score, warnings, validation, source_document }` |
| `POST /api/v1/resumes/studio/ats` | Analyze ATS score, section health & JD match | `{ resume_data, job_description? }` | `{ overall_score, keyword_match, missing_keywords, section_scores, recommendations }` |
| `POST /api/v1/resumes/studio/smart-condense` | Condense resume bullets/sections to fit 1 or 2 pages | `{ resume_data, target_pages }` | `{ resume_data, condensed, notes }` |
| `POST /api/v1/resumes/studio/improve-bullet` | Rewrite a resume bullet with impact/metrics | `{ bullet, role?, context? }` | `{ improved, variants }` |
| `POST /api/v1/resumes/studio/generate-summary` | Generate a tailored professional summary | `{ resume_data, target_role? }` | `{ summary }` |

Existing endpoints (`GET /resumes`, `POST /resumes`, `GET /resumes/{id}`, `PATCH /resumes/{id}`, `DELETE /resumes/{id}`) already support arbitrary `data: dict` JSON and `template_id: str(80)` — **no database schema migration is required**.

---

## 5. Frontend Integration Map (`nitya-cloud-tech/src/`)

- **Navigation (`src/Components/shell/learner-shell.tsx`)**: Add `{ href: "/dashboard/ai-resume-builder", label: "AI Resume Builder", icon: FileText }` under `AI tools` (keeping `/dashboard/resume` intact).
- **Route (`src/app/dashboard/ai-resume-builder/page.tsx`)**: Authenticated workspace inside `LearnerShell` with:
  - Saved Resumes Drawer / Manager (New, Load, Duplicate, Delete, Save indicator).
  - Upload & Extraction Review (`UploadModal` + `ExtractionReviewModal`).
  - Template Gallery (100 templates, 10 category tabs, `ScaledTemplatePreview`).
  - 3-phase Studio (`Edit`, `Design & Templates`, `ATS & Export`) with live `A4PageSheet` preview.
- **BFF Proxy (`src/lib/proxyPaths.ts`)**: Existing `TOP_LEVEL_PREFIXES` already allows `resumes`, so `/api/user/proxy/resumes/studio/*` works through `resolveUserProxyTarget` automatically (verify `FormData` multipart forwarding in `src/app/api/user/proxy/[...path]/route.ts`).
