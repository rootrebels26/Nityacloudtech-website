"""Production page-level OCR service using PyMuPDF + Pillow + pytesseract.

Design principles:
- Native PDF text is ALWAYS preferred per page; OCR runs only on pages whose
  embedded text falls below ``OCR_MIN_NATIVE_CHARS``.
- Zero Poppler dependency: PyMuPDF renders pages directly to RGB pixmaps.
- Hard safety caps on page count, image dimensions, pixel count, and per-page
  OCR timeout so untrusted uploads cannot exhaust CPU or memory.
- Never logs extracted resume text and never fabricates text when Tesseract
  is unavailable or fails.
"""
from __future__ import annotations

import io
import logging
import os
import shutil
from typing import Any, Dict, List, Optional, Tuple

logger = logging.getLogger("nitya.resume.ocr")

OCR_MIN_NATIVE_CHARS = 40
MAX_OCR_PAGES = 20
MAX_IMAGE_DIM = 8000
MAX_IMAGE_PIXELS = 25_000_000  # 25 MP decompression-bomb guard
OCR_DEFAULT_TIMEOUT = 15
OCR_DEFAULT_LANG = "eng"
OCR_RENDER_DPI = 200

_CANDIDATE_PATHS = (
    r"C:\Program Files\Tesseract-OCR\tesseract.exe",
    r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
    "/usr/bin/tesseract",
    "/usr/local/bin/tesseract",
)


def find_tesseract_binary() -> Optional[str]:
    """Locate the Tesseract executable without raising."""
    env_cmd = (os.getenv("TESSERACT_CMD") or "").strip()
    if env_cmd and os.path.isfile(env_cmd):
        return env_cmd
    found = shutil.which("tesseract")
    if found:
        return found
    for path in _CANDIDATE_PATHS:
        if os.path.isfile(path):
            return path
    return None


def tesseract_status() -> Dict[str, Any]:
    """Return safe OCR health metadata (never crashes the backend)."""
    binary = find_tesseract_binary()
    if not binary:
        return {"available": False, "path": None, "version": None}
    version = None
    try:
        import pytesseract

        pytesseract.pytesseract.tesseract_cmd = binary
        version = str(pytesseract.get_tesseract_version())
    except Exception as exc:  # noqa: BLE001
        logger.warning("Tesseract binary found but version check failed: %s", type(exc).__name__)
        return {"available": False, "path": binary, "version": None}
    return {"available": True, "path": binary, "version": version}


def preprocess_image_for_ocr(image: Any) -> Tuple[Optional[Any], Optional[str]]:
    """Safely validate and enhance a PIL Image for Tesseract OCR."""
    from PIL import Image, ImageEnhance, ImageOps

    if image is None:
        return None, "empty_image"
    w, h = image.size
    if w <= 0 or h <= 0:
        return None, "empty_image"
    if w > MAX_IMAGE_DIM or h > MAX_IMAGE_DIM or (w * h) > MAX_IMAGE_PIXELS:
        return None, f"image_too_large: {w}x{h} exceeds safety cap"

    # Respect EXIF orientation tags from mobile/scanned photos
    try:
        img = ImageOps.exif_transpose(image)
    except Exception:  # noqa: BLE001
        img = image

    # Upscale very low-res scans gently (capped at MAX_IMAGE_DIM)
    w, h = img.size
    if max(w, h) < 1000:
        scale = min(2.0, 1200.0 / max(1, max(w, h)))
        nw, nh = int(w * scale), int(h * scale)
        if nw <= MAX_IMAGE_DIM and nh <= MAX_IMAGE_DIM and (nw * nh) <= MAX_IMAGE_PIXELS:
            img = img.resize((nw, nh), Image.LANCZOS)

    gray = img.convert("L")
    # Never use autocontrast cutoff > 0 on sparse white resume pages: the darkest
    # 1% of pixels IS the text itself and clipping it wipes out JPEG-compressed lines.
    gray = ImageEnhance.Contrast(gray).enhance(1.15)
    return gray, None


