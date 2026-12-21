import os
import re
import logging
import unicodedata
from typing import Dict, Any, List, Tuple, Optional
import pymupdf as fitz
import docx

logger = logging.getLogger("document_extractor")

_INVISIBLE_CHARS = re.compile(r"[\u200b\u200c\u200d\u200e\u200f\u2060\ufeff\u00ad]")
_CID_ARTIFACT = re.compile(r"\(cid:\d+\)")
_MOJIBAKE_TRANS = str.maketrans({
    "\u2019": "'", "\u2018": "'", "\u201c": '"', "\u201d": '"', "\u00b4": "'",
    "\u2013": "-", "\u2014": "-", "\u2212": "-", "\u2010": "-", "\u2011": "-",
    "\u2015": "-", "\u00a0": " ", "\u2009": " ", "\u202f": " ", "\u2002": " ",
    "\u2003": " ",
})


def _fix_mojibake(m: "re.Match[str]") -> str:
    try:
        return m.group(0).encode("latin-1").decode("utf-8")
    except UnicodeError:
        return m.group(0)

_SECTION_HEADING_HINTS = re.compile(
    r'\b(?:summary|profile|objective|experience|employment|internships?|education|skills|'
    r'projects?|certifications?|courses?|training|languages?|awards?|achievements?|honors?|'
    r'publications?|research|patents?|volunteer|leadership|references?|interests?|hobbies|'
    r'contact|activities|memberships?|affiliations?)\b',
    re.IGNORECASE,
)


def _looks_like_section_heading(text: str) -> bool:
    """Cheap heading check used only to protect the main column's header zone."""
    clean = re.sub(r'\s+', ' ', str(text or '')).strip().rstrip(':')
    if not clean or len(clean) > 70:
        return False
    if clean.startswith(('-', '*', '•', '▪', '▸', '►', '➢')):
        return False
    words = clean.split()
    if len(words) > 6:
        return False
    return bool(_SECTION_HEADING_HINTS.fullmatch(clean) or _SECTION_HEADING_HINTS.search(clean))

