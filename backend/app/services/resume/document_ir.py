"""Hierarchical Intermediate Document Representation (Document IR).

Preserves document -> page -> layout region -> section -> block/bullet/table
relationships, bounding boxes, reading order, and source provenance WITHOUT
flattening the document into a single string. Pure Python stdlib / Pydantic v2.
"""
from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


class BBox(BaseModel):
    model_config = ConfigDict(extra="ignore")
    x0: float = 0.0
    y0: float = 0.0
    x1: float = 0.0
    y1: float = 0.0


class SpanIR(BaseModel):
    model_config = ConfigDict(extra="ignore")
    span_id: str
    block_id: str
    text: str
    page: int = 1
    bbox: Optional[BBox] = None
    extraction_method: Literal["native", "ocr", "vision"] = "native"
    confidence: Optional[float] = None


class BlockIR(BaseModel):
    model_config = ConfigDict(extra="ignore")
    block_id: str
    parent_id: str
    kind: Literal["heading", "paragraph", "bullet", "table_row", "image", "header", "footer"] = "paragraph"
    text: str = ""
    page: int = 1
    column_index: int = 0
    reading_order: int = 0
    bbox: Optional[BBox] = None
    spans: List[SpanIR] = Field(default_factory=list)
    source_evidence: str = ""


class TableCellIR(BaseModel):
    row: int
    col: int
    text: str = ""


class TableIR(BaseModel):
    table_id: str
    page: int = 1
    rows: List[List[str]] = Field(default_factory=list)
    cells: List[TableCellIR] = Field(default_factory=list)


class SectionIR(BaseModel):
    section_id: str
    section_type: str = "custom"
    heading_raw: str = ""
    page_start: int = 1
    page_end: int = 1
    blocks: List[BlockIR] = Field(default_factory=list)


class RegionIR(BaseModel):
    region_id: str
    page: int = 1
    column_index: int = 0
    region_type: Literal["header_band", "main_column", "sidebar", "footer_band", "body"] = "body"
    bbox: Optional[BBox] = None
    blocks: List[BlockIR] = Field(default_factory=list)


class PageIR(BaseModel):
    page_number: int
    extraction_method: Literal["native", "ocr", "hybrid"] = "native"
    confidence: Optional[float] = None
    layout_type: str = "single_column"
    regions: List[RegionIR] = Field(default_factory=list)
    tables: List[TableIR] = Field(default_factory=list)


class DocumentIR(BaseModel):
    """Canonical hierarchical IR produced before semantic extraction & graphing."""
    model_config = ConfigDict(extra="ignore")

    ir_version: str = "1.0.0"
    filename: str = ""
    file_kind: str = "pdf"
    page_count: int = 1
    layout_type: str = "single_column"
    pages: List[PageIR] = Field(default_factory=list)
    sections: List[SectionIR] = Field(default_factory=list)