def ocr_image(
    image: Any,
    *,
    page_num: int = 1,
    lang: str = OCR_DEFAULT_LANG,
    timeout: int = OCR_DEFAULT_TIMEOUT,
) -> Dict[str, Any]:
    """Run Tesseract OCR on a single PIL Image with timeout & word-level confidence."""
    try:
        import pytesseract
        from pytesseract import Output
    except ImportError:
        return {
            "page": page_num,
            "method": "ocr",
            "text": "",
            "confidence": None,
            "status": "ocr_unavailable",
            "warning": "ocr_unavailable: pytesseract is not installed",
        }

    binary = find_tesseract_binary()
    if not binary:
        return {
            "page": page_num,
            "method": "ocr",
            "text": "",
            "confidence": None,
            "status": "ocr_unavailable",
            "warning": "ocr_unavailable: Tesseract binary is not installed",
        }
    pytesseract.pytesseract.tesseract_cmd = binary

    processed, prep_err = preprocess_image_for_ocr(image)
    if prep_err:
        return {
            "page": page_num,
            "method": "ocr",
            "text": "",
            "confidence": None,
            "status": "ocr_failed",
            "warning": prep_err,
        }

    try:
        data = pytesseract.image_to_data(
            processed,
            lang=lang,
            timeout=timeout,
            output_type=Output.DICT,
        )
    except RuntimeError as exc:
        msg = str(exc).lower()
        if "timeout" in msg:
            return {
                "page": page_num,
                "method": "ocr",
                "text": "",
                "confidence": None,
                "status": "ocr_failed",
                "warning": f"ocr_timeout: page {page_num} exceeded {timeout}s limit",
            }
        return {
            "page": page_num,
            "method": "ocr",
            "text": "",
            "confidence": None,
            "status": "ocr_failed",
            "warning": f"ocr_failed: {type(exc).__name__}",
        }
    except Exception as exc:  # noqa: BLE001
        logger.warning("OCR failed on page %d: %s", page_num, type(exc).__name__)
        return {
            "page": page_num,
            "method": "ocr",
            "text": "",
            "confidence": None,
            "status": "ocr_failed",
            "warning": f"ocr_failed: {type(exc).__name__}",
        }

    def _decode_ocr_data(ocr_dict: Dict[str, Any]) -> Tuple[str, Optional[float]]:
        words = ocr_dict.get("text") or []
        confs = ocr_dict.get("conf") or []
        blocks = ocr_dict.get("block_num") or []
        pars = ocr_dict.get("par_num") or []
        lines = ocr_dict.get("line_num") or []
        grouped: Dict[Tuple[int, int, int], List[str]] = {}
        valid_confs: List[float] = []
        for idx, word in enumerate(words):
            w_str = str(word or "").strip()
            if not w_str:
                continue
            key = (
                int(blocks[idx]) if idx < len(blocks) else 0,
                int(pars[idx]) if idx < len(pars) else 0,
                int(lines[idx]) if idx < len(lines) else 0,
            )
            grouped.setdefault(key, []).append(w_str)
            try:
                c_val = float(confs[idx])
                if c_val >= 0:
                    valid_confs.append(c_val)
            except (ValueError, TypeError, IndexError):
                pass
        t_out = "\n".join(" ".join(ws) for ws in grouped.values()).strip()
        a_conf = round(sum(valid_confs) / (len(valid_confs) * 100.0), 3) if valid_confs else None
        return t_out, a_conf

    text_out, avg_conf = _decode_ocr_data(data)

    # Auto-rotate sideways/upside-down scans using Tesseract OSD when confidence is low
    if (avg_conf is None or avg_conf < 0.65) and lang == OCR_DEFAULT_LANG:
        try:
            osd = pytesseract.image_to_osd(processed, output_type=Output.DICT, timeout=min(5, timeout))
            rot_angle = int(osd.get("rotate") or 0)
            if rot_angle in (90, 180, 270):
                rotated = processed.rotate(-rot_angle, expand=True, fillcolor=255)
                rot_data = pytesseract.image_to_data(
                    rotated,
                    lang=lang,
                    timeout=timeout,
                    output_type=Output.DICT,
                )
                r_text, r_conf = _decode_ocr_data(rot_data)
                if r_text and (r_conf or 0.0) > (avg_conf or 0.0):
                    text_out, avg_conf = r_text, r_conf
        except Exception:  # noqa: BLE001 - OSD unavailable or low-contrast page
            pass

    return {
        "page": page_num,
        "method": "ocr",
        "text": text_out,
        "confidence": avg_conf,
        "status": "ok",
        "warning": None,
    }


def extract_image_bytes_with_ocr(
    content: bytes,
    *,
    lang: str = OCR_DEFAULT_LANG,
    timeout: int = OCR_DEFAULT_TIMEOUT,
) -> Dict[str, Any]:
    """Validate and OCR a standalone PNG/JPEG/WEBP image upload."""
    from PIL import Image, UnidentifiedImageError

    if not content:
        return {
            "text": "",
            "pages": 0,
            "ocr_used": False,
            "status": "failed",
            "page_provenance": [],
            "warnings": ["empty_image"],
        }
    try:
        with Image.open(io.BytesIO(content)) as img:
            img.load()
            res = ocr_image(img, page_num=1, lang=lang, timeout=timeout)
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        return {
            "text": "",
            "pages": 0,
            "ocr_used": False,
            "status": "failed",
            "page_provenance": [],
            "warnings": [f"unreadable_image: {type(exc).__name__}"],
        }

    warnings = [res["warning"]] if res.get("warning") else []
    if res["status"] == "ocr_unavailable":
        status = "ocr_unavailable"
    elif res["status"] == "ocr_failed":
        status = "ocr_failed"
    elif res["text"].strip():
        status = "complete"
    else:
        status = "failed"
        warnings.append("no_text_detected")

    return {
        "text": res["text"],
        "pages": 1,
        "ocr_used": res["status"] == "ok" and bool(res["text"].strip()),
        "status": status,
        "page_provenance": [
            {
                "page": 1,
                "method": "ocr",
                "confidence": res["confidence"],
                "char_count": len(res["text"]),
                "status": res["status"],
            }
        ],
        "warnings": warnings,
    }


