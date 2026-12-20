"use client";

import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  ExternalHyperlink,
  AlignmentType,
  BorderStyle
} from 'docx';

function normalizeUrl(url) {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function normalizeDocxHex(hex, fallback = '0F172A') {
  if (!hex || typeof hex !== 'string') return fallback;
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) return cleaned.toUpperCase();
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return cleaned
      .split('')
      .map((c) => c + c)
      .join('')
      .toUpperCase();
  }
  return fallback;
}

function normalizeDocxFont(fontCss, fallback = 'Calibri') {
  if (!fontCss || typeof fontCss !== 'string') return fallback;
  const first = fontCss.split(',')[0]?.replace(/["']/g, '').trim();
  if (!first || /^(system-ui|sans-serif|serif|monospace)$/i.test(first)) {
    return fallback;
  }
  return first;
}

function formatHeadingCase(text, headingCase = 'uppercase') {
  const val = String(text || '');
  if (headingCase === 'none') return val;
  if (headingCase === 'capitalize') {
    return val.replace(/\b\w/g, (ch) => ch.toUpperCase());
  }
  return val.toUpperCase();
}

/**
 * Service to export resume data as an authentic, ATS-compliant Microsoft Word (.docx) document,
 * synchronized with Canva Design Studio typography, colors, margins, and scale preferences.
 */
export const docxService = {
  async exportToDocx(resumeData, filename = 'resume.docx') {
    if (!resumeData) throw new Error('No resume data provided for DOCX export.');

    const {
      personalInfo = {},
      professionalSummary = '',
      skills = [],
      experience = [],
      projects = [],
      education = [],
      certifications = [],
      preferences = {}
    } = resumeData;

    const bodyFont = normalizeDocxFont(preferences.fontFamily, 'Calibri');
    const headingFont = normalizeDocxFont(preferences.headingFont || preferences.fontFamily, bodyFont);
    const primaryHex = normalizeDocxHex(preferences.primaryColor || preferences.themeColor, '0F172A');
    const accentHex = normalizeDocxHex(preferences.accentColor, '2563EB');
    const inkHex = normalizeDocxHex(preferences.textColor, '1E293B');
    const fontScale = Math.max(0.85, Math.min(1.2, Number(preferences.fontScale || 1)));
    const nameScale = Math.max(0.85, Math.min(1.3, Number(preferences.nameScale || 1)));
    const lineHeight = Math.max(1.15, Math.min(1.8, Number(preferences.lineHeight || 1.38)));
    const lineTwips = Math.round(240 * lineHeight);
    const pageFormat = String(preferences.pageFormat || 'a4').toLowerCase();
    const isLetter = pageFormat === 'letter';
    const pageWidthTwips = isLetter ? 12240 : 11906;   // US Letter 215.9mm | A4 210mm
    const pageHeightTwips = isLetter ? 15840 : 16838;  // US Letter 279.4mm | A4 297mm
    const headingCase = preferences.headingCase || 'uppercase';
    const headerAlign =
      preferences.headerStyle === 'centered' || preferences.headerStyle === 'centered-boxed'
        ? AlignmentType.CENTER
        : AlignmentType.LEFT;

    const sz = (baseHalfPt) => Math.max(16, Math.round(baseHalfPt * fontScale));
    const marginTwips =
      preferences.marginSize === 'compact'
        ? 540
        : preferences.marginSize === 'spacious' || preferences.marginSize === 'relaxed'
          ? 960
          : 720;

    const createSectionHeader = (title) =>
      new Paragraph({
        keepNext: true,
        spacing: { before: 220, after: 90, line: lineTwips },
        border: {
          bottom: {
            color: accentHex,
            space: 4,
            style: BorderStyle.SINGLE,
            size: 8
          }
        },
        children: [
          new TextRun({
            text: formatHeadingCase(title, headingCase),
            bold: true,
            size: sz(22),
            font: headingFont,
            color: primaryHex
          })
        ]
      });

    const children = [];

    // 1. CANDIDATE HEADER
    children.push(
      new Paragraph({
        alignment: headerAlign,
        spacing: { before: 0, after: 40 },
        children: [
          new TextRun({
            text: formatHeadingCase(personalInfo.fullName || 'RESUME', headingCase),
            bold: true,
            size: Math.round(36 * fontScale * nameScale),
            font: headingFont,
            color: primaryHex
          })
        ]
      })
    );

    if (personalInfo.professionalTitle) {
      children.push(
        new Paragraph({
          alignment: headerAlign,
          spacing: { before: 0, after: 80 },
          children: [
            new TextRun({
              text: personalInfo.professionalTitle,
              bold: true,
              size: sz(21),
              font: headingFont,
              color: accentHex
            })
          ]
        })
      );
    }

    // Contact Information with Live Hyperlinks
    const contactRuns = [];
    const contactItems = [
      personalInfo.phone && { text: personalInfo.phone, url: `tel:${personalInfo.phone}` },
      personalInfo.email && { text: personalInfo.email, url: `mailto:${personalInfo.email}` },
      personalInfo.location && { text: personalInfo.location },
      personalInfo.website && { text: personalInfo.website.replace(/^https?:\/\//, ''), url: normalizeUrl(personalInfo.website) },
      personalInfo.linkedin && { text: 'LinkedIn', url: normalizeUrl(personalInfo.linkedin) },
      personalInfo.github && { text: 'GitHub', url: normalizeUrl(personalInfo.github) },
      personalInfo.portfolio && { text: 'Portfolio', url: normalizeUrl(personalInfo.portfolio) }
    ].filter(Boolean);

    contactItems.forEach((item, idx) => {
      if (idx > 0) {
        contactRuns.push(
          new TextRun({
            text: '  |  ',
            font: bodyFont,
            size: sz(19),
            color: '94A3B8'
          })
        );
      }

      if (item.url) {
        contactRuns.push(
          new ExternalHyperlink({
            children: [
              new TextRun({
                text: item.text,
                font: bodyFont,
                size: sz(19),
                color: accentHex,
                underline: {}
              })
            ],
            link: item.url
          })
        );
      } else {
        contactRuns.push(
          new TextRun({
            text: item.text,
            font: bodyFont,
            size: sz(19),
            color: '475569'
          })
        );
      }
    });

    if (contactRuns.length > 0) {
      children.push(
        new Paragraph({
          alignment: headerAlign,
          spacing: { before: 0, after: 150 },
          children: contactRuns
        })
      );
    }

    // 2. PROFESSIONAL SUMMARY / FOCUS
    if (professionalSummary) {
      children.push(createSectionHeader('Professional Summary'));
      children.push(
        new Paragraph({
          spacing: { before: 60, after: 110 },
          children: [
            new TextRun({
              text: professionalSummary,
              font: bodyFont,
              size: sz(20),
              color: inkHex
            })
          ]
        })
      );
    }

    // 3. CORE PROFICIENCIES & SKILLS
    if (skills && skills.length > 0) {
      children.push(createSectionHeader('Technical Skills & Competencies'));
      skills.forEach((cat) => {
        const catName = typeof cat === 'string' ? 'Skills' : (cat.categoryName || cat.category || 'Competencies');
        const items = Array.isArray(cat?.items)
          ? cat.items.join(', ')
          : typeof cat?.items === 'string'
          ? cat.items
          : typeof cat === 'string'
          ? cat
          : '';

        if (items) {
          children.push(
            new Paragraph({
              spacing: { before: 30, after: 40 },
              children: [
                new TextRun({
                  text: `${catName}: `,
                  bold: true,
                  font: bodyFont,
                  size: sz(20),
                  color: primaryHex
                }),
                new TextRun({
                  text: items,
                  font: bodyFont,
                  size: sz(20),
                  color: inkHex
                })
              ]
            })
          );
        }
      });
    }

    // 4. PROFESSIONAL EXPERIENCE
    if (experience && experience.length > 0) {
      children.push(createSectionHeader('Professional Experience'));
      experience.forEach((exp) => {
        const dateRange = `${exp.startDate || ''} – ${exp.isCurrent || exp.current ? 'Present' : exp.endDate || 'Present'}`;
        const locationStr = exp.location ? ` | ${exp.location}` : '';

        children.push(
          new Paragraph({
            spacing: { before: 100, after: 30 },
            children: [
              new TextRun({
                text: exp.position || 'Software Engineer',
                bold: true,
                font: bodyFont,
                size: sz(21),
                color: primaryHex
              }),
              new TextRun({
                text: ` — ${exp.company || 'Company'}`,
                font: bodyFont,
                size: sz(21),
                color: inkHex
              }),
              new TextRun({
                text: `    (${dateRange}${locationStr})`,
                font: bodyFont,
                size: sz(19),
                color: '64748B'
              })
            ]
          })
        );

        const resps = exp.responsibilities || [];
        resps.forEach((resp) => {
          children.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { before: 20, after: 20 },
              children: [
                new TextRun({
                  text: resp,
                  font: bodyFont,
                  size: sz(20),
                  color: inkHex
                })
              ]
            })
          );
        });
      });
    }

    // 5. PROJECTS & ARCHITECTURES
    if (projects && projects.length > 0) {
      children.push(createSectionHeader('Key Projects & Architectures'));
      projects.forEach((proj) => {
        const projectChildren = [
          new TextRun({
            text: proj.name || 'Project',
            bold: true,
            font: bodyFont,
            size: sz(21),
            color: primaryHex
          })
        ];

        const liveUrl = proj.liveUrl || proj.url;
        if (liveUrl) {
          projectChildren.push(
            new TextRun({ text: '  ' }),
            new ExternalHyperlink({
              children: [
                new TextRun({
                  text: '[Live Link]',
                  font: bodyFont,
                  size: sz(19),
                  color: accentHex,
                  underline: {}
                })
              ],
              link: normalizeUrl(liveUrl)
            })
          );
        }

        if (proj.githubUrl) {
          projectChildren.push(
            new TextRun({ text: '  ' }),
            new ExternalHyperlink({
              children: [
                new TextRun({
                  text: '[GitHub]',
                  font: bodyFont,
                  size: sz(19),
                  color: '475569',
                  underline: {}
                })
              ],
              link: normalizeUrl(proj.githubUrl)
            })
          );
        }

        if (proj.startDate) {
          projectChildren.push(
            new TextRun({
              text: `    (${proj.startDate} – ${proj.endDate || 'Present'})`,
              font: bodyFont,
              size: sz(19),
              color: '64748B'
            })
          );
        }

        children.push(
          new Paragraph({
            spacing: { before: 100, after: 30 },
            children: projectChildren
          })
        );

        if (proj.description) {
          children.push(
            new Paragraph({
              spacing: { before: 20, after: 20 },
              children: [
                new TextRun({
                  text: proj.description,
                  font: bodyFont,
                  size: sz(20),
                  color: inkHex
                })
              ]
            })
          );
        }

        const techStack = proj.technologies || proj.techStack;
        if (Array.isArray(techStack) && techStack.length > 0) {
          children.push(
            new Paragraph({
              spacing: { before: 20, after: 20 },
              children: [
                new TextRun({
                  text: `Technologies: ${techStack.join(', ')}`,
                  font: bodyFont,
                  size: sz(19),
                  color: accentHex,
                  italics: true
                })
              ]
            })
          );
        }

        const highlights = proj.highlights || [];
        highlights.forEach((h) => {
          children.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { before: 20, after: 20 },
              children: [
                new TextRun({
                  text: h,
                  font: bodyFont,
                  size: sz(20),
                  color: inkHex
                })
              ]
            })
          );
        });
      });
    }

    // 6. EDUCATION
    if (education && education.length > 0) {
      children.push(createSectionHeader('Education'));
      education.forEach((edu) => {
        const eduRuns = [
          new TextRun({
            text: `${edu.degree || 'Degree'}${edu.fieldOfStudy ? ` in ${edu.fieldOfStudy}` : ''}`,
            bold: true,
            font: bodyFont,
            size: sz(21),
            color: primaryHex
          }),
          new TextRun({
            text: ` — ${edu.institution || 'University'}`,
            font: bodyFont,
            size: sz(21),
            color: inkHex
          })
        ];

        if (edu.startDate || edu.endDate) {
          eduRuns.push(
            new TextRun({
              text: `    (${edu.startDate || ''} – ${edu.endDate || 'Present'})`,
              font: bodyFont,
              size: sz(19),
              color: '64748B'
            })
          );
        }

        children.push(
          new Paragraph({
            spacing: { before: 80, after: 20 },
            children: eduRuns
          })
        );

        if (edu.gpa) {
          children.push(
            new Paragraph({
              spacing: { before: 10, after: 10 },
              children: [
                new TextRun({
                  text: `GPA: ${edu.gpa}`,
                  font: bodyFont,
                  size: sz(19),
                  color: '475569'
                })
              ]
            })
          );
        }
      });
    }

    // 7. CERTIFICATIONS
    if (certifications && certifications.length > 0) {
      children.push(createSectionHeader('Certifications & Honors'));
      certifications.forEach((cert) => {
        const name = typeof cert === 'string' ? cert : cert.name;
        const issuer = cert.issuer ? ` — ${cert.issuer}` : '';
        const date = cert.date ? ` (${cert.date})` : '';

        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { before: 20, after: 20 },
            children: [
              new TextRun({
                text: `${name}${issuer}${date}`,
                font: bodyFont,
                size: sz(20),
                color: inkHex
              })
            ]
          })
        );
      });
    }

    const doc = new Document({
      sections: [
        {
          properties: {
            page: {
              size: {
                width: pageWidthTwips,
                height: pageHeightTwips
              },
              margin: {
                top: marginTwips,
                right: marginTwips,
                bottom: marginTwips,
                left: marginTwips
              }
            }
          },
          children
        }
      ]
    });

    const blob = await Packer.toBlob(doc);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename.endsWith('.docx') ? filename : `${filename}.docx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    return true;
  }
};
