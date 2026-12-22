# AI Resume Builder — Market Feature Gap Analysis

**Date:** 2026-12-22

| Capability | Current Implementation | Market Benchmark (Rezi / Teal / Kickresume / Enhancv) | Gap | Action |
|---|---|---|---|---|
| **Resume Parsing** | Unified 9-format extractor + Vision OCR fallback + quality validation | Multi-format PDF/DOCX/OCR parsing with confidence warnings | Native Tesseract missing on Windows host | Vision OCR fallback active; install Tesseract in prod Linux container |
| **Plan & Quota Enforcement** | Authoritative server-side `UsageReservation` + `EntitlementGrant` + plan-exhausted UI | Hard credit/export gating with upgrade prompts | Previously bypassed on `/studio/parse` & `/import` | **Fixed & Verified** (`402` on all exhausted/expired routes) |
| **AI Writing & Tailoring** | Grounded summary, bullet/project improvement, JD tailoring, smart 1/2-page condense | Real-time bullet/JD tailoring without fabrication | Live LLM quality depends on external provider uptime | Deterministic fallback + grounded prompts in place |
| **ATS & JD Analysis** | Keyword match, section scores, missing keywords, dynamic recalculation | Transparent keyword & formatting diagnostics | Employer-specific ATS algorithms are proprietary | Clearly framed as compatibility guidance |
| **Templates & Export** | Multi-template A4 canvas + searchable PDF & DOCX export | Pixel-consistent PDF & Word exports | Live browser print vs server PDF parity | Server PDF (`%PDF-`) & DOCX (`PK`) verified |
| **Security & Isolation** | Owner-scoped `_owned()`, UUID private storage, magic-byte validation | Strict tenant isolation | None critical | **Verified** (`404` cross-user) |
