# Advanced Document AI Technology Research

**Date:** 2026-12-21  
**Target Deployment:** Nitya CloudTech (FastAPI + MySQL + Next.js, Render 512 MB RAM tier)

## Candidate Evaluation Matrix

| Technology | License | Compute / RAM | Strengths | Risks for Nitya CloudTech | Decision |
|---|---|---|---|---|---|
| **PyMuPDF + `python-docx` + Tesseract 5.4** *(existing)* | AGPL/MIT/Apache-2.0 | CPU only, **< 120 MB** | Fast (`82.6 ms` native PDF avg), `103/108` pass, zero GPU | Minor diacritic drift on `q=45` compressed scans | **KEEP (Primary)** |
| **IBM Docling** | MIT | Heavy ML models, **1.5–4 GB RAM** | Strong layout/table modeling | Exceeds 512 MB RAM tier; slow cold start | **DEFER** (evaluate on dedicated worker if needed) |
| **Datalab Marker** | GPL-3.0 / commercial restrictions | GPU recommended, **3–8 GB VRAM** | High PDF-to-Markdown quality | GPL licensing risk + GPU requirement | **REJECT** |
| **PaddleOCR PP-StructureV3 / VL** | Apache-2.0 | **1–3 GB RAM** | Strong multilingual & table OCR | Heavy ONNX/Paddle runtime; overkill for English-first resumes | **DEFER** |
| **Unstructured** | Apache-2.0 | Moderate–Heavy | Many connectors | Unneeded bloat for PDF/DOCX/image resumes | **REJECT** |
| **LangChain / LangGraph** | MIT | Light–Moderate | Standardized chains/state graphs | Unnecessary abstraction layer over existing bounded Python pipeline | **REJECT** (keep bounded native orchestration) |
| **Microsoft GraphRAG** | MIT | Very heavy (LLM-intensive indexing) | Corpus-wide knowledge discovery | High token cost per single resume; wrong problem scale | **REJECT** (replaced by typed JSON graph) |
| **Doc-parse** | Varies | Light | Simple parsing | Less mature than existing `unified_extractor.py` | **REJECT** |

## Installed Runtime Verification
Confirmed absent in backend venv (zero bloat added): `docling`, `marker`, `paddleocr`, `unstructured`, `langchain`, `langgraph`, `graphrag`, `neo4j`, `chromadb`, `torch`.
