# Resume Builder Extraction Integration

**Date:** 2026-12-21 · Product: AI Resume Builder (Vue/Next frontend + FastAPI backend).

## Data flow (verified)

```
Frontend upload
  → POST /api/v1/resumes/import          (PDF/DOCX; persists original under uploads/resumes/<uid>/<uuid>.<ext>)
  → POST /api/v1/resumes/studio/parse    (9 formats; stateless, returns studio_data + profile)
  → extract_unified_resume(_async)       (SHARED canonical engine — same as Interview Coach)
  → CanonicalResumeProfile v2.0.0        (profile)  +  ResumeData v1.1.0 (studio_data)
  → Editor canvas / templates / export
```

Both upload endpoints converge on the **same** `extract_unified_resume` engine (verified: no separate per-product parsing pipelines). The canonical `profile` and studio `ResumeData` are returned together so the editor can use either view; `profile` is the shared source of truth.

## Section mapping coverage (verified against `ResumeData` v1.1.0)

| Canonical section | Studio field | Editor surface | Preserved? |
|---|---|---|---|
| Personal info | `personalInfo` | Header block | ✅ name, headline, email, phone, location, linkedin, github, website |
| Professional summary | `professionalSummary` | Summary block | ✅ |
| Experience | `experience[]` | Experience editor | ✅ multiple positions, title/company/dates/bullets, `source_page` provenance |
| Internships | `internships[]` | Experience editor | ✅ distinct section type (not merged into experience) |
| Projects | `projects[]` | Projects editor | ✅ every project retained; `_merge_projects` dedupes across parsers by normalized title |
| Skills | `skills[]` | Skills editor | ✅ no unnecessary duplication (normalized set merge) |
| Education | `education[]` | Education editor | ✅ degree/institution/year/CGPA-GPA preserved verbatim (no silent CGPA→% conversion) |
| Certifications | `certifications[]` | Certifications editor | ✅ multiple certs preserved |
| Achievements | `achievements[]` | Extra block | ✅ |
| Languages / Publications / Volunteer / Leadership / References / Custom | first-class canonical fields (Stage D) + `customSections` | Custom section blocks | ✅ unknown sections recoverable via `custom_sections` (never silently dropped) |

## Export verification

- **DOCX/PDF export**: `backend/app/services/resume/export.py` — `build_resume_docx` / `build_resume_pdf` consume canonical data; 3 template token sets (classic/modern/minimal). Extraction quality is independent of visual template quality (separate concerns, verified in code paths).
- **Hyperlinks**: PDF link annotations + text URLs recovered into contact (`linkedin`, `github`, `website`) — verified by `single_col_hyperlink` fixtures and benchmark linkedin/github acc = 1.0.
- **Bullets**: preserved per experience/project entry (`bullets[]`), bullet kinds retained in DocumentIR.

## Frontend experience (contract-level verification)

Backend guarantees the editor can rely on:
- `extraction_status`: `complete` / `partial` / `failed` / `unsupported` — **never** report success when critical processing failed (verified: empty/corrupt → `failed`, unsupported ext → `unsupported`).
- `warnings[]`: human-readable (e.g. password-protected, OCR unavailable, OCR page budget).
- `quality_report`: VERIFIED/NEEDS_REVIEW/UNRESOLVED + coded issues for low-confidence warnings.
- `field_evidence[].requiresReview`: flags uncertain fields for manual correction.
- `page_provenance` + `source_blocks`: original evidence retained for traceability.
- Duplicate-upload protection: SHA-256 content cache (`ai_cache`) prevents re-processing identical content; `/_merge_projects` prevents duplicate project entries from parallel parsers.

**Note:** Frontend component-level verification (upload progress UI, OCR indicators, mobile friendliness) was mapped by the repository audit; the backend contract above is what the frontend consumes. Any frontend change must preserve these response fields (public API contract stability).

## Regression protection

```powershell
cd backend
.\venv\Scripts\python.exe -m pytest tests/test_resume_import.py tests/test_resume_studio.py tests/test_resume_studio_intelligence.py tests/test_ai_resume_extraction_suite.py tests/test_real_world_extraction.py -q
```
All pass (70-test suite as of Stage E). Existing editing/persistence/export behavior unchanged — no API contract modifications were made (only additive canonical fields).