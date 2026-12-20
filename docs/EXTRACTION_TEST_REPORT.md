# Resume Extraction Test Report (v2.0.0)

**Date:** 2026-12-20  
**Engine:** `unified-2.0.0` | **Schema:** `2.0.0` (`backend/app/services/resume/schema.py`)

## 1. 100-Resume Synthetic Benchmark (`test_universal_benchmark_100.py`)
- **Command:** `.\venv\Scripts\pytest.exe tests\test_universal_benchmark_100.py ...` (exit code `0`)
- **Measured Output:**
  `schema_ok=100/100 | email_acc=1.000 | phone_acc=1.000 | project_recall=1.000 (235/235) | hallucinated_phone=0 | hallucinated_cgpa=0 | avg_ms=76.6ms`

## 2. Real-World Public GitHub PDFs (8/8 Schema v2.0.0 Valid)
| File | Pages | Layout | Name | Email | Skills | Exp | Proj | Edu |
| :--- | :---: | :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| `awesome_cv.pdf` | 5 | `single_column` | `Claud D. Park` | `posquit0.bj@gmail.com` | 32 | 1 | 4 | 1 |
| `awesome_resume.pdf` | 3 | `single_column` | `Byungjin Park` | `posquit0.bj@gmail.com` | 10 | 1 | 4 | 1 |
| `rendercv_classic.pdf` | 2 | `multi_column` | `John Doe` | `john.doe@email.com` | 28 | 1 | 3 | 1 |
| `rendercv_engineering.pdf` | 3 | `single_column` | `John Doe` | `john.doe@email.com` | 31 | 5 | 3 | 2 |
| `rendercv_moderncv.pdf` | 3 | `single_column` | `John Doe` | `john.doe@email.com` | 32 | 5 | 3 | 2 |
| `rendercv_resumes.pdf` | 3 | `single_column` | `John Doe` | `john.doe@email.com` | 28 | 5 | 3 | 2 |
| `rendercv_sb2nov.pdf` | 3 | `multi_column` | `John Doe` | `john.doe@email.com` | 31 | 2 | 3 | 2 |
| `sb2nov_resume.pdf` | 1 | `single_column` | `Sourabh Bajaj` | `sourabh@sourabhbajaj.com` | 9 | 3 | 1 | 2 |

## 3. Real Tesseract `5.4.0.20240606` OCR Verification (6 Fixtures + Failure Modes)
| Fixture | Status | Precision | Recall | F1 | Confidence | Latency |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `1_scanned_1p_pdf` | `complete` | `1.000` | `1.000` | `1.000` | `0.942` | `1,247.1 ms` |
| `2_scanned_2p_pdf` | `complete` | `1.000` | `1.000` | `1.000` | `0.942` | `2,110.0 ms` |
| `3_mixed_2p_pdf` | `complete` | `1.000` | `1.000` | `1.000` | `0.969` | `879.6 ms` |
| `4_png_image` | `complete` | `1.000` | `1.000` | `1.000` | `0.942` | `955.8 ms` |
| `5_jpeg_image` | `complete` | `1.000` | `1.000` | `1.000` | `0.942` | `960.6 ms` |
| `6_rotated_90deg` | `ok` | `1.000` | `1.000` | `1.000` | `0.942` | `3,325.5 ms` |

- End-to-end provenance propagation verified (`PROVENANCE_PROPAGATION_OK`, exit code `0`):
  - Digital PDF → `ocr_used=False`, `extraction_method="native"`, `confidence=1.0`.
  - Scanned 2-page PDF → `ocr_used=True`, `extraction_method="ocr"`, `confidence=0.928`, 2 page entries.
  - Mixed 2-page PDF → `ocr_used=True`, `extraction_method="hybrid"`, `confidence=0.96`, p1=`native`, p2=`ocr`.

## 4. Long-Document Chunking, Malformed JSON & Security Boundaries
- Chunk coverage verified for `1, 2, 5, 8, 9, 12, 20` chunks (`unprocessed_chars=0` through 8 chunks / `33,900` chars; `partial=True` for 9/12/20).
- Malformed AI JSON recovery (`extract_json`): valid, markdown-fenced, and prose-wrapped JSON recovered; truncated, empty, prose-only, and array responses safely raise `AIProviderError`.
- Upload boundaries (`MAX_UPLOAD_BYTES = 10 MB`): `below_10mb` & `exact_10mb` accepted; `above_10mb` rejected (`failed/oversized`); `empty` rejected (`failed/empty`); `fake.pdf` (`MZ...`) rejected (`unsupported`).