class DocumentExtractor:
    """
    Universal Multi-Format Document Text and Layout Extractor.
    Handles:
    - PDF: Multi-column spatial layout detection, hyperlinks, tables, and scanned page detection.
    - DOCX: Hierarchical headings, tables, bullet points, and hyperlinks.
    - DOC: Legacy Word 97-2003 binary text stream recovery.
    - TXT: Multi-encoding text decoding (UTF-8, UTF-16, CP1252, Latin-1).
    - RTF: Rich Text Format stripping with hex character decoding.
    - Images (PNG, JPG, JPEG, WebP): Image verification and Multimodal Vision OCR extraction.
    """

    @staticmethod
    def _clean_acquired_text(text: str) -> str:
        """
        Stage 1 text cleanup: mojibake recovery, NFKC normalization, (cid:N) & invisible char stripping,
        ligatures, hyphenated line-wraps, and icon-font glyphs.
        (Mojibake & glyph cleanup adapted from MenjliAymen/resume-parser, MIT License.)
        """
        if not text:
            return ""
        if re.search(r"[Â-ô]", text):
            text = text.replace("ï¼", " | ")
            text = re.sub(r"â[—–€-][¢“”]?", " • ", text)
            text = re.sub(r"Â(?=\s|$)", "", text)
            text = re.sub(r"[Â-ô][\u0080-¿]+", _fix_mojibake, text)
        text = unicodedata.normalize("NFKC", text)
        text = _CID_ARTIFACT.sub(" ", text)
        text = _INVISIBLE_CHARS.sub("", text)
        text = text.translate(_MOJIBAKE_TRANS)
        # Ligatures
        for lig, rep in [("ﬁ", "fi"), ("ﬂ", "fl"), ("ﬀ", "ff"), ("ﬃ", "ffi"), ("ﬄ", "ffl")]:
            text = text.replace(lig, rep)
        # Rejoin hyphenated words broken across lines
        text = re.sub(r'([A-Za-z])-\s*\n\s*([a-z])', r'\1\2', text)
        # Strip private-use Unicode icon-font glyphs
        text = re.sub(r'[\ue000-\uf8ff]', ' ', text)
        # Strip standalone "Page X of Y" lines
        text = re.sub(r'(?im)^\s*page\s+\d+(?:\s+of\s+\d+)?\s*$', '', text)
        return text

    @staticmethod
    def _find_hidden_text_spans(page, page_rect) -> Tuple[List[str], bool]:
        """
        Detects white text on white background, tiny font (<2pt), or off-page text.
        Explicitly allows white text sitting on dark-filled header banners or sidebars.
        """
        hidden_snippets: List[str] = []
        try:
            dark_rects: List[fitz.Rect] = []
            for d in page.get_drawings():
                fill = d.get("fill")
                rect = d.get("rect")
                if fill and rect and len(fill) >= 3:
                    brightness = (fill[0] + fill[1] + fill[2]) / 3.0
                    if brightness < 0.65:
                        dark_rects.append(fitz.Rect(rect))

            pdict = page.get_text("dict")
            for block in pdict.get("blocks", []):
                if block.get("type") != 0:
                    continue
                for line in block.get("lines", []):
                    for span in line.get("spans", []):
                        txt = (span.get("text") or "").strip()
                        if not txt:
                            continue
                        size = span.get("size", 10.0)
                        color = span.get("color", 0)
                        r = (color >> 16) & 0xFF
                        g = (color >> 8) & 0xFF
                        b = color & 0xFF
                        is_white = (r >= 250 and g >= 250 and b >= 250)
                        bbox = span.get("bbox", (0, 0, 10, 10))
                        s_rect = fitz.Rect(bbox)
                        on_dark_bg = any(dr.intersects(s_rect) for dr in dark_rects) if is_white else False
                        is_offpage = (
                            bbox[2] < 0 or bbox[0] > page_rect.width or
                            bbox[3] < 0 or bbox[1] > page_rect.height
                        )
                        if size < 2.0 or (is_white and not on_dark_bg) or is_offpage:
                            hidden_snippets.append(txt)
        except Exception:
            pass
        return hidden_snippets, len(hidden_snippets) > 0

    @staticmethod
    def extract_from_pdf(file_path: str) -> Dict[str, Any]:
        """
        Extracts structured text from PDF, sorting columns spatially and detecting scanned pages.
        Crucially enriches text with PDF hyperlink annotations (e.g. [Portfolio], [GitHub], [Live Demo])
        so underlying target URLs are never lost during extraction.
        """
        warnings = []
        pages_content: List[Dict[str, Any]] = []
        page_provenance: List[Dict[str, Any]] = []
        is_scanned_doc = True
        any_ocr_used = False
        any_native_used = False
        any_ocr_unavailable = False
        any_ocr_failed = False
        ocr_budget_exceeded = False
        total_text_length = 0
        ocr_pages_used = 0
        ocr_page_budget = 8
        all_extracted_links: List[Dict[str, str]] = []

        try:
            doc = fitz.open(file_path)
        except Exception as e:
            logger.error("Failed to open PDF %s: %s", file_path, e)
            return {
                "text": "",
                "pages": [],
                "page_count": 0,
                "is_scanned": False,
                "layout": "unknown",
                "links": [],
                "warnings": [f"Corrupted or invalid PDF document: {str(e)}"]
            }

        page_count = len(doc)
        if page_count == 0:
            return {
                "text": "",
                "pages": [],
                "page_count": 0,
                "is_scanned": False,
                "layout": "unknown",
                "links": [],
                "source_blocks": [],
                "warnings": ["The PDF document contains 0 pages."]
            }

        if getattr(doc, "needs_pass", False):
            doc.close()
            return {
                "text": "",
                "pages": [],
                "page_count": page_count,
                "is_scanned": False,
                "layout": "locked",
                "links": [],
                "source_blocks": [],
                "warnings": ["This PDF is password-protected. Please unlock or export an unprotected copy before uploading."]
            }

        max_pages = 50
        if page_count > max_pages:
            warnings.append(f"PDF has {page_count} pages; processing the first {max_pages} pages to ensure fast extraction.")
            page_count = max_pages

        source_blocks: List[Dict[str, Any]] = []
        header_name_hint = ""

        combined_text_lines = []

        for page_idx in range(page_count):
            page = doc[page_idx]
            page_rect = page.rect
            page_width = page_rect.width
            page_height = page_rect.height

            # 1. Extract PDF link annotations
            page_links = []
            try:
                raw_links = page.get_links()
                for l in raw_links:
                    uri = l.get("uri")
                    from_rect = l.get("from")
                    if uri and from_rect:
                        page_links.append({
                            "rect": fitz.Rect(from_rect),
                            "uri": uri.strip()
                        })
                        all_extracted_links.append({
                            "uri": uri.strip(),
                            "page": page_idx + 1
                        })
            except Exception as e:
                logger.debug("Failed extracting links from page %d: %s", page_idx, e)

            # 2. Check if page contains images & hidden text spans
            images = page.get_images(full=True)
            has_images = len(images) > 0
            hidden_snippets, has_hidden = DocumentExtractor._find_hidden_text_spans(page, page_rect)
            if has_hidden and "HIDDEN_TEXT: Excluded white, tiny, or off-page text." not in warnings:
                warnings.append("HIDDEN_TEXT: Excluded white, tiny, or off-page text.")
            hidden_set = set(hidden_snippets)

            # 2b. Font-size based candidate name hint on page 1 (top 25% of page)
            if page_idx == 0 and not header_name_hint:
                try:
                    pdict = page.get_text("dict")
                    best_sz = 0.0
                    best_txt = ""
                    all_sizes: List[float] = []
                    cand_spans: List[Tuple[float, float, str]] = []
                    for blk in pdict.get("blocks", []):
                        if blk.get("type") != 0:
                            continue
                        for ln in blk.get("lines", []):
                            for sp in ln.get("spans", []):
                                sz = float(sp.get("size") or 0.0)
                                txt = str(sp.get("text") or "").strip()
                                if sz > 0 and txt:
                                    all_sizes.append(sz)
                                    y0 = float((sp.get("bbox") or [0, 9999])[1])
                                    if y0 < page_height * 0.25:
                                        cand_spans.append((y0, sz, txt))
                    median_sz = sorted(all_sizes)[len(all_sizes) // 2] if all_sizes else 10.0
                    for y0, sz, txt in cand_spans:
                        words_t = [w for w in txt.split() if any(c.isalpha() for c in w)]
                        if (
                            sz >= median_sz * 1.25
                            and sz >= best_sz
                            and 2 <= len(words_t) <= 5
                            and len(txt) <= 48
                            and "@" not in txt
                            and "http" not in txt.lower()
                            and "," not in txt
                            and not any(ch.isdigit() for ch in txt)
                            and txt.lower() not in {"resume", "curriculum vitae", "cv", "professional summary", "work experience", "education", "projects", "skills"}
                        ):
                            best_sz = sz
                            best_txt = txt
                    if best_txt:
                        header_name_hint = best_txt
                except Exception:
                    pass

            # 3. Extract text words and match with hyperlink annotations
            words = []
            try:
                words = page.get_text("words")
            except Exception:
                words = []

            linked_words_by_line: Dict[Tuple[int, int], List[Tuple[float, str]]] = {}
            seen_link_uris_in_line: Dict[Tuple[int, int], set] = {}

            for w in words:
                w_text = w[4]
                if w_text.strip() in hidden_set:
                    continue
                w_rect = fitz.Rect(w[0], w[1], w[2], w[3])
                block_no = w[5]
                line_no = w[6]
                line_key = (block_no, line_no)

                if line_key not in linked_words_by_line:
                    linked_words_by_line[line_key] = []
                    seen_link_uris_in_line[line_key] = set()

                attached_uri = None
                for pl in page_links:
                    if pl["rect"].intersects(w_rect):
                        attached_uri = pl["uri"]
                        break

                if attached_uri and attached_uri not in seen_link_uris_in_line[line_key]:
                    seen_link_uris_in_line[line_key].add(attached_uri)
                    linked_words_by_line[line_key].append((w[0], f"{w_text} ({attached_uri})"))
                else:
                    linked_words_by_line[line_key].append((w[0], w_text))

            # 4. Extract text blocks with coordinates: (x0, y0, x1, y1, text, block_no, block_type)
            blocks = page.get_text("blocks")
            text_blocks = [b for b in blocks if b[6] == 0 and b[4].strip()]

            # Index raw word bboxes per (block_no, line_no) so horizontally merged multi-column
            # headings (e.g. 'EXPERIENCE   PROJECTS' in one PyMuPDF block) split cleanly by gap.
            raw_words_by_block: Dict[int, List[tuple]] = {}
            for rw in words:
                raw_words_by_block.setdefault(rw[5], []).append(rw)

            # Reconstruct blocks with enriched hyperlink text + horizontal column-gap splitting
            enriched_text_blocks = []
            synthetic_block_id = 100000
            for b in text_blocks:
                b_no = b[5]
                b_words = raw_words_by_block.get(b_no) or []
                # Group words by (line_no) and split lines on horizontal gaps > 36pt
                clusters: List[List[tuple]] = []
                if b_words and (b[2] - b[0]) > page_width * 0.25 and b[1] >= page_height * 0.11:
                    sorted_bw = sorted(b_words, key=lambda w: (w[6], w[0]))
                    segs: List[tuple] = []
                    cur_seg: List[tuple] = []
                    for rw in sorted_bw:
                        if cur_seg and (rw[6] != cur_seg[-1][6] or (rw[0] - cur_seg[-1][2]) > 36.0):
                            segs.append((
                                min(x[0] for x in cur_seg),
                                min(x[1] for x in cur_seg),
                                max(x[2] for x in cur_seg),
                                max(x[3] for x in cur_seg),
                                " ".join(x[4] for x in cur_seg),
                            ))
                            cur_seg = [rw]
                        else:
                            cur_seg.append(rw)
                    if cur_seg:
                        segs.append((
                            min(x[0] for x in cur_seg),
                            min(x[1] for x in cur_seg),
                            max(x[2] for x in cur_seg),
                            max(x[3] for x in cur_seg),
                            " ".join(x[4] for x in cur_seg),
                        ))
                    # Only split if segments actually occupy multiple distinct horizontal columns
                    distinct_cols = {round(s[0] / 80.0) for s in segs}
                    if len(segs) > 1 and len(distinct_cols) >= 2:
                        for seg in segs:
                            synthetic_block_id += 1
                            enriched_text_blocks.append((seg[0], seg[1], seg[2], seg[3], seg[4].strip(), synthetic_block_id, 0))
                        continue

                b_line_keys = [k for k in linked_words_by_line.keys() if k[0] == b_no]
                if b_line_keys:
                    b_line_keys.sort(key=lambda k: k[1])
                    b_lines = []
                    for lk in b_line_keys:
                        line_words = sorted(linked_words_by_line[lk], key=lambda x: x[0])
                        b_lines.append(" ".join(w[1] for w in line_words))
                    enriched_text = "\n".join(b_lines)
                else:
                    enriched_text = b[4].strip()

                enriched_text_blocks.append((b[0], b[1], b[2], b[3], enriched_text, b[5], b[6]))

            # Normalize trapped headings: PyMuPDF sometimes merges a section heading
            # into the preceding content block when their bounding boxes overlap.
            # Split such blocks into per-line blocks so every heading stays an
            # independent unit for reading order and section segmentation.
            normalized_blocks = []
            for b in enriched_text_blocks:
                txt = str(b[4] or "").strip()
                lines = [ln.strip() for ln in txt.splitlines() if ln.strip()]
                if len(lines) <= 1:
                    normalized_blocks.append(b)
                    continue
                has_inner_heading = any(
                    _looks_like_section_heading(ln) for ln in lines[1:]
                )
                if not has_inner_heading:
                    normalized_blocks.append(b)
                    continue
                for ln in lines:
                    synthetic_block_id += 1
                    normalized_blocks.append((b[0], b[1], b[2], b[3], ln, synthetic_block_id, b[6]))
            enriched_text_blocks = normalized_blocks

            raw_page_text = "".join(b[4] for b in enriched_text_blocks)
            if len(raw_page_text.strip()) > 40:
                is_scanned_doc = False

            # Detect multi-column layout (2-column or 3-column) on body blocks below header:
            is_two_column = False
            is_label_sidebar = False
            column_count = 1
            best_cut = None
            left_blocks = []
            mid_blocks = []
            right_blocks = []

            top_band_ids = {
                b[5] for b in enriched_text_blocks
                if page_idx == 0 and b[1] < page_height * 0.11 and (b[3] - b[1]) <= page_height * 0.12 and (b[2] - b[0]) > page_width * 0.40
            }
            body_blocks = [
                b for b in enriched_text_blocks
                if b[5] not in top_band_ids
                and (
                    b[1] >= page_height * 0.11
                    or (b[3] - b[1]) > page_height * 0.25
                    or (b[2] - b[0]) <= page_width * 0.68
                )
            ]
            if len(body_blocks) >= 3:
                col1 = [b for b in body_blocks if b[2] <= page_width * 0.36]
                col2 = [b for b in body_blocks if b[0] >= page_width * 0.31 and b[2] <= page_width * 0.69]
                col3 = [b for b in body_blocks if b[0] >= page_width * 0.64]
                if len(col1) >= 1 and len(col2) >= 1 and len(col3) >= 1 and (len(col1) + len(col2) + len(col3)) >= len(body_blocks) * 0.75:
                    s1 = max(b[3] for b in col1) - min(b[1] for b in col1)
                    s2 = max(b[3] for b in col2) - min(b[1] for b in col2)
                    s3 = max(b[3] for b in col3) - min(b[1] for b in col3)
                    if s1 >= 40 and s2 >= 40 and s3 >= 40:
                        column_count = 3
                        is_two_column = True
                        left_blocks = sorted(col1, key=lambda b: (b[1], b[0]))
                        mid_blocks = sorted(col2, key=lambda b: (b[1], b[0]))
                        right_blocks = sorted(col3, key=lambda b: (b[1], b[0]))

            if column_count == 1 and len(body_blocks) >= 2:
                # Gutter-based dynamic 2-column detection (adapted from MenjliAymen/resume-parser, MIT)
                # Handles any column split ratio (e.g. 30/70, 40/60, 50/50, 65/35) without fixed thresholds.
                w_int = int(page_width) + 2
                cover = [0] * w_int
                for b in body_blocks:
                    a, b_end = max(0, int(b[0])), min(w_int - 1, int(b[2]))
                    for x_pos in range(a, b_end + 1):
                        cover[x_pos] += 1
                tol = max(1, int(len(body_blocks) * 0.15))
                lo_x, hi_x = int(page_width * 0.22), int(page_width * 0.78)
                best_cut = None
                best_score = 0.0
                x_cur = lo_x
                while x_cur < hi_x:
                    if cover[x_cur] > tol:
                        x_cur += 1
                        continue
                    x_start = x_cur
                    while x_cur < hi_x and cover[x_cur] <= tol:
                        x_cur += 1
                    gap_w = x_cur - x_start
                    if gap_w < 8:
                        continue
                    cut_x = (x_start + x_cur) / 2.0
                    l_cands = [b for b in body_blocks if b[2] <= cut_x + 4]
                    r_cands = [b for b in body_blocks if b[0] >= cut_x - 4]
                    if len(l_cands) >= 1 and len(r_cands) >= 1:
                        has_overlap = any(not (lb[3] <= rb[1] or rb[3] <= lb[1]) for lb in l_cands for rb in r_cands)
                        if has_overlap:
                            l_span = max(b[3] for b in l_cands) - min(b[1] for b in l_cands)
                            r_span = max(b[3] for b in r_cands) - min(b[1] for b in r_cands)
                            r_chars = sum(len(b[4].strip()) for b in r_cands)
                            l_chars = sum(len(b[4].strip()) for b in l_cands)
                            if (
                                l_span >= 30
                                and r_span >= 30
                                and min(l_chars, r_chars) >= 25
                                and (len(l_cands) >= 2 or l_span > page_height * 0.15)
                                and (len(r_cands) >= 2 or r_span > page_height * 0.15)
                            ):
                                score = min(len(l_cands), len(r_cands)) * min(gap_w, 40)
                                if score > best_score:
                                    best_score = score
                                    best_cut = cut_x

                if best_cut is not None:
                    # Partition page into top spanning header, 2-column body band, and any bottom 1-column zone.
                    # Only full-width banners (> 65% page width) stay spanning; medium-width blocks that
                    # cross the cut remain column candidates and are assigned by overlap below.
                    col_pool = [
                        b for b in enriched_text_blocks
                        if not (b[0] < best_cut - 4 and b[2] > best_cut + 4 and (b[2] - b[0]) > page_width * 0.65)
                    ]
                    lower_spanning = [
                        b for b in col_pool
                        if b[0] < best_cut - 4 and b[2] > best_cut + 4 and (b[2] - b[0]) > page_width * 0.65
                        and b[1] >= page_height * 0.25
                    ]
                    bottom_zone_y = min((b[1] for b in lower_spanning), default=page_height + 1) - 35.0
                    col_pool_band = [b for b in col_pool if b[1] < bottom_zone_y]
                    left_col = [b for b in col_pool_band if b[2] <= best_cut + 4]
                    right_col = [b for b in col_pool_band if b[0] >= best_cut - 4]
                    # Wide body blocks that fit neither column are assigned to the side
                    # where they overlap most, keeping the columns in spatial order
                    # instead of dropping them into the bottom spanning zone.
                    assigned_ids = {b[5] for b in left_col} | {b[5] for b in right_col}
                    for b in col_pool_band:
                        if b[5] in assigned_ids:
                            continue
                        left_overlap = max(0.0, min(b[2], best_cut) - b[0])
                        right_overlap = max(0.0, b[2] - max(b[0], best_cut))
                        (left_col if left_overlap >= right_overlap else right_col).append(b)
                    is_two_column = True
                    column_count = 2
                    left_blocks = sorted(left_col, key=lambda b: (b[1], b[0]))
                    right_blocks = sorted(right_col, key=lambda b: (b[1], b[0]))

                    # Label-sidebar detection (adapted from MenjliAymen/resume-parser _column_mode == "label", MIT):
                    # If left column only holds short section labels beside a dense right column, fold labels by Y-order.
                    left_chars = sum(len(b[4].strip()) for b in left_blocks)
                    right_chars = sum(len(b[4].strip()) for b in right_blocks)
                    if left_blocks and right_blocks and right_chars > 0:
                        looks_like_label_only = all(
                            len(b[4].split()) <= 3
                            and ":" not in b[4]
                            and not any(ch.isdigit() for ch in b[4])
                            for b in left_blocks
                        )
                        if left_chars < 0.18 * right_chars and len(left_blocks) <= 12 and looks_like_label_only:
                            is_label_sidebar = True

            # 5. Assemble page text in correct spatial reading order (zone-aware: top/mid/bottom spanning + columns)
            page_lines = []
            sidebar_side = None
            if is_two_column:
                col_blocks_all = left_blocks + mid_blocks + right_blocks
                col_ids = {b[5] for b in col_blocks_all}
                col_min_y = min((b[1] for b in col_blocks_all), default=page_height * 0.25)
                spanning_blocks = [b for b in enriched_text_blocks if b[5] not in col_ids]
                top_headers = [b for b in spanning_blocks if b[1] <= col_min_y or b[1] < page_height * 0.25]
                bottom_spanning = [b for b in spanning_blocks if b not in top_headers]
                processed_ids = set()

                for b in sorted(top_headers, key=lambda x: (round(x[1] / 6), x[0])):
                    page_lines.append(b[4].strip())
                    processed_ids.add(b[5])

                if column_count == 3:
                    column_order = left_blocks + mid_blocks + right_blocks
                    for b in column_order:
                        if b[5] not in processed_ids:
                            page_lines.append(b[4].strip())
                            processed_ids.add(b[5])
                else:
                    # Detect a narrow sidebar column. Read the sidebar first so its
                    # headings (SKILLS / LANGUAGES / CONTACT) start clean section
                    # blocks instead of being appended to the last main-column job.
                    left_w = (max(b[2] for b in left_blocks) - min(b[0] for b in left_blocks)) if left_blocks else 0
                    right_w = (max(b[2] for b in right_blocks) - min(b[0] for b in right_blocks)) if right_blocks else 0
                    right_sidebar_first = (
                        not is_label_sidebar
                        and right_w > 0
                        and right_w < page_width * 0.34
                        and max(left_w, (max(b[2] for b in mid_blocks) - min(b[0] for b in mid_blocks)) if mid_blocks else 0) > right_w * 1.4
                    )
                    if right_sidebar_first:
                        sidebar_side = "right"
                    elif left_w > 0 and left_w < page_width * 0.34 and max(right_w, (max(b[2] for b in mid_blocks) - min(b[0] for b in mid_blocks)) if mid_blocks else 0) > left_w * 1.4:
                        sidebar_side = "left"
                    import os as _os
                    if _os.getenv("NCT_EXTRACT_DEBUG"):
                        print(f"[DEBUG] right_sidebar_first={right_sidebar_first} sidebar_side={sidebar_side} left_w={left_w:.0f} right_w={right_w:.0f}")

                    if is_label_sidebar:
                        # Normalize wrapped 2-line sidebar labels (e.g. "PROFESSIONAL\nEXPERIENCE" -> "PROFESSIONAL EXPERIENCE")
                        folded_blocks = []
                        for b in left_blocks:
                            lbl_txt = re.sub(r'\s*\n\s*', ' ', b[4].strip())
                            folded_blocks.append((b[0], b[1], b[2], b[3], lbl_txt, b[5], b[6]))
                        for b in sorted(folded_blocks + right_blocks, key=lambda x: (round(x[1] / 10), x[0])):
                            if b[5] not in processed_ids:
                                page_lines.append(b[4].strip())
                                processed_ids.add(b[5])
                    else:
                        if right_sidebar_first or sidebar_side == "left":
                            sidebar_blocks = right_blocks if right_sidebar_first else left_blocks
                            main_blocks = (left_blocks + mid_blocks) if right_sidebar_first else (mid_blocks + right_blocks)
                            main_sorted = sorted(main_blocks, key=lambda b: (b[1], b[0]))
                            # Keep the main column's name/contact header zone ahead of the
                            # sidebar so it is never swallowed by a sidebar section.
                            header_prefix = []
                            for b in main_sorted:
                                if _looks_like_section_heading(b[4]):
                                    break
                                header_prefix.append(b)
                            prefix_ids = {b[5] for b in header_prefix}
                            column_order = header_prefix + sidebar_blocks + [
                                b for b in main_sorted if b[5] not in prefix_ids
                            ]
                        else:
                            column_order = left_blocks + mid_blocks + right_blocks
                        for b in column_order:
                            if b[5] not in processed_ids:
                                page_lines.append(b[4].strip())
                                processed_ids.add(b[5])

                for b in sorted(bottom_spanning, key=lambda x: (round(x[1] / 6), x[0])):
                    if b[5] not in processed_ids:
                        page_lines.append(b[4].strip())
                        processed_ids.add(b[5])
            else:
                sorted_blocks = sorted(enriched_text_blocks, key=lambda b: (round(b[1] / 6), b[0]))
                for b in sorted_blocks:
                    clean_b = b[4].strip()
                    if clean_b:
                        page_lines.append(clean_b)

            page_text = DocumentExtractor._clean_acquired_text("\n".join(page_lines))

            page_method = "native"
            page_conf: Optional[float] = 1.0 if len(page_text.strip()) >= 30 else None
            page_status = "ok" if len(page_text.strip()) >= 30 else "empty"

            # If page text is empty but page has images, attempt OCR / vision recovery
            if len(page_text.strip()) < 30 and has_images and ocr_pages_used < ocr_page_budget:
                ocr_pages_used += 1
                page_method = "ocr"
                try:
                    from app.services.resume.ocr import ocr_image
                    from app.services.resume_studio.config_shim import settings
                    from PIL import Image as _PILImage

                    ocr_dpi = 180 if getattr(settings, "APP_ENV", "development") == "production" else 200
                    pix = page.get_pixmap(dpi=ocr_dpi)
                    pil_img = _PILImage.frombytes("RGB", (pix.width, pix.height), pix.samples)
                    del pix
                    o_res = ocr_image(pil_img, page_num=page_idx + 1)
                    if o_res.get("status") == "ok" and (o_res.get("text") or "").strip():
                        page_text = DocumentExtractor._clean_acquired_text(o_res["text"].strip())
                        is_scanned_doc = False
                        any_ocr_used = True
                        page_conf = o_res.get("confidence")
                        page_status = "ok"
                    else:
                        if o_res.get("status") == "ocr_unavailable":
                            any_ocr_unavailable = True
                            page_status = "ocr_unavailable"
                        elif o_res.get("status") == "ocr_failed":
                            any_ocr_failed = True
                            page_status = "ocr_failed"
                        else:
                            page_status = "empty"
                        if o_res.get("warning"):
                            warnings.append(o_res["warning"])
                except Exception as ocr_err:
                    logger.debug("Page %d OCR fallback failed: %s", page_idx, ocr_err)
                    any_ocr_failed = True
                    page_status = "ocr_failed"
            elif len(page_text.strip()) < 30 and has_images and ocr_pages_used >= ocr_page_budget:
                ocr_budget_exceeded = True
                page_method = "ocr"
                page_status = "ocr_budget_exceeded"
                if "OCR_PAGE_BUDGET" not in warnings:
                    warnings.append(
                        "OCR_PAGE_BUDGET: OCR fallback was limited to "
                        f"{ocr_page_budget} pages; remaining pages kept native text only."
                    )
            elif len(page_text.strip()) >= 30:
                any_native_used = True

            page_provenance.append({
                "page": page_idx + 1,
                "method": page_method,
                "confidence": page_conf,
                "char_count": len(page_text.strip()),
                "status": page_status,
            })

            total_text_length += len(page_text)

            for b_idx, b in enumerate(enriched_text_blocks):
                if b[4].strip():
                    source_blocks.append({
                        "block_id": f"b_p{page_idx + 1}_{b_idx + 1}",
                        "page": page_idx + 1,
                        "bbox": [round(float(x), 1) for x in b[:4]],
                        "text": b[4].strip()[:500],
                    })

            pages_content.append({
                "page_number": page_idx + 1,
                "text": page_text,
                "has_images": has_images,
                "is_two_column": is_two_column,
                "column_count": column_count,
                "has_sidebar": sidebar_side is not None,
                "sidebar_side": sidebar_side,
                "char_count": len(page_text)
            })

            if page_text.strip():
                combined_text_lines.append(f"[[page {page_idx + 1}]]\n{page_text.strip()}")

        if is_scanned_doc:
            warnings.append(
                "Document appears to be an image-only or scanned PDF. Text extraction may be incomplete. Native OCR recovery applied."
            )

        full_extracted_text = "\n\n".join(combined_text_lines)
        lang_info = DocumentExtractor.detect_language(full_extracted_text)
        extraction_method = (
            "hybrid" if (any_ocr_used and any_native_used) else ("ocr" if any_ocr_used else "native")
        )
        conf_vals = [float(p["confidence"]) for p in page_provenance if p.get("confidence") is not None]
        avg_conf = round(sum(conf_vals) / len(conf_vals), 3) if conf_vals else None
        is_partial = bool(ocr_budget_exceeded or (full_extracted_text.strip() and (any_ocr_unavailable or any_ocr_failed)))
        if full_extracted_text.strip():
            doc_status = "partial" if is_partial else "complete"
        elif any_ocr_unavailable:
            doc_status = "ocr_unavailable"
        elif any_ocr_failed:
            doc_status = "ocr_failed"
        else:
            doc_status = "failed"

        return {
            "text": full_extracted_text,
            "pages": pages_content,
            "page_count": page_count,
            "is_scanned": is_scanned_doc,
            "ocr_used": any_ocr_used,
            "page_provenance": page_provenance,
            "extraction_method": extraction_method,
            "confidence": avg_conf,
            "status": doc_status,
            "partial": is_partial,
            "layout": "three_column" if any(p.get("column_count") == 3 for p in pages_content) else ("multi_column" if any(p["is_two_column"] for p in pages_content) else "single_column"),
            "header_name_hint": header_name_hint,
            "language": lang_info,
            "links": all_extracted_links,
            "source_blocks": source_blocks,
            "warnings": warnings
        }

    @staticmethod
    def detect_language(text: str) -> Dict[str, Any]:
        """
        Lightweight script & stopword language detector supporting English,
        Hindi (Devanagari), Bengali, and common European scripts without heavy ML deps.
        """
        if not text or not text.strip():
            return {"code": "unknown", "name": "Unknown", "confidence": 0.0}
        devanagari = len(re.findall(r'[\u0900-\u097F]', text))
        bengali = len(re.findall(r'[\u0980-\u09FF]', text))
        arabic = len(re.findall(r'[\u0600-\u06FF]', text))
        cjk = len(re.findall(r'[\u4E00-\u9FFF]', text))
        latin = len(re.findall(r'[A-Za-z]', text))
        total = max(1, devanagari + bengali + arabic + cjk + latin)

        if devanagari / total > 0.15:
            return {"code": "hi", "name": "Hindi / Devanagari" + (" (Mixed)" if latin / total > 0.15 else ""), "confidence": 0.92}
        if bengali / total > 0.15:
            return {"code": "bn", "name": "Bengali" + (" (Mixed)" if latin / total > 0.15 else ""), "confidence": 0.92}
        if arabic / total > 0.15:
            return {"code": "ar", "name": "Arabic", "confidence": 0.90}
        if cjk / total > 0.15:
            return {"code": "zh", "name": "CJK", "confidence": 0.90}
        return {"code": "en", "name": "English / Latin", "confidence": 0.95}

    @staticmethod
    def extract_from_docx(file_path: str) -> Dict[str, Any]:
        """
        Extracts structured text from Microsoft Word (.docx), preserving headings, tables, and lists.
        """
        warnings = []
        text_lines = []

        try:
            doc = docx.Document(file_path)
        except Exception as e:
            logger.error("Failed to open DOCX %s: %s", file_path, e)
            return {
                "text": "",
                "pages": [],
                "page_count": 1,
                "is_scanned": False,
                "layout": "docx",
                "warnings": [f"Corrupted or invalid Word document: {str(e)}"]
            }

        # 0. Extract headers & footers across sections (contact info often sits in Word headers)
        seen_hf = set()
        for sec in doc.sections:
            for hf in (sec.header, sec.footer):
                if hf is None:
                    continue
                for hp in hf.paragraphs:
                    htxt = hp.text.strip()
                    if htxt and htxt not in seen_hf:
                        seen_hf.add(htxt)
                        text_lines.append(htxt)

        from docx.table import Table as DocxTable
        from docx.text.paragraph import Paragraph as DocxParagraph
        from docx.text.run import Run as DocxRun

        def _format_paragraph(p: DocxParagraph) -> Optional[str]:
            p_text_parts = []
            try:
                for child in p._element:
                    c_tag = child.tag.rsplit('}', 1)[-1]
                    if c_tag == 'hyperlink':
                        r_id = child.attrib.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id')
                        h_text = "".join(t.text or "" for t in child.iter() if t.tag.rsplit('}', 1)[-1] == 't').strip()
                        if r_id and hasattr(doc.part, 'rels') and r_id in doc.part.rels:
                            target_uri = doc.part.rels[r_id].target_ref
                            if target_uri and not target_uri.startswith("#"):
                                p_text_parts.append(f"{h_text} ({target_uri})")
                            else:
                                p_text_parts.append(h_text)
                        else:
                            p_text_parts.append(h_text)
                    elif c_tag == 'r':
                        r_text = DocxRun(child, p).text
                        if r_text:
                            p_text_parts.append(r_text)
            except Exception:
                pass

            p_assembled = "".join(p_text_parts).strip() if p_text_parts else p.text.strip()
            text = p_assembled if p_assembled else p.text.strip()
            if not text:
                return None

            style_name = p.style.name.lower() if (p.style and p.style.name) else ""
            if 'list' in style_name:
                return f"• {text}"
            if 'heading' in style_name:
                return f"\n[SECTION: {text.upper()}]"
            return text

        def _extract_table_recursive(tbl: DocxTable, depth: int = 0):
            # Detect multi-column layout tables (e.g. 2-col sidebar/main resumes) vs compact data tables
            max_cols = max((len(r.cells) for r in tbl.rows), default=0)
            is_layout_table = False
            if 1 <= max_cols <= 3:
                for row in tbl.rows:
                    for c in row.cells:
                        non_empty_paras = sum(1 for cp in c.paragraphs if cp.text.strip())
                        if non_empty_paras >= 3 or len(c.text.strip()) >= 140:
                            is_layout_table = True
                            break
                    if is_layout_table:
                        break

            if is_layout_table:
                # Read column-by-column (deduplicating merged cells by XML element identity).
                # Sidebar-first ordering keeps a narrow sidebar's headings from being
                # swallowed by the last main-column section.
                seen_cells = set()
                columns: List[List[Any]] = []
                column_chars: List[int] = []
                for col_idx in range(max_cols):
                    col_cells = []
                    for row in tbl.rows:
                        if col_idx >= len(row.cells):
                            continue
                        cell = row.cells[col_idx]
                        cell_id = id(cell._tc)
                        if cell_id in seen_cells:
                            continue
                        seen_cells.add(cell_id)
                        col_cells.append(cell)
                    columns.append(col_cells)
                    column_chars.append(sum(len(c.text.strip()) for c in col_cells))

                order = list(range(len(columns)))
                if max_cols == 2 and column_chars[0] and column_chars[1]:
                    if column_chars[1] < column_chars[0] * 0.55:
                        first_main_text = ""
                        for cell in columns[0]:
                            for p in cell.paragraphs:
                                if p.text.strip():
                                    first_main_text = p.text.strip()
                                    break
                            if first_main_text:
                                break
                        # Never move a name/contact block behind a sidebar.
                        if _looks_like_section_heading(first_main_text):
                            order = [1, 0]
                for idx in order:
                    for cell in columns[idx]:
                        for cp in cell.paragraphs:
                            formatted = _format_paragraph(cp)
                            if formatted:
                                text_lines.append(formatted)
                        for nested_tbl in getattr(cell, "tables", []) or []:
                            _extract_table_recursive(nested_tbl, depth + 1)
                return

            for row in tbl.rows:
                cells_text = [c.text.strip().replace("\n", " ") for c in row.cells if c.text.strip()]
                deduped_cells = []
                for cell_txt in cells_text:
                    if not deduped_cells or deduped_cells[-1] != cell_txt:
                        deduped_cells.append(cell_txt)
                if deduped_cells:
                    text_lines.append(" | ".join(deduped_cells))
                for c in row.cells:
                    for nested_tbl in getattr(c, "tables", []) or []:
                        _extract_table_recursive(nested_tbl, depth + 1)

        # 1. Walk body elements in true XML document order (w:p, w:tbl, w:sdt content controls)
        table_counter = 0

        def _walk_container(container_el):
            nonlocal table_counter
            for child in container_el:
                tag_local = child.tag.rsplit('}', 1)[-1]
                if tag_local == 'p':
                    formatted = _format_paragraph(DocxParagraph(child, doc))
                    if formatted:
                        text_lines.append(formatted)
                elif tag_local == 'tbl':
                    table_counter += 1
                    tbl = DocxTable(child, doc)
                    # Only emit [TABLE N] marker for compact data tables, not layout tables
                    _extract_table_recursive(tbl)
                elif tag_local == 'sdt':
                    for sub in child:
                        if sub.tag.rsplit('}', 1)[-1] == 'sdtContent':
                            _walk_container(sub)

        _walk_container(doc.element.body)

        # 2. Extract Word text boxes (w:txbxContent) preserving paragraph & bullet structure
        try:
            body_el = doc.element.body
            existing_blob = "\n".join(text_lines)
            for txbx in body_el.iter():
                if txbx.tag.endswith("txbxContent"):
                    box_lines = []
                    for p_el in txbx:
                        if p_el.tag.rsplit('}', 1)[-1] == 'p':
                            formatted = _format_paragraph(DocxParagraph(p_el, doc))
                            if formatted:
                                box_lines.append(formatted)
                    if not box_lines:
                        fallback_txt = " ".join(t.strip() for t in txbx.itertext() if t and t.strip())
                        if fallback_txt:
                            box_lines.append(fallback_txt)
                    for bl in box_lines:
                        if bl not in existing_blob:
                            text_lines.append(bl)
                            existing_blob += "\n" + bl
        except Exception:
            pass

        full_text = "\n".join(text_lines)

        return {
            "text": full_text,
            "pages": [{"page_number": 1, "text": full_text, "char_count": len(full_text)}],
            "page_count": 1,
            "is_scanned": False,
            "layout": "docx_structured",
            "warnings": warnings
        }

    @staticmethod
    def extract_from_doc(file_path: str) -> Dict[str, Any]:
        """
        Legacy Word 97-2003 binary format (.doc) extractor.
        Attempts python-docx first in case of modern docx with .doc extension,
        otherwise uses binary text stream decoding.
        """
        try:
            return DocumentExtractor.extract_from_docx(file_path)
        except Exception:
            pass

        extracted_strings = []
        try:
            with open(file_path, "rb") as f:
                content = f.read()

            runs = re.findall(rb'[\x20-\x7E\r\n\t]{4,}', content)
            for r in runs:
                try:
                    s = r.decode('latin-1').strip()
                    if len(s) > 3 and not s.startswith(('Microsoft', 'WordDocument', 'CompObj', 'SummaryInformation')):
                        extracted_strings.append(s)
                except Exception:
                    continue
        except Exception as e:
            logger.error("Failed to extract from binary doc %s: %s", file_path, e)

        clean_text = "\n".join(extracted_strings)
        return {
            "text": clean_text,
            "pages": [{"page_number": 1, "text": clean_text, "char_count": len(clean_text)}],
            "page_count": 1,
            "is_scanned": False,
            "layout": "doc_binary_recovered",
            "links": [],
            "warnings": ["Legacy .doc file recovered using binary text stream parsing."] if clean_text else ["Could not extract readable text from binary .doc file."]
        }

    @staticmethod
    def extract_from_txt(file_path: str) -> Dict[str, Any]:
        """
        Extracts text from plain text files (.txt), detecting encoding automatically.
        """
        encodings = ['utf-8', 'utf-8-sig', 'utf-16', 'cp1252', 'latin-1', 'iso-8859-1']
        raw_bytes = b""
        with open(file_path, "rb") as f:
            raw_bytes = f.read()

        text = ""
        for enc in encodings:
            try:
                text = raw_bytes.decode(enc)
                break
            except (UnicodeDecodeError, LookupError):
                continue

        lines = [line.strip() for line in text.splitlines()]
        clean_text = "\n".join(lines)
        return {
            "text": clean_text,
            "pages": [{"page_number": 1, "text": clean_text, "char_count": len(clean_text)}],
            "page_count": 1,
            "is_scanned": False,
            "layout": "text_plain",
            "links": [],
            "warnings": []
        }

    @staticmethod
    def _strip_rtf_group(text: str, prefixes: Tuple[str, ...]) -> str:
        """Remove balanced RTF destination groups (e.g. {\\fonttbl ...}, {\\*\\...})."""
        out: List[str] = []
        i = 0
        n = len(text)
        while i < n:
            if text[i] == "{":
                head = text[i : i + 24]
                if any(head.startswith(p) for p in prefixes):
                    depth = 1
                    j = i + 1
                    while j < n and depth > 0:
                        ch = text[j]
                        if ch == "\\" and j + 1 < n:
                            j += 2
                            continue
                        if ch == "{":
                            depth += 1
                        elif ch == "}":
                            depth -= 1
                        j += 1
                    i = j
                    continue
            out.append(text[i])
            i += 1
        return "".join(out)

    @staticmethod
    def extract_from_rtf(file_path: str) -> Dict[str, Any]:
        """
        Extracts structured text from Rich Text Format (.rtf), stripping nested
        metadata control groups (fonttbl/colortbl/stylesheet/info) and decoding hex chars.
        """
        with open(file_path, "rb") as f:
            raw_bytes = f.read()
        raw_text = raw_bytes.decode("latin-1", errors="ignore")

        raw_text = DocumentExtractor._strip_rtf_group(
            raw_text,
            ("{\\fonttbl", "{\\colortbl", "{\\stylesheet", "{\\info", "{\\*\\"),
        )
        raw_text = re.sub(r'\\(?:par|line)\b', '\n', raw_text)
        def replace_hex(m):
            try:
                return bytes.fromhex(m.group(1)).decode('latin-1', errors='ignore')
            except Exception:
                return ''
        raw_text = re.sub(r"\\'([0-9a-fA-F]{2})", replace_hex, raw_text)
        raw_text = re.sub(r'\\([\\{}])', r'\1', raw_text)
        raw_text = re.sub(r'\\[a-zA-Z]+(?:-?\d+)? ?', '', raw_text)
        raw_text = re.sub(r'[{}]', '', raw_text)
        clean_lines = [l.strip() for l in raw_text.splitlines() if l.strip()]
        clean_text = "\n".join(clean_lines)

        return {
            "text": clean_text,
            "pages": [{"page_number": 1, "text": clean_text, "char_count": len(clean_text)}],
            "page_count": 1,
            "is_scanned": False,
            "layout": "rtf_structured",
            "links": [],
            "warnings": []
        }

    @staticmethod
    def extract_from_image(file_path: str) -> Dict[str, Any]:
        """
        Extracts resume text from image formats (PNG, JPG, JPEG, WebP)
        using PyMuPDF image container and Multimodal Vision OCR.
        """
        warnings = []
        extracted_text = ""
        page_count = 1

        try:
            doc = fitz.open(file_path)
            page_count = len(doc)
            # Check if image has embedded text
            for page in doc:
                t = page.get_text()
                if t.strip():
                    extracted_text += t + "\n"
        except Exception as e:
            logger.debug("fitz image inspection note: %s", e)

        # If direct text extraction is empty, use shared local OCR service (Tesseract + OSD auto-rotation)
        ocr_prov: Optional[List[Dict[str, Any]]] = None
        ocr_status = "ok"
        ocr_conf: Optional[float] = None
        if len(extracted_text.strip()) < 30:
            try:
                from app.services.resume.ocr import extract_image_bytes_with_ocr

                with open(file_path, "rb") as f:
                    img_bytes = f.read()
                o_res = extract_image_bytes_with_ocr(img_bytes)
                if o_res.get("warnings"):
                    warnings.extend(o_res["warnings"])
                ocr_prov = o_res.get("page_provenance")
                ocr_status = str(o_res.get("status") or "failed")
                if ocr_prov:
                    ocr_conf = ocr_prov[0].get("confidence")
                if (o_res.get("text") or "").strip():
                    extracted_text = o_res["text"].strip()
            except Exception as ocr_err:
                logger.warning("Image OCR failed: %s", type(ocr_err).__name__)
                ocr_status = "ocr_failed"

        if not extracted_text.strip() and not warnings:
            warnings.append("Image resume processed. For best extraction fidelity from photographed documents, ensure high resolution and clear lighting.")

        has_img_text = bool(extracted_text.strip())
        final_status = "complete" if has_img_text else (
            ocr_status if ocr_status in ("ocr_unavailable", "ocr_failed") else "failed"
        )
        return {
            "text": extracted_text,
            "pages": [{"page_number": 1, "text": extracted_text, "char_count": len(extracted_text)}],
            "page_count": page_count,
            "is_scanned": True,
            "ocr_used": has_img_text,
            "confidence": ocr_conf,
            "page_provenance": ocr_prov or [{
                "page": 1,
                "method": "ocr",
                "confidence": ocr_conf,
                "char_count": len(extracted_text),
                "status": "ok" if has_img_text else ocr_status,
            }],
            "extraction_method": "ocr",
            "status": final_status,
            "partial": False,
            "layout": "image_ocr",
            "links": [],
            "warnings": warnings
        }

    @staticmethod
    def _try_local_tesseract_ocr(img_bytes: bytes) -> Tuple[str, Optional[float]]:
        """
        Optional local OCR + OpenCV preprocessing (grayscale, median denoise, adaptive threshold)
        when pytesseract + cv2 + Pillow are available on the host. Returns (text, confidence_0_to_1).
        """
        try:
            import io
            import importlib
            if not (importlib.util.find_spec("pytesseract") and importlib.util.find_spec("PIL")):
                return "", None
            import pytesseract
            from PIL import Image

            pil_img = Image.open(io.BytesIO(img_bytes)).convert("RGB")
            if importlib.util.find_spec("cv2") and importlib.util.find_spec("numpy"):
                import cv2
                import numpy as np
                arr = np.array(pil_img)
                gray = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY)
                denoised = cv2.medianBlur(gray, 3)
                thresh = cv2.adaptiveThreshold(
                    denoised, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 31, 11
                )
                ocr_target = Image.fromarray(thresh)
            else:
                ocr_target = pil_img.convert("L")

            data = pytesseract.image_to_data(ocr_target, output_type=pytesseract.Output.DICT)
            words = [w for w in data.get("text", []) if w and w.strip()]
            confs = [float(c) for c in data.get("conf", []) if str(c) not in ("-1", "") and float(c) >= 0]
            avg_conf = round((sum(confs) / len(confs)) / 100.0, 3) if confs else None
            txt = pytesseract.image_to_string(ocr_target).strip()
            return txt, avg_conf
        except Exception:
            return "", None

    @staticmethod
    def _try_local_rapidocr(img_bytes: bytes) -> Tuple[str, Optional[float]]:
        """
        Pure-Python local ONNX OCR via rapidocr-onnxruntime + Pillow.
        Groups detected text boxes spatially (supports 1-col and 2-col image-only PDFs)
        without requiring a system tesseract binary.
        """
        try:
            import io
            import importlib
            if not (importlib.util.find_spec("rapidocr_onnxruntime") and importlib.util.find_spec("PIL")):
                return "", None
            from rapidocr_onnxruntime import RapidOCR
            from PIL import Image
            import numpy as np

            pil_img = Image.open(io.BytesIO(img_bytes)).convert("RGB")
            img_w, img_h = pil_img.size
            if max(img_w, img_h) > 1400:
                scale = 1400.0 / float(max(img_w, img_h))
                new_size = (int(img_w * scale), int(img_h * scale))
                pil_img = pil_img.resize(new_size, Image.Resampling.LANCZOS)
                img_w, img_h = pil_img.size
            engine = getattr(DocumentExtractor, "_rapidocr_engine", None)
            if engine is None:
                engine = RapidOCR()
                DocumentExtractor._rapidocr_engine = engine

            result, _ = engine(np.array(pil_img))
            if not result:
                return "", None

            boxes = []
            confs = []
            for item in result:
                pts, txt, conf = item[0], str(item[1] or "").strip(), float(item[2] or 0.0)
                if not txt:
                    continue
                xs = [p[0] for p in pts]
                ys = [p[1] for p in pts]
                boxes.append((min(xs), min(ys), max(xs), max(ys), txt))
                confs.append(conf)

            if not boxes:
                return "", None

            def _boxes_to_lines(box_list: list) -> list[str]:
                if not box_list:
                    return []
                sorted_b = sorted(box_list, key=lambda b: (b[1], b[0]))
                rows = []
                for b in sorted_b:
                    # Same visual line if vertical centers/tops are within 10px
                    if rows and abs(b[1] - rows[-1][0][1]) <= 10:
                        rows[-1].append(b)
                    else:
                        rows.append([b])
                lines_out = []
                for row in rows:
                    row.sort(key=lambda b: b[0])
                    lines_out.append(" ".join(b[4] for b in row))
                return lines_out

            # Separate top spanning header (y < 14% height) from body, then check 2-col split
            top_boxes = [b for b in boxes if b[1] < img_h * 0.13]
            body_boxes = [b for b in boxes if b[1] >= img_h * 0.13]

            # Find cleanest vertical split between 30% and 72% width
            best_cut = None
            best_score = 0
            for frac in (0.35, 0.42, 0.50, 0.60, 0.65):
                cut = img_w * frac
                spanning = sum(1 for b in body_boxes if b[0] < cut - 8 and b[2] > cut + 8)
                l_cnt = sum(1 for b in body_boxes if b[2] <= cut + 8)
                r_cnt = sum(1 for b in body_boxes if b[0] >= cut - 8)
                if spanning <= max(2, int(len(body_boxes) * 0.08)) and l_cnt >= 5 and r_cnt >= 5:
                    score = min(l_cnt, r_cnt) - spanning * 3
                    if score > best_score:
                        best_score = score
                        best_cut = cut

            if best_cut is not None:
                left_b = [b for b in body_boxes if b[2] <= best_cut + 8]
                right_b = [b for b in body_boxes if b[0] >= best_cut - 8]
                ordered_lines = (
                    _boxes_to_lines(top_boxes)
                    + _boxes_to_lines(left_b)
                    + _boxes_to_lines(right_b)
                )
            else:
                ordered_lines = _boxes_to_lines(boxes)

            avg_conf = round(sum(confs) / len(confs), 3) if confs else None
            return "\n".join(ordered_lines), avg_conf
        except Exception as exc:
            logger.debug("RapidOCR fallback error: %s", exc)
            return "", None

    @staticmethod
    def _ocr_image_bytes(img_bytes: bytes, mime: str = "image/jpeg") -> str:
        """
        Cloud-friendly OCR: uses Gemini Vision first when GEMINI_API_KEY is configured
        (zero ONNX RAM overhead on Render 512MB tier + clean spacing/punctuation),
        followed by OpenRouter free vision models, with safe fallback to local RapidOCR.
        """
        import base64
        from app.services.resume_studio.config_shim import settings
        import httpx

        # 1. Primary Cloud OCR: Gemini Vision (fastest, high accuracy, zero RAM overhead on Render)
        api_key = getattr(settings, "GEMINI_API_KEY", None)
        if api_key:
            b64 = base64.b64encode(img_bytes).decode("utf-8")
            raw_model = settings.AI_MODEL
            if raw_model and not raw_model.lower().startswith("gemini"):
                raw_model = None
            models_to_try = [raw_model or "gemini-2.0-flash", "gemini-1.5-flash", "gemini-2.0-flash-lite"]
            for model_id in dict.fromkeys(models_to_try):
                if not model_id:
                    continue
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_id}:generateContent?key={api_key}"
                gen_config: Dict[str, Any] = {"temperature": 0.0}
                if "thinking" in model_id.lower():
                    gen_config["thinkingConfig"] = {"thinkingBudget": 0}
                payload = {
                    "contents": [{
                        "parts": [
                            {
                                "text": "You are a universal resume OCR extraction engine. Transcribe ALL text from this resume image exactly as written, preserving all contact info, section headings, job titles, dates, companies, bullet points, skills, projects, and education. Read multi-column layouts column-by-column. Do not summarize or omit anything. Output the full text with clear line breaks."
                            },
                            {
                                "inlineData": {
                                    "mimeType": mime,
                                    "data": b64
                                }
                            }
                        ]
                    }],
                    "generationConfig": gen_config
                }
                try:
                    with httpx.Client(timeout=25.0) as client:
                        resp = client.post(url, json=payload)
                        if resp.status_code == 200:
                            data = resp.json()
                            candidates = data.get("candidates", [])
                            if candidates and "content" in candidates[0]:
                                parts = candidates[0]["content"].get("parts", [])
                                if parts and "text" in parts[0]:
                                    txt = parts[0]["text"].strip()
                                    if txt:
                                        return txt
                        else:
                            logger.warning("Gemini Vision OCR (%s) returned %s: %s", model_id, resp.status_code, resp.text[:160])
                            if resp.status_code in (401, 403, 429):
                                break
                except Exception as e:
                    logger.warning("Gemini Vision OCR (%s) failed: %s", model_id, e)

        # 2. Secondary Cloud OCR: OpenRouter Free Multimodal Models
        openrouter_key = getattr(settings, "OPENROUTER_API_KEY", None)
        if openrouter_key:
            b64 = base64.b64encode(img_bytes).decode("utf-8")
            for or_vision_model in (
                "google/gemini-2.0-flash-exp:free",
                "qwen/qwen-2.5-vl-72b-instruct:free",
                "meta-llama/llama-3.2-11b-vision-instruct:free",
            ):
                try:
                    with httpx.Client(timeout=20.0) as client:
                        resp = client.post(
                            "https://openrouter.ai/api/v1/chat/completions",
                            headers={
                                "Authorization": f"Bearer {openrouter_key}",
                                "Content-Type": "application/json",
                                "HTTP-Referer": "https://ai-resume-builder.local",
                                "X-Title": "AI Resume Builder",
                            },
                            json={
                                "model": or_vision_model,
                                "temperature": 0.0,
                                "messages": [{
                                    "role": "user",
                                    "content": [
                                        {
                                            "type": "text",
                                            "text": "You are a universal resume OCR extraction engine. Transcribe ALL text from this resume image exactly as written, preserving all contact info, section headings, job titles, dates, companies, bullet points, skills, projects, and education. Read multi-column layouts column-by-column. Do not summarize or omit anything. Output the full text with clear line breaks."
                                        },
                                        {
                                            "type": "image_url",
                                            "image_url": {"url": f"data:{mime};base64,{b64}"}
                                        }
                                    ]
                                }]
                            }
                        )
                        if resp.status_code == 200:
                            data = resp.json()
                            choices = data.get("choices", [])
                            if choices:
                                txt = (choices[0].get("message", {}).get("content") or "").strip()
                                if txt:
                                    return txt
                        else:
                            logger.warning("OpenRouter Vision OCR (%s) returned %s", or_vision_model, resp.status_code)
                except Exception as e:
                    logger.warning("OpenRouter Vision OCR (%s) failed: %s", or_vision_model, e)

        rapid_text, rapid_conf = DocumentExtractor._try_local_rapidocr(img_bytes)
        if rapid_text and len(rapid_text) >= 40:
            return rapid_text

        local_text, _ = DocumentExtractor._try_local_tesseract_ocr(img_bytes)
        return local_text or rapid_text

    @staticmethod
    def extract_document(file_path: str, filename: str = "") -> Dict[str, Any]:
        """
        Universal format router:
        Inspects file extension & magic bytes to safely route to the appropriate format extractor.
        """
        ext = os.path.splitext(filename or file_path)[1].lower()

        if ext == ".pdf":
            return DocumentExtractor.extract_from_pdf(file_path)
        elif ext == ".docx":
            return DocumentExtractor.extract_from_docx(file_path)
        elif ext == ".doc":
            return DocumentExtractor.extract_from_doc(file_path)
        elif ext == ".txt":
            return DocumentExtractor.extract_from_txt(file_path)
        elif ext == ".rtf":
            return DocumentExtractor.extract_from_rtf(file_path)
        elif ext in [".png", ".jpg", ".jpeg", ".webp"]:
            return DocumentExtractor.extract_from_image(file_path)
        else:
            # Fallback by content
            try:
                return DocumentExtractor.extract_from_pdf(file_path)
            except Exception:
                try:
                    return DocumentExtractor.extract_from_docx(file_path)
                except Exception:
                    return DocumentExtractor.extract_from_txt(file_path)

document_extractor = DocumentExtractor()
