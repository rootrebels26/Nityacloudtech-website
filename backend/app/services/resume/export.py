"""Resume export helpers: DOCX (python-docx) and template-matched A4 PDF (PyMuPDF).

Both generators consume ONE canonical ``TEMPLATE_DESIGN_TOKENS`` dictionary so
page size (A4 210x297 mm), margins (42 pt), font family, sizes, line height,
colors, header alignment, section rules, and pagination hints stay synchronized
across preview, PDF, and DOCX.
"""
from __future__ import annotations

import html
import io
from typing import Any

# Canonical A4 page & margin constants shared by PDF and DOCX exporters.
PAGE_WIDTH_MM = 210.0
PAGE_HEIGHT_MM = 297.0
PAGE_MARGIN_PT = 42.0

TEMPLATE_DESIGN_TOKENS: dict[str, dict[str, Any]] = {
    "classic": {
        "accent_hex": "#1d4ed8",
        "accent_rgb": (29, 78, 216),
        "rule_hex": "#bfdbfe",
        "ink_hex": "#0f172a",
        "ink_rgb": (15, 23, 42),
        "muted_hex": "#475569",
        "muted_rgb": (71, 85, 105),
        "font_family_css": "Helvetica, Arial, sans-serif",
        "font_family_docx": "Arial",
        "name_pt": 18.0,
        "role_pt": 10.5,
        "heading_pt": 10.0,
        "body_pt": 9.8,
        "bullet_pt": 9.5,
        "contact_pt": 8.6,
        "line_height": 1.42,
        "header_align": "center",
    },
    "modern": {
        "accent_hex": "#0284c7",
        "accent_rgb": (2, 132, 199),
        "rule_hex": "#bae6fd",
        "ink_hex": "#0f172a",
        "ink_rgb": (15, 23, 42),
        "muted_hex": "#475569",
        "muted_rgb": (71, 85, 105),
        "font_family_css": "Helvetica, Arial, sans-serif",
        "font_family_docx": "Arial",
        "name_pt": 18.0,
        "role_pt": 10.5,
        "heading_pt": 10.0,
        "body_pt": 9.8,
        "bullet_pt": 9.5,
        "contact_pt": 8.6,
        "line_height": 1.42,
        "header_align": "left",
    },
    "minimal": {
        "accent_hex": "#0f172a",
        "accent_rgb": (15, 23, 42),
        "rule_hex": "#cbd5e1",
        "ink_hex": "#0f172a",
        "ink_rgb": (15, 23, 42),
        "muted_hex": "#475569",
        "muted_rgb": (71, 85, 105),
        "font_family_css": "Helvetica, Arial, sans-serif",
        "font_family_docx": "Arial",
        "name_pt": 18.0,
        "role_pt": 10.5,
        "heading_pt": 10.0,
        "body_pt": 9.8,
        "bullet_pt": 9.5,
        "contact_pt": 8.6,
        "line_height": 1.42,
        "header_align": "left",
    },
}


def get_template_tokens(template_id: str | None) -> tuple[str, dict[str, Any]]:
    tpl = template_id if template_id in TEMPLATE_DESIGN_TOKENS else "classic"
    return tpl, TEMPLATE_DESIGN_TOKENS[tpl]


def _str_list(items: Any) -> list[str]:
    if not isinstance(items, list):
        return []
    return [str(x).strip() for x in items if str(x).strip()]


def _set_paragraph_bottom_border(paragraph: Any, color_hex: str, size_eighths_pt: int = 6) -> None:
    """Apply a clean native Word bottom border rule matching the PDF section underline."""
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn

    p_pr = paragraph._p.get_or_add_pPr()
    p_bdr = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), str(size_eighths_pt))
    bottom.set(qn("w:space"), "2")
    bottom.set(qn("w:color"), color_hex.lstrip("#").upper())
    p_bdr.append(bottom)
    p_pr.append(p_bdr)


