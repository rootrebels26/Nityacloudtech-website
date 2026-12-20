"use client";
/* eslint-disable */

import React, { useState } from "react";
import {
  ShieldCheck,
  AlertTriangle,
  Briefcase,
  User,
  X,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { Button } from "@/Components/ui/button";

export function ExtractionReviewModal({
  isOpen,
  onClose,
  onConfirm,
  parseResult,
}) {
  if (!isOpen || !parseResult) return null;

  const {
    filename = "Uploaded Resume",
    raw_text = "",
    resume_data: initialResumeData = {},
    validation = {},
    unmapped: topUnmapped = [],
    structured_warnings: topStructuredWarnings = [],
    confidence_score = 85,
    warnings = [],
  } = parseResult;

  const [resumeData, setResumeData] = useState(initialResumeData);
  const [unmappedItems, setUnmappedItems] = useState(
    validation.unmapped || topUnmapped || [],
  );
  const structuredWarnings =
    validation.structuredWarnings || topStructuredWarnings || [];
  const [activeTab, setActiveTab] = useState("overview");

  const handlePlaceUnmapped = (idx, targetSection) => {
    const item = unmappedItems[idx];
    if (!item || !item.raw_text) return;
    setResumeData((prev) => {
      const next = { ...prev };
      if (targetSection === "summary") {
        next.professionalSummary = prev.professionalSummary
          ? `${prev.professionalSummary}\n${item.raw_text}`
          : item.raw_text;
      } else if (targetSection === "skills") {
        const existingSkills = [...(prev.skills || [])];
        existingSkills.push({ category: "Imported", items: [item.raw_text] });
        next.skills = existingSkills;
      } else if (targetSection === "custom") {
        const custom = [...(prev.customSections || [])];
        custom.push({
          id: `placed_${Date.now()}`,
          sectionTitle: "Additional Details",
          items: [
            { title: item.raw_text, subtitle: "", date: "", description: "" },
          ],
        });
        next.customSections = custom;
      }
      return next;
    });
    setUnmappedItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const overallConfidence = validation.overallConfidence || confidence_score;
  const confidenceLevel =
    validation.confidenceLevel ||
    (overallConfidence >= 80
      ? "High"
      : overallConfidence >= 55
        ? "Medium"
        : "Low");

  const getConfidenceBadgeColor = () => {
    if (confidenceLevel === "High") {
      return "bg-[var(--ui-success-soft)] text-[var(--ui-success)] border-[var(--ui-success)]/30";
    }
    if (confidenceLevel === "Medium") {
      return "bg-[var(--ui-warning-soft)] text-[var(--ui-warning)] border-[var(--ui-warning)]/30";
    }
    return "bg-[var(--ui-danger-soft)] text-[var(--ui-danger)] border-[var(--ui-danger)]/30";
  };

  const handlePersonalInfoChange = (field, value) => {
    setResumeData((prev) => ({
      ...prev,
      personalInfo: {
        ...(prev.personalInfo || {}),
        [field]: value,
      },
    }));
  };

  const totalSkillsCount = (resumeData.skills || []).reduce(
    (acc, cat) => acc + (cat.items?.length || 0),
    0,
  );

  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "personal", label: "Contact Info" },
    {
      id: "experience",
      label: `Experience (${(resumeData.experience || []).length})`,
    },
    { id: "projects", label: `Projects (${(resumeData.projects || []).length})` },
    {
      id: "education",
      label: `Education (${(resumeData.education || []).length})`,
    },
    { id: "skills", label: `Skills (${totalSkillsCount})` },
    {
      id: "certifications",
      label: `Certifications (${(resumeData.certifications || []).length})`,
    },
    {
      id: "internships",
      label: `Internships (${(resumeData.internships || []).length})`,
    },
    {
      id: "customSections",
      label: `Custom (${(resumeData.customSections || []).length})`,
    },
    ...(unmappedItems.length > 0 || structuredWarnings.length > 0
      ? [
          {
            id: "unmapped",
            label: `Notices (${unmappedItems.length + structuredWarnings.length})`,
            warn: true,
          },
        ]
      : []),
    ...(raw_text ? [{ id: "raw_text", label: "Extracted Text" }] : []),
  ];

  const inputCls =
    "w-full px-3 py-2 rounded-lg bg-[var(--ui-surface)] text-[var(--ui-text)] border border-[var(--ui-border-strong)] focus:border-[var(--ui-brand)] focus:outline-none text-xs";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-2xl shadow-[var(--ui-shadow-lg)] w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden text-[var(--ui-text)]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--ui-border)] bg-[var(--ui-surface)] flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-2.5 py-0.5 rounded-full border text-[11px] font-medium flex items-center gap-1.5 ${getConfidenceBadgeColor()}`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  {overallConfidence}% Confidence ({confidenceLevel})
                </span>
              </span>
              <span className="text-xs text-[var(--ui-text-subtle)] truncate max-w-[240px]">
                {filename}
              </span>
            </div>
            <h2 className="text-lg font-semibold text-[var(--ui-text)] tracking-tight">
              Review Extracted Resume
            </h2>
            <p className="text-xs text-[var(--ui-text-muted)]">
              Verify the parsed details below before loading them into the editor.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-[var(--ui-border)] hover:bg-[var(--ui-surface-muted)] flex items-center justify-center transition-colors text-[var(--ui-text-muted)] hover:text-[var(--ui-text)] shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Notices & Warnings Banner */}
        {warnings && warnings.length > 0 && (
          <div className="px-6 py-2.5 bg-[var(--ui-warning-soft)] border-b border-[var(--ui-border)] text-xs text-[var(--ui-text)] flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[var(--ui-warning)] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="font-semibold">Extraction notice: </span>
              <span className="text-[var(--ui-text-muted)]">
                {typeof warnings[0] === "object"
                  ? warnings[0]?.message ||
                    warnings[0]?.code ||
                    "Review extracted fields"
                  : warnings[0]}
                {warnings.length > 1 &&
                  ` (+${warnings.length - 1} more review points)`}
              </span>
            </div>
          </div>
        )}

        {/* Navigation Tabs (wraps cleanly so all tabs stay visible) */}
        <div className="px-6 py-2.5 border-b border-[var(--ui-border)] bg-[var(--ui-surface-muted)] flex flex-wrap gap-1.5 text-xs font-medium">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg transition-colors ${
                  isActive
                    ? "bg-[var(--ui-brand)] text-[#ffffff] shadow-[var(--ui-shadow-sm)]"
                    : tab.warn
                      ? "text-[var(--ui-warning)] hover:bg-[var(--ui-surface)]"
                      : "text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Modal Body Content */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5 bg-[var(--ui-surface)]">
          {/* TAB: OVERVIEW */}
          {activeTab === "overview" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ui-text-muted)]">
                    <User className="w-3.5 h-3.5" />
                    <span>Candidate Profile</span>
                  </div>
                  <div className="text-base font-semibold text-[var(--ui-text)]">
                    {resumeData.personalInfo?.fullName || "Candidate Name"}
                  </div>
                  <div className="text-xs text-[var(--ui-text-muted)]">
                    {resumeData.personalInfo?.professionalTitle ||
                      "Software Professional"}
                  </div>
                  <div className="text-xs text-[var(--ui-text-muted)] pt-1 flex flex-wrap gap-1.5">
                    {resumeData.personalInfo?.email && (
                      <span className="px-2 py-0.5 rounded-md bg-[var(--ui-surface)] border border-[var(--ui-border)]">
                        {resumeData.personalInfo.email}
                      </span>
                    )}
                    {resumeData.personalInfo?.location && (
                      <span className="px-2 py-0.5 rounded-md bg-[var(--ui-surface)] border border-[var(--ui-border)]">
                        {resumeData.personalInfo.location}
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ui-text-muted)]">
                    <Briefcase className="w-3.5 h-3.5" />
                    <span>Experience &amp; Career</span>
                  </div>
                  <div className="text-base font-semibold text-[var(--ui-text)]">
                    {(resumeData.experience || []).length} Position(s) Detected
                  </div>
                  <div className="text-xs text-[var(--ui-text-muted)] truncate">
                    {resumeData.experience?.[0]
                      ? `${resumeData.experience[0].position} at ${resumeData.experience[0].company}`
                      : "No previous employment records"}
                  </div>
                  <div className="text-xs text-[var(--ui-text-subtle)] pt-1">
                    {(resumeData.education || []).length} Degree(s) &bull;{" "}
                    {totalSkillsCount} Skill(s) Categorized
                  </div>
                </div>
              </div>

              {/* Extraction Summary Counters */}
              <div className="p-4 rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--ui-text-muted)]">
                    Extraction Summary
                  </span>
                  <span className="text-[11px] text-[var(--ui-text-subtle)]">
                    {resumeData.sourceDocument?.layoutType || "standard"} &bull;{" "}
                    {typeof resumeData.sourceDocument?.language === "object"
                      ? resumeData.sourceDocument.language?.name ||
                        resumeData.sourceDocument.language?.code ||
                        "en"
                      : resumeData.sourceDocument?.language || "en"}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                  {[
                    ["Pages", resumeData.sourceDocument?.pageCount || 1],
                    [
                      "Sections",
                      resumeData.extractionReport?.sectionCount || 0,
                    ],
                    ["Employment", (resumeData.experience || []).length],
                    ["Internships", (resumeData.internships || []).length],
                    ["Education", (resumeData.education || []).length],
                    ["Projects", (resumeData.projects || []).length],
                    [
                      "Certifications",
                      (resumeData.certifications || []).length,
                    ],
                    ["Skills", totalSkillsCount],
                    ["Custom", (resumeData.customSections || []).length],
                    [
                      "Needs Review",
                      resumeData.extractionReport?.fieldsRequiringReview || 0,
                    ],
                  ].map(([label, val]) => (
                    <div
                      key={label}
                      className="p-2.5 rounded-lg bg-[var(--ui-surface)] border border-[var(--ui-border)]"
                    >
                      <div className="text-sm font-semibold text-[var(--ui-text)]">
                        {val}
                      </div>
                      <div className="text-[11px] text-[var(--ui-text-subtle)]">
                        {label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {resumeData.professionalSummary && (
                <div className="p-4 rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] space-y-1.5">
                  <div className="text-xs font-semibold text-[var(--ui-text-muted)]">
                    Professional Summary
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--ui-text)] line-clamp-3">
                    {resumeData.professionalSummary}
                  </p>
                </div>
              )}

              <div className="p-4 rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] space-y-2">
                <div className="text-xs font-semibold text-[var(--ui-text-muted)]">
                  Top Detected Skills
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(resumeData.skills || [])
                    .flatMap((c) => c.items || [])
                    .slice(0, 16)
                    .map((skill, sIdx) => (
                      <span
                        key={sIdx}
                        className="px-2.5 py-1 rounded-md bg-[var(--ui-surface)] border border-[var(--ui-border)] text-xs font-medium text-[var(--ui-text)]"
                      >
                        {skill}
                      </span>
                    ))}
                  {totalSkillsCount > 16 && (
                    <span className="px-2.5 py-1 rounded-md text-xs font-medium text-[var(--ui-text-muted)]">
                      +{totalSkillsCount - 16} more
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB: CONTACT INFO */}
          {activeTab === "personal" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-medium text-[var(--ui-text-muted)] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={resumeData.personalInfo?.fullName || ""}
                  onChange={(e) =>
                    handlePersonalInfoChange("fullName", e.target.value)
                  }
                  className={inputCls}
                  placeholder="Candidate Name"
                />
              </div>
              <div>
                <label className="block font-medium text-[var(--ui-text-muted)] mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={resumeData.personalInfo?.email || ""}
                  onChange={(e) =>
                    handlePersonalInfoChange("email", e.target.value)
                  }
                  className={inputCls}
                  placeholder="email@example.com"
                />
              </div>
              <div>
                <label className="block font-medium text-[var(--ui-text-muted)] mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={resumeData.personalInfo?.phone || ""}
                  onChange={(e) =>
                    handlePersonalInfoChange("phone", e.target.value)
                  }
                  className={inputCls}
                  placeholder="+1 (555) 000-0000"
                />
              </div>
              <div>
                <label className="block font-medium text-[var(--ui-text-muted)] mb-1">
                  Location
                </label>
                <input
                  type="text"
                  value={resumeData.personalInfo?.location || ""}
                  onChange={(e) =>
                    handlePersonalInfoChange("location", e.target.value)
                  }
                  className={inputCls}
                  placeholder="City, State / Country"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-[var(--ui-text-muted)] mb-1">
                  Professional Title
                </label>
                <input
                  type="text"
                  value={resumeData.personalInfo?.professionalTitle || ""}
                  onChange={(e) =>
                    handlePersonalInfoChange("professionalTitle", e.target.value)
                  }
                  className={inputCls}
                  placeholder="e.g. Senior Full Stack Engineer"
                />
              </div>
            </div>
          )}

          {/* TAB: WORK EXPERIENCE */}
          {activeTab === "experience" && (
            <div className="space-y-3">
              {(resumeData.experience || []).length === 0 ? (
                <div className="text-center py-8 text-xs text-[var(--ui-text-muted)]">
                  No work experience records identified.
                </div>
              ) : (
                (resumeData.experience || []).map((exp, idx) => (
                  <div
                    key={exp.id || idx}
                    className="p-4 rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-sm text-[var(--ui-text)]">
                          {exp.position || "Role"}
                        </div>
                        <div className="text-xs text-[var(--ui-text-muted)]">
                          {exp.company || "Company"} &bull;{" "}
                          {exp.location || "Location"}
                        </div>
                      </div>
                      <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--ui-surface)] border border-[var(--ui-border)] text-[var(--ui-text-muted)] shrink-0">
                        {exp.startDate || "Start"} &ndash;{" "}
                        {exp.endDate || (exp.current ? "Present" : "End")}
                      </span>
                    </div>
                    {exp.responsibilities && exp.responsibilities.length > 0 && (
                      <ul className="text-xs text-[var(--ui-text-muted)] list-disc pl-5 space-y-1">
                        {exp.responsibilities.slice(0, 3).map((r, rIdx) => (
                          <li key={rIdx} className="line-clamp-2">
                            {r}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB: EDUCATION */}
          {activeTab === "education" && (
            <div className="space-y-3">
              {(resumeData.education || []).length === 0 ? (
                <div className="text-center py-8 text-xs text-[var(--ui-text-muted)]">
                  No education records identified.
                </div>
              ) : (
                (resumeData.education || []).map((edu, idx) => (
                  <div
                    key={edu.id || idx}
                    className="p-4 rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-sm text-[var(--ui-text)]">
                          {edu.institution || "Institution"}
                        </div>
                        <div className="text-xs text-[var(--ui-text-muted)]">
                          {edu.degree}{" "}
                          {edu.fieldOfStudy ? `in ${edu.fieldOfStudy}` : ""}
                        </div>
                      </div>
                      <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--ui-surface)] border border-[var(--ui-border)] text-[var(--ui-text-muted)] shrink-0">
                        {edu.startDate ? `${edu.startDate} – ` : ""}
                        {edu.endDate || "Graduation"}
                      </span>
                    </div>
                    {edu.cgpa && (
                      <div className="text-xs text-[var(--ui-text-subtle)]">
                        GPA / Grade: {edu.cgpa}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB: PROJECTS */}
          {activeTab === "projects" && (
            <div className="space-y-3">
              {(resumeData.projects || []).length === 0 ? (
                <div className="text-center py-8 text-xs text-[var(--ui-text-muted)]">
                  No projects identified in the document.
                </div>
              ) : (
                (resumeData.projects || []).map((proj, idx) => (
                  <div
                    key={proj.id || idx}
                    className="p-4 rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-sm text-[var(--ui-text)]">
                          {proj.name || "Project"}
                        </div>
                        {(proj.githubUrl || proj.liveUrl) && (
                          <div className="text-[11px] text-[var(--ui-brand)] flex items-center gap-2 mt-0.5">
                            {proj.githubUrl && (
                              <span>GitHub: {proj.githubUrl}</span>
                            )}
                            {proj.liveUrl && <span>Live: {proj.liveUrl}</span>}
                          </div>
                        )}
                      </div>
                      {(proj.startDate || proj.endDate) && (
                        <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--ui-surface)] border border-[var(--ui-border)] text-[var(--ui-text-muted)] shrink-0">
                          {proj.startDate ? `${proj.startDate} – ` : ""}
                          {proj.endDate || "Present"}
                        </span>
                      )}
                    </div>
                    {proj.description && (
                      <p className="text-xs text-[var(--ui-text-muted)] leading-relaxed">
                        {proj.description}
                      </p>
                    )}
                    {proj.technologies && proj.technologies.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {proj.technologies.map((t, tIdx) => (
                          <span
                            key={tIdx}
                            className="px-2 py-0.5 rounded-md bg-[var(--ui-surface)] border border-[var(--ui-border)] text-[11px] text-[var(--ui-text)]"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                    {proj.highlights && proj.highlights.length > 0 && (
                      <ul className="text-xs text-[var(--ui-text-muted)] list-disc pl-5 space-y-1 pt-1">
                        {proj.highlights.map((h, hIdx) => (
                          <li key={hIdx}>{h}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB: SKILLS */}
          {activeTab === "skills" && (
            <div className="space-y-3">
              {(resumeData.skills || []).map((cat, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] space-y-2"
                >
                  <div className="text-xs font-semibold text-[var(--ui-text)]">
                    {cat.category || "Skills"} ({cat.items?.length || 0})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(cat.items || []).map((item, iIdx) => (
                      <span
                        key={iIdx}
                        className="px-2.5 py-0.5 rounded-md bg-[var(--ui-surface)] border border-[var(--ui-border)] text-xs text-[var(--ui-text)]"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB: CERTIFICATIONS */}
          {activeTab === "certifications" && (
            <div className="space-y-2.5">
              {(resumeData.certifications || []).length === 0 ? (
                <div className="text-xs text-[var(--ui-text-muted)] py-6 text-center">
                  No certifications detected in the document. You can add them
                  anytime in the editor.
                </div>
              ) : (
                (resumeData.certifications || []).map((cert, idx) => {
                  const certName =
                    typeof cert === "string" ? cert : cert.name || cert.title;
                  const issuer = typeof cert === "object" ? cert.issuer : null;
                  const date = typeof cert === "object" ? cert.date : null;
                  return (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] flex items-baseline justify-between gap-2"
                    >
                      <div>
                        <span className="font-semibold text-xs text-[var(--ui-text)]">
                          {certName}
                        </span>
                        {issuer && (
                          <span className="text-xs text-[var(--ui-text-muted)] ml-2">
                            ({issuer})
                          </span>
                        )}
                      </div>
                      {date && (
                        <span className="text-[11px] text-[var(--ui-text-subtle)]">
                          {date}
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB: INTERNSHIPS */}
          {activeTab === "internships" && (
            <div className="space-y-3">
              {(resumeData.internships || []).length === 0 ? (
                <div className="p-6 text-center rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] text-xs text-[var(--ui-text-muted)]">
                  No separate internships detected. Any internship roles under
                  Experience are shown in the Experience tab.
                </div>
              ) : (
                (resumeData.internships || []).map((intern, idx) => (
                  <div
                    key={intern.id || idx}
                    className="p-4 rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={intern.position || ""}
                        onChange={(e) => {
                          const next = [...(resumeData.internships || [])];
                          next[idx] = {
                            ...next[idx],
                            position: e.target.value,
                          };
                          setResumeData((prev) => ({
                            ...prev,
                            internships: next,
                          }));
                        }}
                        placeholder="Internship Role"
                        className={`${inputCls} font-semibold`}
                      />
                      <input
                        type="text"
                        value={intern.company || ""}
                        onChange={(e) => {
                          const next = [...(resumeData.internships || [])];
                          next[idx] = { ...next[idx], company: e.target.value };
                          setResumeData((prev) => ({
                            ...prev,
                            internships: next,
                          }));
                        }}
                        placeholder="Organization"
                        className={inputCls}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={intern.startDate || ""}
                        onChange={(e) => {
                          const next = [...(resumeData.internships || [])];
                          next[idx] = {
                            ...next[idx],
                            startDate: e.target.value,
                          };
                          setResumeData((prev) => ({
                            ...prev,
                            internships: next,
                          }));
                        }}
                        placeholder="Start Date"
                        className={inputCls}
                      />
                      <input
                        type="text"
                        value={intern.endDate || ""}
                        onChange={(e) => {
                          const next = [...(resumeData.internships || [])];
                          next[idx] = { ...next[idx], endDate: e.target.value };
                          setResumeData((prev) => ({
                            ...prev,
                            internships: next,
                          }));
                        }}
                        placeholder="End Date"
                        className={inputCls}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB: CUSTOM SECTIONS */}
          {activeTab === "customSections" && (
            <div className="space-y-3">
              {(resumeData.customSections || []).length === 0 ? (
                <div className="p-6 text-center rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] text-xs text-[var(--ui-text-muted)]">
                  No additional custom sections detected.
                </div>
              ) : (
                (resumeData.customSections || []).map((sec, sIdx) => (
                  <div
                    key={sec.id || sIdx}
                    className="p-4 rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={sec.sectionTitle || ""}
                        onChange={(e) => {
                          const next = [...(resumeData.customSections || [])];
                          next[sIdx] = {
                            ...next[sIdx],
                            sectionTitle: e.target.value,
                          };
                          setResumeData((prev) => ({
                            ...prev,
                            customSections: next,
                          }));
                        }}
                        className={`${inputCls} font-semibold flex-1`}
                      />
                      {sec.sourcePage && (
                        <span className="px-2 py-0.5 rounded bg-[var(--ui-surface)] border border-[var(--ui-border)] text-[10px] text-[var(--ui-text-muted)] shrink-0">
                          Page {sec.sourcePage}
                        </span>
                      )}
                    </div>
                    <div className="space-y-2">
                      {(sec.items || []).map((it, iIdx) => (
                        <div
                          key={iIdx}
                          className="p-2.5 rounded-lg bg-[var(--ui-surface)] border border-[var(--ui-border)] space-y-1.5"
                        >
                          <input
                            type="text"
                            value={it.title || ""}
                            onChange={(e) => {
                              const next = [
                                ...(resumeData.customSections || []),
                              ];
                              const items = [...(next[sIdx].items || [])];
                              items[iIdx] = {
                                ...items[iIdx],
                                title: e.target.value,
                              };
                              next[sIdx] = { ...next[sIdx], items };
                              setResumeData((prev) => ({
                                ...prev,
                                customSections: next,
                              }));
                            }}
                            placeholder="Title"
                            className={`${inputCls} font-semibold`}
                          />
                          {it.description && (
                            <textarea
                              rows={2}
                              value={it.description || ""}
                              onChange={(e) => {
                                const next = [
                                  ...(resumeData.customSections || []),
                                ];
                                const items = [...(next[sIdx].items || [])];
                                items[iIdx] = {
                                  ...items[iIdx],
                                  description: e.target.value,
                                };
                                next[sIdx] = { ...next[sIdx], items };
                                setResumeData((prev) => ({
                                  ...prev,
                                  customSections: next,
                                }));
                              }}
                              className={inputCls}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB: UNMAPPED ITEMS & STRUCTURED WARNINGS */}
          {activeTab === "unmapped" && (
            <div className="space-y-4">
              {structuredWarnings.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[var(--ui-text)]">
                    Validation Warnings
                  </div>
                  {structuredWarnings.map((w, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-[var(--ui-warning-soft)] border border-[var(--ui-warning)]/30 text-xs flex items-start gap-2"
                    >
                      <span className="px-2 py-0.5 rounded bg-[var(--ui-warning)]/20 text-[var(--ui-warning)] font-semibold text-[10px] shrink-0">
                        {w.code || "NOTICE"}
                      </span>
                      <span className="text-[var(--ui-text)]">{w.message}</span>
                    </div>
                  ))}
                </div>
              )}

              {unmappedItems.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[var(--ui-text)]">
                    Unmapped Lines — Place Into Resume
                  </div>
                  {unmappedItems.map((um, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="text-xs font-medium text-[var(--ui-text)]">
                          {um.raw_text}
                        </div>
                        <div className="text-[11px] text-[var(--ui-text-muted)]">
                          Reason: {um.reason}{" "}
                          {um.page ? `• Page ${um.page}` : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 text-[11px]">
                        <button
                          type="button"
                          onClick={() => handlePlaceUnmapped(idx, "summary")}
                          className="px-2.5 py-1 rounded-lg bg-[var(--ui-surface)] border border-[var(--ui-border-strong)] hover:border-[var(--ui-brand)] font-medium text-[var(--ui-text)]"
                        >
                          + Summary
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePlaceUnmapped(idx, "skills")}
                          className="px-2.5 py-1 rounded-lg bg-[var(--ui-surface)] border border-[var(--ui-border-strong)] hover:border-[var(--ui-brand)] font-medium text-[var(--ui-text)]"
                        >
                          + Skills
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePlaceUnmapped(idx, "custom")}
                          className="px-2.5 py-1 rounded-lg bg-[var(--ui-brand)] text-[#ffffff] font-medium hover:bg-[var(--ui-brand-hover)]"
                        >
                          + Custom
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: FULL EXTRACTED TEXT & SIDE-BY-SIDE COMPARISON */}
          {activeTab === "raw_text" && raw_text && (
            <div className="space-y-3">
              <p className="text-xs text-[var(--ui-text-muted)]">
                Compare original text extracted from{" "}
                <strong className="text-[var(--ui-text)]">{filename}</strong> (
                {raw_text.length.toLocaleString()} chars) with normalized fields
                and confidence scores:
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <pre className="p-4 rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] text-[11px] font-mono text-[var(--ui-text)] whitespace-pre-wrap leading-relaxed max-h-[420px] overflow-y-auto">
                  {raw_text}
                </pre>
                <div className="p-4 rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] space-y-2 max-h-[420px] overflow-y-auto">
                  <div className="text-[11px] font-semibold text-[var(--ui-text-muted)]">
                    Normalized Field Evidence (
                    {(resumeData.fieldEvidence || []).length})
                  </div>
                  {(resumeData.fieldEvidence || []).length === 0 ? (
                    <p className="text-xs text-[var(--ui-text-muted)]">
                      No field evidence metadata recorded.
                    </p>
                  ) : (
                    (resumeData.fieldEvidence || []).map((ev, eIdx) => {
                      const lowConf =
                        ev.requiresReview ||
                        (typeof ev.confidence === "number" &&
                          ev.confidence < 0.8);
                      return (
                        <div
                          key={eIdx}
                          className={`p-2.5 rounded-lg border text-xs space-y-0.5 ${
                            lowConf
                              ? "bg-[var(--ui-warning-soft)] border-[var(--ui-warning)]/40"
                              : "bg-[var(--ui-surface)] border-[var(--ui-border)]"
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-[var(--ui-text)]">
                              {ev.field}
                            </span>
                            <span
                              className={
                                lowConf
                                  ? "text-[var(--ui-warning)] font-semibold"
                                  : "text-[var(--ui-success)] font-medium"
                              }
                            >
                              {typeof ev.confidence === "number"
                                ? `${Math.round(ev.confidence * 100)}%`
                                : "OK"}
                              {ev.sourcePage ? ` • p.${ev.sourcePage}` : ""}
                            </span>
                          </div>
                          <div className="text-[var(--ui-text-muted)] truncate">
                            {String(ev.value || "")}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-[var(--ui-border)] bg-[var(--ui-surface-muted)] flex flex-wrap items-center justify-between gap-3">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Upload Different Document
          </Button>

          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={() => onConfirm(resumeData)}
          >
            <Sparkles className="w-4 h-4" />
            <span>Apply to Resume &amp; Launch Editor</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
