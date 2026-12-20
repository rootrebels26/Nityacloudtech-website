"""Comprehensive unit & integration tests for production OCR service (ocr.py)."""
from __future__ import annotations

import io
from unittest.mock import patch

import fitz
from PIL import Image

from app.services.resume.ocr import (
    MAX_IMAGE_DIM,
    extract_image_bytes_with_ocr,
    extract_pdf_pages_with_ocr,
    ocr_image,
    preprocess_image_for_ocr,
    tesseract_status,
)
from app.services.resume.unified_extractor import MAX_UPLOAD_BYTES, extract_unified_resume


def _make_blank_pdf(pages: int = 1) -> bytes:
    doc = fitz.open()
    for _ in range(pages):
        doc.new_page()
    return doc.tobytes()


def _make_mixed_pdf() -> bytes:
    doc = fitz.open()
    p1 = doc.new_page()
    p1.insert_text(
        (40, 40),
        "Aarav Sharma\naarav@example.org\nBackend Engineer with 5 years Python and FastAPI experience.",
        fontsize=10,
    )
    doc.new_page()  # scanned/blank page 2 without text layer
    return doc.tobytes()


def _make_png_bytes(width: int = 300, height: int = 120) -> bytes:
    img = Image.new("RGB", (width, height), color=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_tesseract_status_never_raises():
    st = tesseract_status()
    assert isinstance(st, dict)
    assert "available" in st and "path" in st and "version" in st


def test_preprocess_upscales_low_res_and_rejects_oversized():
    low = Image.new("RGB", (400, 200), (255, 255, 255))
    out, err = preprocess_image_for_ocr(low)
    assert err is None
    assert out.mode == "L"
    assert out.size[0] > 400

    huge = Image.new("RGB", (MAX_IMAGE_DIM + 100, 100), (255, 255, 255))
    out2, err2 = preprocess_image_for_ocr(huge)
    assert out2 is None
    assert "image_too_large" in err2


def test_digital_pdf_skips_ocr_completely():
    doc = fitz.open()
    doc.new_page().insert_text(
        (40, 40),
        "Priya Nair\npriya@example.org\nFull Stack Developer building React and FastAPI apps.",
        fontsize=10,
    )
    with patch("app.services.resume.ocr.ocr_image") as mock_ocr:
        res = extract_pdf_pages_with_ocr(doc.tobytes())
        mock_ocr.assert_not_called()
    assert res["status"] == "complete"
    assert res["ocr_used"] is False
    assert res["page_provenance"][0]["method"] == "native"
    assert res["page_provenance"][0]["confidence"] == 1.0


def test_scanned_pdf_honestly_reports_ocr_unavailable():
    pdf_b = _make_blank_pdf(1)
    with patch("app.services.resume.ocr.find_tesseract_binary", return_value=None):
        res = extract_pdf_pages_with_ocr(pdf_b)
    assert res["status"] == "ocr_unavailable"
    assert res["ocr_used"] is False
    assert res["text"] == ""
    assert any("ocr_unavailable" in w for w in res["warnings"])


def test_mixed_pdf_combines_native_and_ocr_with_provenance():
    pdf_b = _make_mixed_pdf()
    fake_ocr = {
        "page": 2,
        "method": "ocr",
        "text": "Projects\nDistributed Cache Engine\nBuilt with Redis and Python.",
        "confidence": 0.91,
        "status": "ok",
        "warning": None,
    }
    with patch("app.services.resume.ocr.ocr_image", return_value=fake_ocr):
        res = extract_pdf_pages_with_ocr(pdf_b)
    assert res["status"] == "complete"
    assert res["ocr_used"] is True
    assert "Aarav Sharma" in res["text"]
    assert "Distributed Cache Engine" in res["text"]
    assert res["page_provenance"][0]["method"] == "native"
    assert res["page_provenance"][1]["method"] == "ocr"
    assert res["page_provenance"][1]["confidence"] == 0.91


def test_mixed_pdf_marks_partial_when_ocr_unavailable():
    pdf_b = _make_mixed_pdf()
    with patch("app.services.resume.ocr.find_tesseract_binary", return_value=None):
        res = extract_pdf_pages_with_ocr(pdf_b)
    assert res["status"] == "partial"
    assert "Aarav Sharma" in res["text"]
    assert res["page_provenance"][1]["status"] == "ocr_unavailable"


def test_ocr_timeout_handled_cleanly():
    img = Image.new("RGB", (300, 120), (255, 255, 255))
    with patch("app.services.resume.ocr.find_tesseract_binary", return_value="fake-tesseract"), \
         patch("pytesseract.image_to_data", side_effect=RuntimeError("Tesseract process timeout")):
        res = ocr_image(img, page_num=1, timeout=5)
    assert res["status"] == "ocr_failed"
    assert "ocr_timeout" in res["warning"]
    assert res["text"] == ""


def test_image_bytes_empty_corrupt_and_unavailable():
    empty_res = extract_image_bytes_with_ocr(b"")
    assert empty_res["status"] == "failed"

    corrupt_res = extract_image_bytes_with_ocr(b"\x89PNG\r\n\x1a\nnot-valid-png")
    assert corrupt_res["status"] == "failed"

    png_b = _make_png_bytes()
    with patch("app.services.resume.ocr.find_tesseract_binary", return_value=None):
        unavail = extract_image_bytes_with_ocr(png_b)
    assert unavail["status"] == "ocr_unavailable"
    assert unavail["text"] == ""


def test_unified_extractor_wires_ocr_and_security_limits():
    corrupt_pdf = extract_unified_resume("corrupt.pdf", b"%PDF-1.4\nbroken")
    assert corrupt_pdf["extraction_status"] in ("failed", "unsupported")

    big = extract_unified_resume("big.pdf", b"%PDF-1.4 " + b"x" * (MAX_UPLOAD_BYTES + 10))
    assert big["extraction_status"] == "failed" and big["kind"] == "oversized"

    bad = extract_unified_resume("malware.exe", b"MZ\x90\x00exe")
    assert bad["extraction_status"] == "unsupported"
    assert bad["ocr_used"] is False
    assert bad["page_provenance"] == []


def test_unified_extractor_propagates_real_ocr_provenance():
    if not tesseract_status()["available"]:
        return  # Portable when Tesseract binary is not installed

    p1 = "AARAV SHARMA\nBackend Engineer\naarav.sharma@example.org | +91 9876543210\n\nSKILLS\nPython, FastAPI, MySQL, Redis\n"
    p2 = "PROJECTS\nDistributed Rate Limiter\nStack: Python, Redis, FastAPI\n- Built sliding window limiter.\n"

    def _to_jpg(txt: str) -> bytes:
        d = fitz.open()
        p = d.new_page(width=595, height=842)
        p.insert_text((45, 55), txt, fontsize=11)
        pix = p.get_pixmap(dpi=200)
        img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
        d.close()
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=92)
        return buf.getvalue()

    # Digital PDF
    d1 = fitz.open()
    d1.new_page(width=595, height=842).insert_text((45, 55), p1, fontsize=11)
    r_dig = extract_unified_resume("digital_prov.pdf", d1.tobytes())
    d1.close()
    assert r_dig["ocr_used"] is False
    assert r_dig["extraction_method"] == "native"
    assert r_dig["page_provenance"][0]["method"] == "native"

    # Scanned 2-page PDF
    d2 = fitz.open()
    for t in (p1, p2):
        pg = d2.new_page(width=595, height=842)
        pg.insert_image(pg.rect, stream=_to_jpg(t))
    r_scan = extract_unified_resume("scanned_prov.pdf", d2.tobytes())
    d2.close()
    assert r_scan["ocr_used"] is True
    assert r_scan["extraction_method"] == "ocr"
    assert r_scan["partial"] is False
    assert len(r_scan["page_provenance"]) == 2
    assert all(pv["method"] == "ocr" and pv["confidence"] is not None for pv in r_scan["page_provenance"])

    # Mixed 2-page PDF
    d3 = fitz.open()
    d3.new_page(width=595, height=842).insert_text((45, 55), p1, fontsize=11)
    pg2 = d3.new_page(width=595, height=842)
    pg2.insert_image(pg2.rect, stream=_to_jpg(p2))
    r_mix = extract_unified_resume("mixed_prov.pdf", d3.tobytes())
    d3.close()
    assert r_mix["ocr_used"] is True
    assert r_mix["extraction_method"] == "hybrid"
    assert r_mix["page_provenance"][0]["method"] == "native"
    assert r_mix["page_provenance"][1]["method"] == "ocr"

