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
    """Build a structured ``DocumentIR`` from existing extractor metadata."""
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

    pages: List[PageIR] = []
    for pno in range(1, page_count + 1):
        pp = prov_map.get(pno) or {}
        method_raw = str(pp.get("method") or "native")
        method: Literal["native", "ocr", "hybrid"] = (
            method_raw if method_raw in ("native", "ocr", "hybrid") else "native"
        )
        reg_id = f"p{pno}_r1"
        ir_blocks: List[BlockIR] = []
        for idx, sb in enumerate(blocks_by_page.get(pno) or [], start=1):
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
            ir_blocks.append(
                BlockIR(
                    block_id=bid,
                    parent_id=reg_id,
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
            )
        pages.append(
            PageIR(
                page_number=pno,
                extraction_method=method,
                confidence=pp.get("confidence"),
                layout_type=layout_type,
                regions=[RegionIR(region_id=reg_id, page=pno, region_type="body", blocks=ir_blocks)],
            )
        )

    # Lightweight line-level section grouping when raw_text is present
    sections: List[SectionIR] = []
    if raw_text:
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
