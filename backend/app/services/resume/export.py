"""Resume export helpers: DOCX (python-docx) and template-matched A4 PDF (PyMuPDF).

Both run locally on the server with already-installed libraries (zero external
APIs) and mirror the Classic, Modern, and Minimal templates in `ResumePreview.tsx`.
"""
from __future__ import annotations

import html
import io
from typing import Any


def _str_list(items: Any) -> list[str]:
    if not isinstance(items, list):
        return []
    return [str(x).strip() for x in items if str(x).strip()]


def build_resume_docx(
    title: str,
    target_role: str | None,
    data: dict,
    template_id: str | None = "classic",
) -> bytes:
    """Render structured resume JSON into a clean, ATS-friendly DOCX document."""
    from docx import Document
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.shared import Inches, Pt, RGBColor

    tpl = template_id if template_id in {"classic", "modern", "minimal"} else "classic"
    doc = Document()
    for section in doc.sections:
        section.top_margin = Inches(0.55)
        section.bottom_margin = Inches(0.55)
        section.left_margin = Inches(0.65)
        section.right_margin = Inches(0.65)

    accent_rgb = (
        RGBColor(2, 132, 199)
        if tpl == "modern"
        else (RGBColor(15, 23, 42) if tpl == "minimal" else RGBColor(29, 78, 216))
    )

    contact = data.get("contact") if isinstance(data.get("contact"), dict) else {}
    name = str(contact.get("name") or title or "Candidate Resume").strip()

    heading = doc.add_heading(name, level=0)
    if tpl == "classic":
        heading.alignment = WD_ALIGN_PARAGRAPH.CENTER
    if heading.runs:
        heading.runs[0].font.size = Pt(20)
        heading.runs[0].font.color.rgb = RGBColor(15, 23, 42)

    if target_role:
        role_p = doc.add_paragraph()
        if tpl == "classic":
            role_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        role_run = role_p.add_run(target_role.strip())
        role_run.bold = True
        role_run.font.size = Pt(11)
        role_run.font.color.rgb = accent_rgb

    contact_parts = [
        str(contact.get(k)).strip()
        for k in ("email", "phone", "location", "linkedin", "github")
        if contact.get(k)
    ]
    if contact_parts:
        cp = doc.add_paragraph("  •  ".join(contact_parts))
        if tpl == "classic":
            cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        if cp.runs:
            cp.runs[0].font.size = Pt(9.5)
            cp.runs[0].font.color.rgb = RGBColor(71, 85, 105)

    def add_section(heading_text: str) -> None:
        p = doc.add_heading(heading_text.upper(), level=2)
        if p.runs:
            p.runs[0].font.size = Pt(11)
            p.runs[0].font.color.rgb = accent_rgb

    summary = str(data.get("summary") or "").strip()
    if summary:
        add_section("Professional Summary")
        sp = doc.add_paragraph(summary)
        if sp.runs:
            sp.runs[0].font.size = Pt(10)

    skills = _str_list(data.get("skills"))
    if skills:
        add_section("Skills")
        sk = doc.add_paragraph(" • ".join(skills))
        if sk.runs:
            sk.runs[0].font.size = Pt(10)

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
            if duration:
                header_line = f"{header_line} ({duration})" if header_line else duration
            if header_line:
                hp = doc.add_paragraph()
                hr = hp.add_run(header_line)
                hr.bold = True
                hr.font.size = Pt(10.5)
            for bullet in _str_list(item.get("bullets")):
                bp = doc.add_paragraph(bullet, style="List Bullet")
                if bp.runs:
                    bp.runs[0].font.size = Pt(9.5)

    projects = data.get("projects") if isinstance(data.get("projects"), list) else []
    if projects:
        add_section("Projects")
        for item in projects:
            if not isinstance(item, dict):
                continue
            pname = str(item.get("name") or "").strip()
            if pname:
                pp = doc.add_paragraph()
                pr = pp.add_run(pname)
                pr.bold = True
                pr.font.size = Pt(10.5)
            for bullet in _str_list(item.get("bullets")):
                bp = doc.add_paragraph(bullet, style="List Bullet")
                if bp.runs:
                    bp.runs[0].font.size = Pt(9.5)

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
                ep = doc.add_paragraph(line)
                if ep.runs:
                    ep.runs[0].font.size = Pt(9.5)

    certs = _str_list(data.get("certifications"))
    if certs:
        add_section("Certifications")
        for c in certs:
            cp = doc.add_paragraph(c, style="List Bullet")
            if cp.runs:
                cp.runs[0].font.size = Pt(9.5)

    achievements = _str_list(data.get("achievements"))
    if achievements:
        add_section("Achievements")
        for ach in achievements:
            ap = doc.add_paragraph(ach, style="List Bullet")
            if ap.runs:
                ap.runs[0].font.size = Pt(9.5)

    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def build_resume_pdf(
    title: str,
    target_role: str | None,
    data: dict,
    template_id: str | None = "classic",
) -> bytes:
    """Render structured resume JSON into an A4 PDF matching Classic, Modern, or Minimal preview."""
    import fitz

    tpl = template_id if template_id in {"classic", "modern", "minimal"} else "classic"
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

    accent = "#1d4ed8"
    rule = "#bfdbfe"
    header_css = "border-bottom: 2pt solid #1d4ed8; padding-bottom: 7pt; margin-bottom: 8pt; text-align: center;"
    if tpl == "modern":
        accent = "#0284c7"
        rule = "#bae6fd"
        header_css = "border-left: 3.5pt solid #0284c7; padding-left: 10pt; margin-bottom: 10pt;"
    elif tpl == "minimal":
        accent = "#0f172a"
        rule = "#cbd5e1"
        header_css = "border-bottom: 1pt solid #cbd5e1; padding-bottom: 7pt; margin-bottom: 8pt;"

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
            blocks.append(f"<h2>Education</h2><ul>{''.join(edus)}</ul>")

    certs = _str_list(data.get("certifications"))
    if certs:
        c_html = "".join(f"<li>{html.escape(c)}</li>" for c in certs)
        blocks.append(f"<h2>Certifications</h2><ul>{c_html}</ul>")

    achievements = _str_list(data.get("achievements"))
    if achievements:
        a_html = "".join(f"<li>{html.escape(a)}</li>" for a in achievements)
        blocks.append(f"<h2>Achievements</h2><ul>{a_html}</ul>")

    html_doc = f"""
    <html>
    <head>
    <style>
      body {{ font-family: Helvetica, Arial, sans-serif; color: #0f172a; font-size: 9.8pt; line-height: 1.42; }}
      .hdr {{ {header_css} }}
      h1 {{ font-size: 18pt; margin: 0 0 2pt 0; color: #020617; }}
      .role {{ font-size: 10.5pt; font-weight: bold; color: {accent}; margin: 0 0 4pt 0; }}
      .contact {{ font-size: 8.6pt; color: #475569; margin: 0; }}
      h2 {{ font-size: 10pt; text-transform: uppercase; letter-spacing: 0.6pt; color: {accent}; border-bottom: 0.75pt solid {rule}; margin: 11pt 0 5pt 0; padding-bottom: 2pt; }}
      p {{ margin: 0 0 4pt 0; }}
      .chips {{ line-height: 1.8; }}
      .chip {{ background: #f1f5f9; border: 0.5pt solid #cbd5e1; color: #1e293b; padding: 1.5pt 6pt; margin-right: 4pt; font-size: 8.6pt; }}
      .entry {{ margin-bottom: 6pt; }}
      .entry-title {{ font-weight: bold; margin: 0 0 2pt 0; }}
      .muted {{ font-weight: normal; color: #64748b; font-size: 8.8pt; }}
      ul {{ margin: 2pt 0 4pt 14pt; padding: 0; }}
      li {{ margin-bottom: 2pt; }}
    </style>
    </head>
    <body>{''.join(blocks)}</body>
    </html>
    """

    mediabox = fitz.paper_rect("a4")
    where = mediabox + (42, 42, -42, -42)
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
