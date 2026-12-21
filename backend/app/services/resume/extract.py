"""Resume text extraction: PDF (PyMuPDF), DOCX (python-docx) and optional OCR.

Everything here is local: no paid OCR service, no AI call. A scanned PDF is
OCR'd only when the ``tesseract`` binary is installed; otherwise the caller
receives an explicit ``ocr_unavailable`` warning instead of invented text.

No field is ever fabricated. A section that cannot be found is returned empty
with a low confidence, and the UI is expected to let the candidate type it in.
"""
from __future__ import annotations

import io
import logging
import re
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

logger = logging.getLogger("nitya.resume")

MAX_TEXT_CHARS = 200_000
OCR_MIN_CHARS = 40

EMAIL_RE = re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")
PHONE_RE = re.compile(
    r"(?:(?:\+|00)\d{1,3}[\s\-]?)?(?:\(?\d{3,5}\)?[\s\-]?)?\d{3}[\s\-]?\d{3,4}"
)
LINKEDIN_RE = re.compile(r"(?:https?://)?(?:www\.)?linkedin\.com/[A-Za-z0-9_\-/%.]+", re.I)
GITHUB_RE = re.compile(r"(?:https?://)?(?:www\.)?github\.com/[A-Za-z0-9_\-/%.]+", re.I)
URL_RE = re.compile(r"https?://[^\s,;)]+", re.I)

SECTION_ALIASES = {
    "summary": (
        "summary",
        "professional summary",
        "executive summary",
        "career summary",
        "profile",
        "objective",
        "about me",
        "about",
        "career objective",
    ),
    "skills": (
        "skills",
        "technical skills",
        "core competencies",
        "core skills",
        "key skills",
        "technologies",
        "tech stack",
        "technical stack",
        "skills & tools",
        "tools & technologies",
        "core toolkit",
        "toolkit",
    ),
    "experience": (
        "experience",
        "work experience",
        "professional experience",
        "work history",
        "career history",
        "career journey",
        "appointments & experience",
        "employment",
        "employment history",
        "internships",
        "internship experience",
    ),
    "education": (
        "education",
        "academics",
        "academic background",
        "academic qualifications",
        "educational qualifications",
        "qualifications",
    ),
    "projects": (
        "projects",
        "key projects",
        "selected projects",
        "selected work",
        "personal projects",
        "academic projects",
        "technical projects",
    ),
    "certifications": (
        "certifications",
        "certificates",
        "licenses",
        "licenses & certifications",
        "courses & certifications",
    ),
    "achievements": (
        "achievements",
        "awards",
        "honors",
        "honors & awards",
        "accomplishments",
        "publications",
        "positions of responsibility",
    ),
}


@dataclass
class Extraction:
    text: str = ""
    kind: str = "unknown"
    pages: int = 0
    ocr_used: bool = False
    warnings: List[str] = field(default_factory=list)


def _canonical_heading(line: str) -> Optional[str]:
    lowered = line.strip().rstrip(":").lower()
    for key, aliases in SECTION_ALIASES.items():
        if lowered in aliases:
            return key
    for key, aliases in SECTION_ALIASES.items():
        if any(lowered.startswith(alias) for alias in aliases):
            return key
    return None


def _looks_like_heading(line: str) -> bool:
    stripped = line.strip().rstrip(":")
    if not stripped or len(stripped) > 45:
        return False
    if _canonical_heading(stripped):
        return True
    letters = [c for c in stripped if c.isalpha()]
    return bool(letters) and all(c.isupper() for c in letters) and len(letters) > 3


def detect_kind(filename: str, data: bytes) -> str:
    """Identify the document from its *content*, never from the extension alone.

    Returns ``pdf``, ``docx``, ``mismatch`` (an extension we accept but content
    that does not match) or ``unknown``.
    """
    if data.startswith(b"%PDF-"):
        return "pdf"
    if data.startswith(b"PK\x03\x04"):
        return "docx"
    name = (filename or "").lower()
    if name.endswith((".pdf", ".docx")):
        return "mismatch"
    return "unknown"


_OCR_KEYWORD_RES = {
    "linkedin": re.compile(r"link\s*[eé]\s*d\s*[ií]\s*n", re.IGNORECASE),
    "github": re.compile(r"g\s*i\s*t\s*h\s*u\s*b", re.IGNORECASE),
}
_OCR_URL_TOKEN = re.compile(r"^[A-Za-z0-9./\-_:%?=&#~]+$")
_OCR_OTHER_DOMAINS = {
    "linkedin": ("github.com",),
    "github": ("linkedin.com",),
}


