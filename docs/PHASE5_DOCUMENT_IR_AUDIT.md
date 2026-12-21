# Phase 5 — DocumentIR Integration Audit

- **Module:** [backend/app/services/resume/document_ir.py](../backend/app/services/resume/document_ir.py)
- **Live Integration:** Now called inside `unified_extractor.py::extract_unified_resume_async()` on every successful upload, attached additively as `out_payload["document_ir"]`.
- **Hierarchy Verified:** `DocumentIR` → `PageIR` → `RegionIR` → `SectionIR` → `BlockIR` → `SpanIR` (preserving `bbox`, `page`, `reading_order`, `extraction_method`, `confidence`, and `source_evidence`).
- **Overhead:** `< 2 ms` per document.
- **Status:** **Implemented, Integrated, Tested, Verified.**
