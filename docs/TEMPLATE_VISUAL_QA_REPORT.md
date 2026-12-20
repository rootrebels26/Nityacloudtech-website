# Template Visual QA Report

**Date:** 2026-12-20

## Discovered Template Inventory
- **`templatesList.js`:** **130** unique user-facing templates across **13 categories** (`aiml`, `ats`, `business`, `creative`, `data`, `developer`, `executive`, `infra`, `lead`, `maang`, `minimalist`, `modern`, `student`).
- **`templateRegistry.js`:** **240** `"id"` occurrences (**143** unique IDs including category entries, 100 Canva-style role templates, and pro layout variants).
- **Backend `export.py`:** **3** server-side templates (`classic`, `modern`, `minimal`).

## Code-Level Section Binding Status — **PASS**
- All **13/13** canonical sections are bound in `DynamicResumeCanvas.jsx` (verified after adding `renderInternships()`, `renderVolunteer()`, and `{ sectionTitle, items }` support in `renderCustomSections()`):
  `personalInfo`, `professionalSummary`, `education`, `experience`, `internships`, `projects`, `skills`, `certifications`, `achievements`, `languages`, `publications`, `volunteerExperience`, `customSections`.

## Visual Screenshot & Office Rendering Status — **NOT VERIFIED**
- **130-template Playwright screenshots:** **`NOT VERIFIED`** (requires running authenticated Next.js + FastAPI servers; not executed in this turn).
- **LibreOffice DOCX rendering:** **`NOT VERIFIED`** (`soffice.exe` not installed locally).
- **Microsoft Word DOCX rendering:** **`NOT VERIFIED`** (`WINWORD.EXE` installed; sandboxed COM returned `80070005 Access is denied`; unsandboxed headless COM hung after `60s`).
- **Automated Backend PDF/DOCX 60-Pair Raster Gate (`classic`, `modern`, `minimal`):** **`PASS`** (`dim_errors=0, blank_pages=0, parity_errors=0, min_ink=0.0180`).