def recover_ocr_social_links(text: str) -> Dict[str, str]:
    """Recover LinkedIn/GitHub URLs from OCR text where URLs may be space-broken.

    Tesseract frequently inserts spaces inside URLs on scanned resumes (e.g.
    ``linkedin.com/in/priya nair-data`` or ``Linked In com/in/x``). This matches
    the platform keyword (tolerating OCR noise), joins the following URL-like
    tokens, and extracts the platform URL. The recovered URL is always
    reconstructible from source text (never invented); scheme is normalized to
    https when absent.
    """
    result: Dict[str, str] = {"linkedin": "", "github": ""}
    if not text or not text.strip():
        return result
    for platform, kw_re in _OCR_KEYWORD_RES.items():
        m = kw_re.search(text)
        if not m:
            continue
        tail = text[m.end():m.end() + 160].lstrip()
        kept: List[str] = []
        for tok in tail.split():
            if not _OCR_URL_TOKEN.match(tok):
                break
            if any(d in tok.lower() for d in _OCR_OTHER_DOMAINS[platform]):
                break
            joined = "".join(kept)
            has_punct = bool(re.search(r"[./\-_%:?=&#~]", tok))
            if not has_punct and not (joined and joined[-1] in "/."):
                break
            kept.append(tok)
            if len(kept) >= 8:
                break
        candidate = platform + "".join(kept)
        candidate = candidate.replace(f"{platform}com/", f"{platform}.com/")
        url_m = re.search(rf"{platform}\.com/[A-Za-z0-9_\-/%.]+", candidate, re.IGNORECASE)
        if not url_m or len(url_m.group(0)) < 12:
            continue
        url = url_m.group(0)
        if not url.startswith(("http://", "https://")):
            url = "https://" + url
        result[platform] = url[:200]
    return result


def _extract_pdf(data: bytes) -> Tuple[str, int, List[str]]:
    import fitz  # PyMuPDF

    document = fitz.open(stream=data, filetype="pdf")
    pages: List[str] = []
    try:
        for page in document:
            blocks = page.get_text("blocks") or []
            text_blocks = [b for b in blocks if len(b) >= 5 and str(b[4]).strip() and (len(b) < 7 or b[6] == 0)]
            if text_blocks and page.rect.width > 0:
                mid_x = page.rect.width * 0.48
                # Detect genuine 2-column layout: multiple blocks starting cleanly on both sides
                left = [b for b in text_blocks if b[2] <= mid_x + 30]
                right = [b for b in text_blocks if b[0] >= mid_x - 30]
                if len(left) >= 2 and len(right) >= 2 and len(left) + len(right) >= len(text_blocks) * 0.7:
                    left_sorted = sorted(left, key=lambda b: (round(b[1], 1), round(b[0], 1)))
                    right_sorted = sorted(right, key=lambda b: (round(b[1], 1), round(b[0], 1)))
                    ordered = left_sorted + [b for b in right_sorted if b not in left_sorted]
                    pages.append("\n".join(str(b[4]).strip() for b in ordered))
                    continue
            pages.append(page.get_text("text") or "")
        page_count = document.page_count
    finally:
        document.close()
    return "\n".join(pages), page_count, []


def _extract_pdf_ocr(data: bytes) -> Tuple[str, List[str]]:
    """Render pages to images and OCR them. Returns ("", [warning]) if unavailable."""
    try:
        import pytesseract
        from PIL import Image
    except ImportError:
        return "", ["ocr_unavailable: install pytesseract and Pillow"]

    import fitz

    chunks: List[str] = []
    document = fitz.open(stream=data, filetype="pdf")
    try:
        for page in document:
            pixmap = page.get_pixmap(dpi=200)
            image = Image.frombytes("RGB", (pixmap.width, pixmap.height), pixmap.samples)
            try:
                chunks.append(pytesseract.image_to_string(image))
            except Exception as exc:  # noqa: BLE001 - binary missing/misconfigured
                logger.info("OCR unavailable: %s", exc)
                return "\n".join(chunks), [
                    "ocr_unavailable: the Tesseract binary is not installed"
                ]
    finally:
        document.close()
    return "\n".join(chunks), []


def _extract_docx(data: bytes) -> Tuple[str, int, List[str]]:
    from docx import Document

    document = Document(io.BytesIO(data))
    parts: List[str] = [p.text for p in document.paragraphs]
    for table in document.tables:
        for row in table.rows:
            cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            if cells:
                parts.append(" | ".join(cells))
    return "\n".join(parts), len(document.paragraphs), []


def extract(filename: str, data: bytes) -> Extraction:
    """Extract plain text from a PDF or DOCX resume (never invents content)."""
    kind = detect_kind(filename, data)
    result = Extraction(kind=kind)

    if kind == "pdf":
        try:
            text, pages, warnings = _extract_pdf(data)
        except Exception as exc:  # noqa: BLE001 - malformed/corrupt PDF
            logger.info("PDF parse failed: %s", exc)
            result.warnings.append("unreadable_pdf")
            return result
        result.pages = pages
        result.warnings.extend(warnings)
        if len(text.strip()) < OCR_MIN_CHARS:
            ocr_text, ocr_warnings = _extract_pdf_ocr(data)
            result.warnings.extend(ocr_warnings)
            if ocr_text.strip():
                result.ocr_used = True
                text = ocr_text
            elif not ocr_warnings:
                result.warnings.append("no_text_layer: the PDF may be blank")
        result.text = text[:MAX_TEXT_CHARS]
    elif kind == "docx":
        try:
            text, paragraphs, warnings = _extract_docx(data)
        except Exception as exc:  # noqa: BLE001 - malformed/corrupt DOCX
            logger.info("DOCX parse failed: %s", exc)
            result.warnings.append("unreadable_docx")
            return result
        result.pages = 1
        result.warnings.extend(warnings)
        result.text = text[:MAX_TEXT_CHARS]
    else:
        result.warnings.append(kind)
    return result