def extract_pdf_pages_with_ocr(
    data: bytes,
    *,
    lang: str = OCR_DEFAULT_LANG,
    max_pages: int = MAX_OCR_PAGES,
    timeout: int = OCR_DEFAULT_TIMEOUT,
) -> Dict[str, Any]:
    """Hybrid per-page PDF extractor: native text first, OCR only where needed."""
    import fitz
    from PIL import Image

    try:
        doc = fitz.open(stream=data, filetype="pdf")
    except Exception as exc:  # noqa: BLE001
        return {
            "text": "",
            "pages": 0,
            "ocr_used": False,
            "status": "failed",
            "page_provenance": [],
            "warnings": [f"unreadable_pdf: {type(exc).__name__}"],
        }

    if getattr(doc, "needs_pass", False):
        page_count = getattr(doc, "page_count", 0)
        doc.close()
        return {
            "text": "",
            "pages": page_count,
            "ocr_used": False,
            "status": "failed",
            "page_provenance": [],
            "warnings": ["This PDF is password-protected. Please unlock it before uploading."],
        }

    warnings: List[str] = []
    provenance: List[Dict[str, Any]] = []
    page_texts: List[str] = []
    ocr_used = False
    ocr_unavailable_seen = False
    ocr_failed_seen = False

    try:
        total_pages = doc.page_count
        limit = min(total_pages, max_pages)
        if total_pages > max_pages:
            warnings.append(f"page_limit: processed {limit} of {total_pages} pages")

        for idx in range(limit):
            page = doc[idx]
            page_num = idx + 1
            native_txt = (page.get_text("text") or "").strip()

            if len(native_txt) >= OCR_MIN_NATIVE_CHARS:
                page_texts.append(native_txt)
                provenance.append(
                    {
                        "page": page_num,
                        "method": "native",
                        "confidence": 1.0,
                        "char_count": len(native_txt),
                        "status": "ok",
                    }
                )
                continue

            # Page needs OCR fallback (rendered via PyMuPDF — no Poppler required)
            pixmap = page.get_pixmap(dpi=OCR_RENDER_DPI)
            img = Image.frombytes("RGB", (pixmap.width, pixmap.height), pixmap.samples)
            o_res = ocr_image(img, page_num=page_num, lang=lang, timeout=timeout)
            if o_res.get("warning"):
                warnings.append(o_res["warning"])

            if o_res["status"] == "ocr_unavailable":
                ocr_unavailable_seen = True
                if native_txt:
                    page_texts.append(native_txt)
                provenance.append(
                    {
                        "page": page_num,
                        "method": "ocr",
                        "confidence": None,
                        "char_count": len(native_txt),
                        "status": "ocr_unavailable",
                    }
                )
            elif o_res["status"] == "ocr_failed":
                ocr_failed_seen = True
                if native_txt:
                    page_texts.append(native_txt)
                provenance.append(
                    {
                        "page": page_num,
                        "method": "ocr",
                        "confidence": None,
                        "char_count": len(native_txt),
                        "status": "ocr_failed",
                    }
                )
            else:
                ocr_text = o_res["text"].strip()
                if ocr_text:
                    ocr_used = True
                    page_texts.append(ocr_text)
                elif native_txt:
                    page_texts.append(native_txt)
                provenance.append(
                    {
                        "page": page_num,
                        "method": "ocr",
                        "confidence": o_res["confidence"],
                        "char_count": len(ocr_text),
                        "status": "ok" if ocr_text else "empty",
                    }
                )
    finally:
        doc.close()

    combined = "\n\n".join(t for t in page_texts if t.strip())
    if combined and (ocr_unavailable_seen or ocr_failed_seen or total_pages > max_pages):
        status = "partial"
    elif not combined and ocr_unavailable_seen:
        status = "ocr_unavailable"
    elif not combined and ocr_failed_seen:
        status = "ocr_failed"
    elif combined:
        status = "complete"
    else:
        status = "failed"

    return {
        "text": combined,
        "pages": total_pages,
        "ocr_used": ocr_used,
        "status": status,
        "page_provenance": provenance,
        "warnings": warnings,
    }
