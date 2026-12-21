# Interview Security Audit

- **Upload Boundary:** `10 MB` cap, signature verification via `_detect_universal_kind()`, rejects disguised executables (`MZ`/`ELF`), corrupt PDFs/PNGs, empty files, and password-protected PDFs (`6/6` negative tests passed).
- **Prompt Injection Defense:** Resumes and job descriptions treated as untrusted data; tested with explicit override payloads (`EDGE-INJECTION`: `0` hijacks / `0` hallucinations).
- **Privacy & Ownership:** Per-user directory isolation, `_owned()` IDOR checks on interviews/resumes/reports, zero API keys or full resume contents logged.