def build_document_ir(
    filename: str,
    file_kind: str,
    raw_text: str,
    ext_meta: Optional[Dict[str, Any]] = None,
    page_provenance: Optional[List[Dict[str, Any]]] = None,
) -> DocumentIR:
    """Build a structured ``DocumentIR`` from existing extractor metadata.

    Regions are classified from block geometry plus per-page layout metadata
    (header band / sidebar / main column / footer band). Sections are typed via
    the shared ``SectionSegmenter`` so the IR carries real semantic sections,
    not one opaque blob. Consecutive pipe-delimited blocks become ``TableIR``
    rows (DOCX table output), keeping table structure instead of flattening.
    """
    meta = ext_meta or {}
    prov_map: Dict[int, Dict[str, Any]] = {
        int(p.get("page") or 1): p for p in (page_provenance or []) if isinstance(p, dict)
    }
    page_count = max(1, int(meta.get("page_count") or len(prov_map) or 1))
    layout_type = str(meta.get("layout") or "single_column")

    # Group source_blocks by page
    blocks_by_page: Dict[int, List[Dict[str, Any]]] = {}
    for sb in meta.get("source_blocks") or []:
        if not isinstance(sb, dict):
            continue
        pno = max(1, int(sb.get("page") or 1))
        blocks_by_page.setdefault(pno, []).append(sb)

    # Per-page layout metadata (PDF pages_content: is_two_column/column_count/has_sidebar/sidebar_side)
    page_meta_by_num: Dict[int, Dict[str, Any]] = {}
    for i, pm in enumerate(meta.get("pages") or [], start=1):
        if isinstance(pm, dict):
            page_meta_by_num[int(pm.get("page_number") or i)] = pm

    pages: List[PageIR] = []
    tables: List[TableIR] = []
    table_idx = 0
    for pno in range(1, page_count + 1):
        pp = prov_map.get(pno) or {}
        method_raw = str(pp.get("method") or "native")
        method: Literal["native", "ocr", "hybrid"] = (
            method_raw if method_raw in ("native", "ocr", "hybrid") else "native"
        )
        pmeta = page_meta_by_num.get(pno) or {}
        src_blocks = blocks_by_page.get(pno) or []

        # Page extents from block geometry (fallback: A4-ish defaults)
        max_x, max_y = 595.0, 842.0
        if src_blocks:
            xs1, ys1 = [], []
            for sb in src_blocks:
                bb = sb.get("bbox") or []
                if len(bb) == 4:
                    xs1.append(float(bb[2]))
                    ys1.append(float(bb[3]))
            if xs1:
                max_x = max(max_x, max(xs1))
                max_y = max(max_y, max(ys1))

        has_sidebar = bool(pmeta.get("has_sidebar"))
        sidebar_side = str(pmeta.get("sidebar_side") or "") or None
        classify_geometry = len(src_blocks) >= 3

        region_blocks: Dict[str, List[BlockIR]] = {
            "header_band": [], "sidebar": [], "main_column": [], "footer_band": [],
        }
        pipe_run: List[List[str]] = []
        for idx, sb in enumerate(src_blocks, start=1):
            bb_raw = sb.get("bbox") or []
            bbox = (
                BBox(x0=float(bb_raw[0]), y0=float(bb_raw[1]), x1=float(bb_raw[2]), y1=float(bb_raw[3]))
                if len(bb_raw) == 4
                else None
            )
            txt = str(sb.get("text") or "").strip()
            kind: Literal["heading", "paragraph", "bullet", "table_row", "image", "header", "footer"] = (
                "bullet" if txt.startswith(("-", "*", "•", "▪", "▸")) else "paragraph"
            )
            bid = str(sb.get("block_id") or f"p{pno}_b{idx}")
            block = BlockIR(
                block_id=bid,
                parent_id=f"p{pno}_r1",
                kind=kind,
                text=txt,
                page=pno,
                reading_order=idx,
                bbox=bbox,
                spans=[
                    SpanIR(
                        span_id=f"{bid}_s1",
                        block_id=bid,
                        text=txt,
                        page=pno,
                        bbox=bbox,
                        extraction_method="ocr" if method == "ocr" else "native",
                        confidence=pp.get("confidence"),
                    )
                ],
                source_evidence=txt[:180],
            )
            # Region classification
            if classify_geometry and bbox is not None:
                if bbox.y0 <= 0.12 * max_y:
                    rtype = "header_band"
                elif bbox.y1 >= 0.92 * max_y:
                    rtype = "footer_band"
                elif has_sidebar:
                    if sidebar_side == "left" and bbox.x1 <= 0.36 * max_x:
                        rtype = "sidebar"
                    elif sidebar_side == "right" and bbox.x0 >= 0.64 * max_x:
                        rtype = "sidebar"
                    elif not sidebar_side and bbox.x1 <= 0.40 * max_x:
                        rtype = "sidebar"
                    else:
                        rtype = "main_column"
                else:
                    rtype = "main_column"
            else:
                rtype = "main_column"
            region_blocks[rtype].append(block)

            # Pipe-delimited rows -> TableIR (DOCX table output)
            if txt.count(" | ") >= 1:
                pipe_run.append([c.strip() for c in txt.split(" | ") if c.strip()])
            elif pipe_run:
                table_idx += 1
                tables.append(TableIR(table_id=f"tbl_p{pno}_{table_idx}", page=pno, rows=list(pipe_run)))
                pipe_run = []
        if pipe_run:
            table_idx += 1
            tables.append(TableIR(table_id=f"tbl_p{pno}_{table_idx}", page=pno, rows=list(pipe_run)))

        # Assign sequential reading order across regions (header -> sidebar -> main -> footer)
        regions: List[RegionIR] = []
        order = 1
        for rtype in ("header_band", "sidebar", "main_column", "footer_band"):
            blks = region_blocks[rtype]
            if not blks:
                continue
            for b in blks:
                b.reading_order = order
                order += 1
            regions.append(
                RegionIR(
                    region_id=f"p{pno}_r{len(regions) + 1}",
                    page=pno,
                    region_type=rtype,  # type: ignore[arg-type]
                    blocks=blks,
                )
            )
        if not regions:
            regions.append(RegionIR(region_id=f"p{pno}_r1", page=pno, region_type="body", blocks=[]))

        pages.append(
            PageIR(
                page_number=pno,
                extraction_method=method,
                confidence=pp.get("confidence"),
                layout_type=layout_type,
                regions=regions,
                tables=[t for t in tables if t.page == pno],
            )
        )

    # Typed semantic sections via the shared SectionSegmenter (single source of truth)
    sections: List[SectionIR] = []
    if raw_text and raw_text.strip():
        sec_blocks: List[Dict[str, Any]] = []
        try:
            from app.services.resume_studio.section_segmenter import SectionSegmenter

            sec_blocks = SectionSegmenter.segment(raw_text)
        except Exception:  # noqa: BLE001 - IR must never fail on segmentation issues
            sec_blocks = []
        if sec_blocks:
            for si, sb in enumerate(sec_blocks, start=1):
                stype = str(sb.get("section_type") or "custom")
                heading = str(sb.get("heading_raw") or "")
                page = max(1, int(sb.get("page") or 1))
                ir_blocks: List[BlockIR] = []
                line_no = 0
                for line in str(sb.get("text") or "").splitlines():
                    s = line.strip()
                    if not s:
                        continue
                    line_no += 1
                    kind: Literal["heading", "paragraph", "bullet", "table_row", "image", "header", "footer"] = (
                        "bullet" if s.startswith(("-", "*", "•", "▪", "▸")) else "paragraph"
                    )
                    ir_blocks.append(
                        BlockIR(
                            block_id=f"sec{si}_b{line_no}",
                            parent_id=f"sec_{si}",
                            kind=kind,
                            text=s,
                            page=page,
                            reading_order=line_no,
                            source_evidence=s[:180],
                        )
                    )
                if ir_blocks:
                    sections.append(
                        SectionIR(
                            section_id=f"sec_{si}",
                            section_type=stype,
                            heading_raw=heading,
                            page_start=page,
                            page_end=page,
                            blocks=ir_blocks,
                        )
                    )
        if not sections:
            # Fallback: line-level grouping when segmentation yields nothing
            cur_id = "sec_1"
            cur_blocks: List[BlockIR] = []
            order = 0
            for line in raw_text.splitlines():
                s = line.strip()
                if not s:
                    continue
                order += 1
                cur_blocks.append(
                    BlockIR(
                        block_id=f"txt_b{order}",
                        parent_id=cur_id,
                        kind="bullet" if s.startswith(("-", "*", "•", "▪")) else "paragraph",
                        text=s,
                        page=1,
                        reading_order=order,
                        source_evidence=s[:180],
                    )
                )
            if cur_blocks:
                sections.append(SectionIR(section_id=cur_id, section_type="document", blocks=cur_blocks))

    return DocumentIR(
        filename=filename,
        file_kind=file_kind,
        page_count=page_count,
        layout_type=layout_type,
        pages=pages,
        sections=sections,
    )