def build_resume_docx(
    title: str,
    target_role: str | None,
    data: dict,
    template_id: str | None = "classic",
) -> bytes:
    """Render structured resume JSON into an editable A4 DOCX synchronized with PDF tokens."""
    from docx import Document
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.shared import Mm, Pt, RGBColor

    tpl, tok = get_template_tokens(template_id)
    doc = Document()

    # Exact A4 page size and identical 42pt margins as build_resume_pdf.
    for section in doc.sections:
        section.page_width = Mm(PAGE_WIDTH_MM)
        section.page_height = Mm(PAGE_HEIGHT_MM)
        section.top_margin = Pt(PAGE_MARGIN_PT)
        section.bottom_margin = Pt(PAGE_MARGIN_PT)
        section.left_margin = Pt(PAGE_MARGIN_PT)
        section.right_margin = Pt(PAGE_MARGIN_PT)

    accent_rgb = RGBColor(*tok["accent_rgb"])
    ink_rgb = RGBColor(*tok["ink_rgb"])
    muted_rgb = RGBColor(*tok["muted_rgb"])
    font_name = tok["font_family_docx"]
    line_h = tok["line_height"]
    is_center = tok["header_align"] == "center"

    def _style_run(run: Any, size_pt: float, color: Any = ink_rgb, bold: bool = False) -> None:
        run.font.name = font_name
        run.font.size = Pt(size_pt)
        run.font.color.rgb = color
        run.bold = bold

    contact = data.get("contact") if isinstance(data.get("contact"), dict) else {}
    name = str(contact.get("name") or title or "Candidate Resume").strip()

    name_p = doc.add_paragraph()
    name_p.paragraph_format.space_before = Pt(0)
    name_p.paragraph_format.space_after = Pt(2)
    name_p.paragraph_format.keep_with_next = True
    if is_center:
        name_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    _style_run(name_p.add_run(name), tok["name_pt"], RGBColor(2, 6, 23), bold=True)

    if target_role:
        role_p = doc.add_paragraph()
        role_p.paragraph_format.space_before = Pt(0)
        role_p.paragraph_format.space_after = Pt(4)
        role_p.paragraph_format.keep_with_next = True
        if is_center:
            role_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        _style_run(role_p.add_run(target_role.strip()), tok["role_pt"], accent_rgb, bold=True)

    contact_parts = [
        str(contact.get(k)).strip()
        for k in ("email", "phone", "location", "linkedin", "github")
        if contact.get(k)
    ]
    if contact_parts:
        cp = doc.add_paragraph()
        cp.paragraph_format.space_before = Pt(0)
        cp.paragraph_format.space_after = Pt(8)
        if is_center:
            cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        _style_run(cp.add_run("  •  ".join(contact_parts)), tok["contact_pt"], muted_rgb)
        _set_paragraph_bottom_border(cp, tok["accent_hex"] if tpl == "classic" else tok["rule_hex"], size_eighths_pt=12 if tpl == "classic" else 6)

    def add_section(heading_text: str) -> None:
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(9)
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.keep_with_next = True
        _style_run(p.add_run(heading_text.upper()), tok["heading_pt"], accent_rgb, bold=True)
        _set_paragraph_bottom_border(p, tok["rule_hex"], size_eighths_pt=6)

    summary = str(data.get("summary") or "").strip()
    if summary:
        add_section("Professional Summary")
        sp = doc.add_paragraph()
        sp.paragraph_format.space_after = Pt(4)
        sp.paragraph_format.line_spacing = line_h
        _style_run(sp.add_run(summary), tok["body_pt"], ink_rgb)

    skills = _str_list(data.get("skills"))
    if skills:
        add_section("Skills")
        sk = doc.add_paragraph()
        sk.paragraph_format.space_after = Pt(4)
        sk.paragraph_format.line_spacing = line_h
        _style_run(sk.add_run(" • ".join(skills)), tok["body_pt"], ink_rgb)

    experience = data.get("experience") if isinstance(data.get("experience"), list) else []
    if experience:
        add_section("Work Experience")
        for item in experience:
            if not isinstance(item, dict):
                continue
            role_title = str(item.get("title") or "").strip()
            company = str(item.get("company") or "").strip()
            duration = str(item.get("duration") or "").strip()
            header_line = " — ".join(p for p in (role_title, company) if p)
            if header_line or duration:
                hp = doc.add_paragraph()
                hp.paragraph_format.space_before = Pt(2)
                hp.paragraph_format.space_after = Pt(2)
                hp.paragraph_format.keep_with_next = True
                if header_line:
                    _style_run(hp.add_run(header_line), tok["body_pt"], ink_rgb, bold=True)
                if duration:
                    _style_run(hp.add_run(f" ({duration})" if header_line else duration), tok["contact_pt"], muted_rgb)
            for bullet in _str_list(item.get("bullets")):
                bp = doc.add_paragraph(style="List Bullet")
                bp.paragraph_format.space_after = Pt(2)
                bp.paragraph_format.line_spacing = line_h
                _style_run(bp.add_run(bullet), tok["bullet_pt"], ink_rgb)

    projects = data.get("projects") if isinstance(data.get("projects"), list) else []
    if projects:
        add_section("Projects")
        for item in projects:
            if not isinstance(item, dict):
                continue
            pname = str(item.get("name") or "").strip()
            if pname:
                pp = doc.add_paragraph()
                pp.paragraph_format.space_before = Pt(2)
                pp.paragraph_format.space_after = Pt(2)
                pp.paragraph_format.keep_with_next = True
                _style_run(pp.add_run(pname), tok["body_pt"], ink_rgb, bold=True)
            for bullet in _str_list(item.get("bullets")):
                bp = doc.add_paragraph(style="List Bullet")
                bp.paragraph_format.space_after = Pt(2)
                bp.paragraph_format.line_spacing = line_h
                _style_run(bp.add_run(bullet), tok["bullet_pt"], ink_rgb)

    education = data.get("education") if isinstance(data.get("education"), list) else []
    if education:
        add_section("Education")
        for edu in education:
            if isinstance(edu, dict):
                line = str(edu.get("raw") or "").strip() or " — ".join(
                    str(edu.get(k) or "").strip()
                    for k in ("degree", "institution", "year")
                    if edu.get(k)
                )
            else:
                line = str(edu).strip()
            if line:
                ep = doc.add_paragraph(style="List Bullet")
                ep.paragraph_format.space_after = Pt(2)
                ep.paragraph_format.line_spacing = line_h
                _style_run(ep.add_run(line), tok["bullet_pt"], ink_rgb)

    certs = _str_list(data.get("certifications"))
    if certs:
        add_section("Certifications")
        for c in certs:
            cp = doc.add_paragraph(style="List Bullet")
            cp.paragraph_format.space_after = Pt(2)
            _style_run(cp.add_run(c), tok["bullet_pt"], ink_rgb)

    achievements = _str_list(data.get("achievements"))
    if achievements:
        add_section("Achievements")
        for ach in achievements:
            ap = doc.add_paragraph(style="List Bullet")
            ap.paragraph_format.space_after = Pt(2)
            _style_run(ap.add_run(ach), tok["bullet_pt"], ink_rgb)

    internships = data.get("internships") if isinstance(data.get("internships"), list) else []
    if internships:
        add_section("Internships")
        for item in internships:
            if not isinstance(item, dict):
                continue
            head = " — ".join(
                str(item.get(k) or "").strip()
                for k in ("role", "organization")
                if item.get(k)
            )
            dur = str(item.get("duration") or "").strip()
            if head or dur:
                hp = doc.add_paragraph()
                hp.paragraph_format.space_after = Pt(2)
                hp.paragraph_format.keep_with_next = True
                _style_run(hp.add_run(head or "Intern"), tok["body_pt"], ink_rgb, bold=True)
                if dur:
                    _style_run(hp.add_run(f" ({dur})"), tok["contact_pt"], muted_rgb)
            for bullet in _str_list(item.get("responsibilities") or item.get("bullets")):
                bp = doc.add_paragraph(style="List Bullet")
                bp.paragraph_format.space_after = Pt(2)
                _style_run(bp.add_run(bullet), tok["bullet_pt"], ink_rgb)

    publications = data.get("publications") if isinstance(data.get("publications"), list) else []
    if publications:
        add_section("Publications")
        for pub in publications:
            line = str(pub.get("title") or "").strip() if isinstance(pub, dict) else str(pub).strip()
            if line:
                pp = doc.add_paragraph(style="List Bullet")
                pp.paragraph_format.space_after = Pt(2)
                _style_run(pp.add_run(line), tok["bullet_pt"], ink_rgb)

    volunteer = data.get("volunteerExperience") if isinstance(data.get("volunteerExperience"), list) else []
    if volunteer:
        add_section("Volunteer Experience")
        for vol in volunteer:
            if not isinstance(vol, dict):
                continue
            line = " — ".join(str(vol.get(k) or "").strip() for k in ("role", "organization", "duration") if vol.get(k))
            if line:
                vp = doc.add_paragraph(style="List Bullet")
                vp.paragraph_format.space_after = Pt(2)
                _style_run(vp.add_run(line), tok["bullet_pt"], ink_rgb)

    languages = data.get("languages") if isinstance(data.get("languages"), list) else []
    if languages:
        lang_strs = [
            (f"{l.get('name')} ({l.get('proficiency')})" if isinstance(l, dict) and l.get("proficiency") else (str(l.get("name")) if isinstance(l, dict) else str(l))).strip()
            for l in languages
            if (l.get("name") if isinstance(l, dict) else l)
        ]
        if lang_strs:
            add_section("Languages")
            lp = doc.add_paragraph()
            lp.paragraph_format.space_after = Pt(2)
            _style_run(lp.add_run(" • ".join(lang_strs)), tok["body_pt"], ink_rgb)

    custom_sections = data.get("customSections") if isinstance(data.get("customSections"), list) else []
    for sec in custom_sections:
        if not isinstance(sec, dict):
            continue
        sec_title = str(sec.get("sectionTitle") or sec.get("title") or "").strip()
        sec_content = str(sec.get("content") or "").strip()
        sec_items = sec.get("items") if isinstance(sec.get("items"), list) else []
        if not sec_title or (not sec_content and not sec_items):
            continue
        add_section(sec_title)
        if sec_content:
            cp = doc.add_paragraph()
            cp.paragraph_format.space_after = Pt(2)
            _style_run(cp.add_run(sec_content), tok["body_pt"], ink_rgb)
        for it in sec_items:
            if not isinstance(it, dict):
                continue
            line = " — ".join(str(it.get(k) or "").strip() for k in ("title", "subtitle", "description") if it.get(k))
            if line:
                ip = doc.add_paragraph(style="List Bullet")
                ip.paragraph_format.space_after = Pt(2)
                _style_run(ip.add_run(line), tok["bullet_pt"], ink_rgb)

    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def build_resume_pdf(
    title: str,
    target_role: str | None,
    data: dict,
    template_id: str | None = "classic",
) -> bytes:
    """Render structured resume JSON into an A4 PDF synchronized with DOCX design tokens."""
    import fitz

    tpl, tok = get_template_tokens(template_id)
    contact = data.get("contact") if isinstance(data.get("contact"), dict) else {}
    name = html.escape(str(contact.get("name") or title or "Candidate Resume").strip())
    role_html = (
        f"<p class='role'>{html.escape(target_role.strip())}</p>" if target_role else ""
    )
    contact_parts = [
        html.escape(str(contact.get(k)).strip())
        for k in ("email", "phone", "location", "linkedin", "github")
        if contact.get(k)
    ]
    contact_html = (
        f"<p class='contact'>{' &nbsp;&bull;&nbsp; '.join(contact_parts)}</p>"
        if contact_parts
        else ""
    )

    accent = tok["accent_hex"]
    rule = tok["rule_hex"]
    header_css = (
        f"border-bottom: 2pt solid {accent}; padding-bottom: 7pt; margin-bottom: 8pt; text-align: center;"
        if tpl == "classic"
        else (
            f"border-left: 3.5pt solid {accent}; padding-left: 10pt; margin-bottom: 10pt;"
            if tpl == "modern"
            else f"border-bottom: 1pt solid {rule}; padding-bottom: 7pt; margin-bottom: 8pt;"
        )
    )

    blocks: list[str] = [f"<div class='hdr'><h1>{name}</h1>{role_html}{contact_html}</div>"]

    summary = str(data.get("summary") or "").strip()
    if summary:
        blocks.append(f"<h2>Professional Summary</h2><p>{html.escape(summary)}</p>")

    skills = _str_list(data.get("skills"))
    if skills:
        if tpl == "modern":
            chips = " ".join(f"<span class='chip'>{html.escape(s)}</span>" for s in skills)
            blocks.append(f"<h2>Skills</h2><p class='chips'>{chips}</p>")
        else:
            blocks.append(f"<h2>Skills</h2><p>{' &bull; '.join(html.escape(s) for s in skills)}</p>")

    experience = data.get("experience") if isinstance(data.get("experience"), list) else []
    if experience:
        items_html = []
        for item in experience:
            if not isinstance(item, dict):
                continue
            head = " — ".join(
                html.escape(str(item.get(k)).strip())
                for k in ("title", "company")
                if item.get(k)
            )
            dur = str(item.get("duration") or "").strip()
            if dur:
                head += f" <span class='muted'>({html.escape(dur)})</span>"
            bullets = "".join(
                f"<li>{html.escape(b)}</li>" for b in _str_list(item.get("bullets"))
            )
            items_html.append(
                f"<div class='entry'><p class='entry-title'>{head or 'Role'}</p>"
                f"{f'<ul>{bullets}</ul>' if bullets else ''}</div>"
            )
        if items_html:
            blocks.append(f"<h2>Work Experience</h2>{''.join(items_html)}")

    projects = data.get("projects") if isinstance(data.get("projects"), list) else []
    if projects:
        items_html = []
        for item in projects:
            if not isinstance(item, dict):
                continue
            pname = html.escape(str(item.get("name") or "Project").strip())
            bullets = "".join(
                f"<li>{html.escape(b)}</li>" for b in _str_list(item.get("bullets"))
            )
            items_html.append(
                f"<div class='entry'><p class='entry-title'>{pname}</p>"
                f"{f'<ul>{bullets}</ul>' if bullets else ''}</div>"
            )
        if items_html:
            blocks.append(f"<h2>Projects</h2>{''.join(items_html)}")

    education = data.get("education") if isinstance(data.get("education"), list) else []
    if education:
        edus = []
        for edu in education:
            if isinstance(edu, dict):
                line = str(edu.get("raw") or "").strip() or " — ".join(
                    str(edu.get(k) or "").strip()
                    for k in ("degree", "institution", "year")
                    if edu.get(k)
                )
            else:
                line = str(edu).strip()
            if line:
                edus.append(f"<li>{html.escape(line)}</li>")
        if edus:
            blocks.append(f"<div class='entry'><h2>Education</h2><ul>{''.join(edus)}</ul></div>")

    certs = _str_list(data.get("certifications"))
    if certs:
        c_html = "".join(f"<li>{html.escape(c)}</li>" for c in certs)
        blocks.append(f"<div class='entry'><h2>Certifications</h2><ul>{c_html}</ul></div>")

    achievements = _str_list(data.get("achievements"))
    if achievements:
        a_html = "".join(f"<li>{html.escape(a)}</li>" for a in achievements)
        blocks.append(f"<div class='entry'><h2>Achievements</h2><ul>{a_html}</ul></div>")

    internships = data.get("internships") if isinstance(data.get("internships"), list) else []
    if internships:
        i_html = []
        for item in internships:
            if not isinstance(item, dict):
                continue
            head = " — ".join(html.escape(str(item.get(k)).strip()) for k in ("role", "organization") if item.get(k))
            dur = str(item.get("duration") or "").strip()
            if dur:
                head += f" <span class='muted'>({html.escape(dur)})</span>"
            bs = "".join(f"<li>{html.escape(b)}</li>" for b in _str_list(item.get("responsibilities") or item.get("bullets")))
            i_html.append(f"<div class='entry'><p class='entry-title'>{head or 'Intern'}</p>{f'<ul>{bs}</ul>' if bs else ''}</div>")
        if i_html:
            blocks.append(f"<h2>Internships</h2>{''.join(i_html)}")

    publications = data.get("publications") if isinstance(data.get("publications"), list) else []
    if publications:
        p_html = "".join(
            f"<li>{html.escape(str(p.get('title') or '').strip() if isinstance(p, dict) else str(p).strip())}</li>"
            for p in publications
            if (p.get("title") if isinstance(p, dict) else p)
        )
        if p_html:
            blocks.append(f"<div class='entry'><h2>Publications</h2><ul>{p_html}</ul></div>")

    volunteer = data.get("volunteerExperience") if isinstance(data.get("volunteerExperience"), list) else []
    if volunteer:
        v_html = "".join(
            f"<li>{html.escape(' — '.join(str(v.get(k) or '').strip() for k in ('role', 'organization', 'duration') if v.get(k)))}</li>"
            for v in volunteer if isinstance(v, dict)
        )
        if v_html:
            blocks.append(f"<div class='entry'><h2>Volunteer Experience</h2><ul>{v_html}</ul></div>")

    languages = data.get("languages") if isinstance(data.get("languages"), list) else []
    if languages:
        lang_strs = [
            html.escape((f"{l.get('name')} ({l.get('proficiency')})" if isinstance(l, dict) and l.get("proficiency") else (str(l.get("name")) if isinstance(l, dict) else str(l))).strip())
            for l in languages
            if (l.get("name") if isinstance(l, dict) else l)
        ]
        if lang_strs:
            blocks.append(f"<div class='entry'><h2>Languages</h2><p>{' &bull; '.join(lang_strs)}</p></div>")

    custom_sections = data.get("customSections") if isinstance(data.get("customSections"), list) else []
    for sec in custom_sections:
        if not isinstance(sec, dict):
            continue
        sec_title = str(sec.get("sectionTitle") or sec.get("title") or "").strip()
        sec_content = str(sec.get("content") or "").strip()
        sec_items = sec.get("items") if isinstance(sec.get("items"), list) else []
        if not sec_title or (not sec_content and not sec_items):
            continue
        if sec_content:
            blocks.append(f"<div class='entry'><h2>{html.escape(sec_title)}</h2><p>{html.escape(sec_content)}</p></div>")
        else:
            li_html = "".join(
                f"<li>{html.escape(' — '.join(str(it.get(k) or '').strip() for k in ('title', 'subtitle', 'description') if it.get(k)))}</li>"
                for it in sec_items if isinstance(it, dict)
            )
            if li_html:
                blocks.append(f"<div class='entry'><h2>{html.escape(sec_title)}</h2><ul>{li_html}</ul></div>")

    html_doc = f"""
    <html>
    <head>
    <style>
      body {{ font-family: {tok['font_family_css']}; color: {tok['ink_hex']}; font-size: {tok['body_pt']}pt; line-height: {tok['line_height']}; }}
      .hdr {{ {header_css} }}
      h1 {{ font-size: {tok['name_pt']}pt; margin: 0 0 2pt 0; color: #020617; }}
      .role {{ font-size: {tok['role_pt']}pt; font-weight: bold; color: {accent}; margin: 0 0 4pt 0; }}
      .contact {{ font-size: {tok['contact_pt']}pt; color: {tok['muted_hex']}; margin: 0; }}
      h2 {{ font-size: {tok['heading_pt']}pt; text-transform: uppercase; letter-spacing: 0.6pt; color: {accent}; border-bottom: 0.75pt solid {rule}; margin: 8.5pt 0 3.5pt 0; padding-bottom: 2pt; break-after: avoid; page-break-after: avoid; }}
      p {{ margin: 0 0 2.5pt 0; }}
      .chips {{ line-height: 1.65; }}
      .chip {{ background: #f1f5f9; border: 0.5pt solid #cbd5e1; color: #1e293b; padding: 1.5pt 6pt; margin-right: 4pt; font-size: 8.6pt; }}
      .entry {{ margin-bottom: 4pt; break-inside: avoid; page-break-inside: avoid; }}
      .entry-title {{ font-weight: bold; margin: 0 0 1.5pt 0; }}
      .muted {{ font-weight: normal; color: #64748b; font-size: 8.8pt; }}
      ul {{ margin: 1.5pt 0 3pt 14pt; padding: 0; }}
      li {{ margin-bottom: 1.5pt; font-size: {tok['bullet_pt']}pt; }}
    </style>
    </head>
    <body>{''.join(blocks)}</body>
    </html>
    """

    mediabox = fitz.paper_rect("a4")
    where = mediabox + (PAGE_MARGIN_PT, PAGE_MARGIN_PT, -PAGE_MARGIN_PT, -PAGE_MARGIN_PT)
    story = fitz.Story(html=html_doc)
    writer = fitz.DocumentWriter(buf := io.BytesIO())
    more = True
    while more:
        dev = writer.begin_page(mediabox)
        more, _ = story.place(where)
        story.draw(dev, None)
        writer.end_page()
    writer.close()
    return buf.getvalue()
