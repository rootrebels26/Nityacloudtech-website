# Bounded Agentic Extraction Workflow

Rather than introducing uncontrolled autonomous agents or heavy LangGraph dependencies, Nitya CloudTech implements a **deterministic, bounded 10-stage pipeline** across `unified_extractor.py`, `document_ir.py`, `ocr.py`, `vision_extractor.py`, `knowledge_graph.py`, and `extraction_quality.py`:

```mermaid
flowchart TD
    A["1. Upload Profiler & Signature Guard"] --> B["2. Layout-Aware Extraction Router"]
    B --> C["3. Native PDF/DOCX/TXT/RTF Parser"]
    B --> D["4. Per-Page Tesseract 5.4 OCR"]
    C --> E["5. Document IR (BBox + Page + Region)"]
    D --> E
    E --> F["6. Deterministic Section Extraction"]
    F --> G{"Confidence Gate"}
    G -->|"High Conf"| I["9. Knowledge Graph + Quality Audit"]
    G -->|"Uncertain (Opt-In)"| H["7. Selective Gemma Vision (max 2 pages)"]
    H --> I
    I --> J["10. Canonical Schema v2.0.0 Output"]
```

## Safeguards
- **Strict Caps:** `MAX_UPLOAD_BYTES = 10 MB`, `MAX_OCR_PAGES = 20`, `MAX_VISION_PAGES = 2`.
- **Safe Merge:** Never overwrites reliable native values; logs disagreements in `field_conflicts`.
- **Deterministic Quality Statuses:** `VERIFIED`, `NEEDS_REVIEW`, `UNRESOLVED` (never trusts LLM self-reported confidence).
- **Zero-Cost Default:** Clean native resumes execute with `0` LLM calls and `0` Vision calls.
