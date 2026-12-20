"use client";

import React, { useState } from "react";
import {
  Award,
  Briefcase,
  Camera,
  FileText,
  FolderGit2,
  GraduationCap,
  Languages,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  User,
  Wrench,
} from "lucide-react";
import { Button, Field, Input, Textarea } from "@/Components/ui";
import { PhotoUploadModal } from "./engine/PhotoUploadModal";
import type { StudioResumeData } from "./types";

export type EditorSectionKey =
  | "personal"
  | "summary"
  | "experience"
  | "internships"
  | "education"
  | "skills"
  | "projects"
  | "certifications"
  | "languages"
  | "custom";

const SECTIONS: Array<{
  id: EditorSectionKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "personal", label: "Personal", icon: User },
  { id: "summary", label: "Summary", icon: FileText },
  { id: "experience", label: "Experience", icon: Briefcase },
  { id: "internships", label: "Internships", icon: Briefcase },
  { id: "education", label: "Education", icon: GraduationCap },
  { id: "skills", label: "Skills", icon: Wrench },
  { id: "projects", label: "Projects", icon: FolderGit2 },
  { id: "certifications", label: "Certifications", icon: Award },
  { id: "languages", label: "Languages", icon: Languages },
  { id: "custom", label: "Custom", icon: Layers },
];

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function ResumeSectionEditor({
  data,
  onChange,
  onAiSummary,
  onAiBullet,
  onAiProject,
  aiBusy,
}: {
  data: StudioResumeData;
  onChange: (next: StudioResumeData) => void;
  onAiSummary: () => Promise<void>;
  onAiBullet: (expIdx: number, bulletIdx: number, text: string) => Promise<void>;
  onAiProject: (projIdx: number) => Promise<void>;
  aiBusy: string | null;
}) {
  const [active, setActive] = useState<EditorSectionKey>("personal");
  const [photoModalOpen, setPhotoModalOpen] = useState(false);

  const updatePersonal = (key: string, value: string) => {
    onChange({
      ...data,
      personalInfo: { ...data.personalInfo, [key]: value },
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Section Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {SECTIONS.map((sec) => {
          const Icon = sec.icon;
          const isActive = active === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActive(sec.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                isActive
                  ? "border-[var(--ui-brand)] bg-[var(--ui-brand)] text-white"
                  : "border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-muted)] hover:text-[var(--ui-text)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {sec.label}
            </button>
          );
        })}
      </div>

      {/* Personal */}
      {active === "personal" && (
        <div className="space-y-3">
          {/* Profile Photo */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3">
            <div className="flex items-center gap-3">
              {data.personalInfo.photo ? (
                <img
                  src={data.personalInfo.photo}
                  alt="Profile"
                  className="h-11 w-11 rounded-full border border-[var(--ui-border)] object-cover"
                />
              ) : (
                <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-muted)]">
                  <Camera className="h-5 w-5" />
                </div>
              )}
              <div>
                <div className="text-xs font-semibold text-[var(--ui-text)]">
                  Profile Photo
                </div>
                <div className="text-[11px] text-[var(--ui-muted)]">
                  Used by photo-enabled templates (JPG, PNG, WebP)
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setPhotoModalOpen(true)}
              >
                <Camera className="h-3.5 w-3.5" />
                {data.personalInfo.photo ? "Change Photo" : "Upload Photo"}
              </Button>
              {data.personalInfo.photo && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => updatePersonal("photo", "")}
                >
                  Remove
                </Button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field id="rb-fullName" label="Full Name">
            <Input
              value={data.personalInfo.fullName || ""}
              onChange={(e) => updatePersonal("fullName", e.target.value)}
              placeholder="e.g. Priya Sharma"
            />
          </Field>
          <Field id="rb-title" label="Target Job Title">
            <Input
              value={data.personalInfo.professionalTitle || ""}
              onChange={(e) => updatePersonal("professionalTitle", e.target.value)}
              placeholder="e.g. Cloud Data Engineer"
            />
          </Field>
          <Field id="rb-email" label="Email">
            <Input
              type="email"
              value={data.personalInfo.email || ""}
              onChange={(e) => updatePersonal("email", e.target.value)}
              placeholder="priya@example.com"
            />
          </Field>
          <Field id="rb-phone" label="Phone">
            <Input
              value={data.personalInfo.phone || ""}
              onChange={(e) => updatePersonal("phone", e.target.value)}
              placeholder="+91 98765 43210"
            />
          </Field>
          <Field id="rb-location" label="Location">
            <Input
              value={data.personalInfo.location || ""}
              onChange={(e) => updatePersonal("location", e.target.value)}
              placeholder="Bengaluru, India"
            />
          </Field>
          <Field id="rb-linkedin" label="LinkedIn URL">
            <Input
              value={data.personalInfo.linkedin || ""}
              onChange={(e) => updatePersonal("linkedin", e.target.value)}
              placeholder="linkedin.com/in/username"
            />
          </Field>
          <Field id="rb-github" label="GitHub URL">
            <Input
              value={data.personalInfo.github || ""}
              onChange={(e) => updatePersonal("github", e.target.value)}
              placeholder="github.com/username"
            />
          </Field>
          <Field id="rb-portfolio" label="Portfolio / Website">
            <Input
              value={data.personalInfo.portfolio || ""}
              onChange={(e) => updatePersonal("portfolio", e.target.value)}
              placeholder="https://portfolio.dev"
            />
          </Field>
          </div>
        </div>
      )}

      {/* Summary */}
      {active === "summary" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--ui-muted)]">
              2–4 concise sentences highlighting impact and core skills.
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={onAiSummary}
              disabled={aiBusy === "summary"}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {aiBusy === "summary" ? "Generating..." : "AI Generate"}
            </Button>
          </div>
          <Textarea
            rows={5}
            value={data.professionalSummary || ""}
            onChange={(e) =>
              onChange({ ...data, professionalSummary: e.target.value })
            }
            placeholder="Results-driven engineer with experience in..."
          />
        </div>
      )}

      {/* Experience */}
      {active === "experience" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--ui-muted)]">
              {data.experience.length} role(s)
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                onChange({
                  ...data,
                  experience: [
                    ...data.experience,
                    {
                      id: uid("exp"),
                      company: "",
                      position: "",
                      location: "",
                      startDate: "",
                      endDate: "Present",
                      responsibilities: [""],
                    },
                  ],
                })
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add Experience
            </Button>
          </div>
          {data.experience.map((exp, idx) => (
            <div
              key={exp.id || idx}
              className="space-y-3 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--ui-text)]">
                  Role #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...data,
                      experience: data.experience.filter((_, i) => i !== idx),
                    })
                  }
                  className="text-xs text-rose-500 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Input
                  value={exp.position || ""}
                  onChange={(e) => {
                    const next = [...data.experience];
                    next[idx] = { ...exp, position: e.target.value };
                    onChange({ ...data, experience: next });
                  }}
                  placeholder="Job Title"
                />
                <Input
                  value={exp.company || ""}
                  onChange={(e) => {
                    const next = [...data.experience];
                    next[idx] = { ...exp, company: e.target.value };
                    onChange({ ...data, experience: next });
                  }}
                  placeholder="Company"
                />
                <Input
                  value={exp.startDate || ""}
                  onChange={(e) => {
                    const next = [...data.experience];
                    next[idx] = { ...exp, startDate: e.target.value };
                    onChange({ ...data, experience: next });
                  }}
                  placeholder="Start (e.g. Jan 2023)"
                />
                <Input
                  value={exp.endDate || ""}
                  onChange={(e) => {
                    const next = [...data.experience];
                    next[idx] = { ...exp, endDate: e.target.value };
                    onChange({ ...data, experience: next });
                  }}
                  placeholder="End (e.g. Present)"
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[var(--ui-muted)]">
                    Achievement Bullets
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...data.experience];
                      next[idx] = {
                        ...exp,
                        responsibilities: [...(exp.responsibilities || []), ""],
                      };
                      onChange({ ...data, experience: next });
                    }}
                    className="text-xs font-medium text-[var(--ui-brand)] hover:underline"
                  >
                    + Add bullet
                  </button>
                </div>
                {(exp.responsibilities || []).map((b, bIdx) => (
                  <div key={bIdx} className="flex items-start gap-1.5">
                    <Textarea
                      rows={2}
                      value={b}
                      onChange={(e) => {
                        const next = [...data.experience];
                        const bullets = [...(exp.responsibilities || [])];
                        bullets[bIdx] = e.target.value;
                        next[idx] = { ...exp, responsibilities: bullets };
                        onChange({ ...data, experience: next });
                      }}
                      placeholder="Led migration of..."
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      title="Improve bullet with AI"
                      disabled={aiBusy === `bullet-${idx}-${bIdx}` || !b.trim()}
                      onClick={() => onAiBullet(idx, bIdx, b)}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                    </Button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = [...data.experience];
                        next[idx] = {
                          ...exp,
                          responsibilities: (exp.responsibilities || []).filter(
                            (_, i) => i !== bIdx,
                          ),
                        };
                        onChange({ ...data, experience: next });
                      }}
                      className="mt-2 text-rose-500 hover:text-rose-600"
                      aria-label="Remove bullet"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Internships */}
      {active === "internships" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--ui-muted)]">
              {(data.internships || []).length} internship(s)
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                onChange({
                  ...data,
                  internships: [
                    ...(data.internships || []),
                    {
                      id: uid("int"),
                      company: "",
                      role: "",
                      location: "",
                      startDate: "",
                      endDate: "",
                      responsibilities: [""],
                    },
                  ],
                })
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add Internship
            </Button>
          </div>
          {(data.internships || []).map((intern, idx) => (
            <div
              key={intern.id || idx}
              className="space-y-2.5 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">Internship #{idx + 1}</span>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...data,
                      internships: data.internships.filter((_, i) => i !== idx),
                    })
                  }
                  className="text-rose-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Input
                  value={intern.role || ""}
                  onChange={(e) => {
                    const next = [...data.internships];
                    next[idx] = { ...intern, role: e.target.value };
                    onChange({ ...data, internships: next });
                  }}
                  placeholder="Intern Role"
                />
                <Input
                  value={intern.company || ""}
                  onChange={(e) => {
                    const next = [...data.internships];
                    next[idx] = { ...intern, company: e.target.value };
                    onChange({ ...data, internships: next });
                  }}
                  placeholder="Company"
                />
                <Input
                  value={intern.startDate || ""}
                  onChange={(e) => {
                    const next = [...data.internships];
                    next[idx] = { ...intern, startDate: e.target.value };
                    onChange({ ...data, internships: next });
                  }}
                  placeholder="Start Date"
                />
                <Input
                  value={intern.endDate || ""}
                  onChange={(e) => {
                    const next = [...data.internships];
                    next[idx] = { ...intern, endDate: e.target.value };
                    onChange({ ...data, internships: next });
                  }}
                  placeholder="End Date"
                />
              </div>
              <Textarea
                rows={3}
                value={(intern.responsibilities || []).join("\n")}
                onChange={(e) => {
                  const next = [...data.internships];
                  next[idx] = {
                    ...intern,
                    responsibilities: e.target.value.split("\n"),
                  };
                  onChange({ ...data, internships: next });
                }}
                placeholder="One bullet per line..."
              />
            </div>
          ))}
        </div>
      )}

      {/* Education */}
      {active === "education" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--ui-muted)]">
              {data.education.length} entry/entries
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                onChange({
                  ...data,
                  education: [
                    ...data.education,
                    {
                      id: uid("edu"),
                      institution: "",
                      degree: "",
                      fieldOfStudy: "",
                      location: "",
                      startDate: "",
                      endDate: "",
                      gpa: "",
                    },
                  ],
                })
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add Education
            </Button>
          </div>
          {data.education.map((edu, idx) => (
            <div
              key={edu.id || idx}
              className="space-y-2.5 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">Education #{idx + 1}</span>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...data,
                      education: data.education.filter((_, i) => i !== idx),
                    })
                  }
                  className="text-rose-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Input
                  value={edu.institution || ""}
                  onChange={(e) => {
                    const next = [...data.education];
                    next[idx] = { ...edu, institution: e.target.value };
                    onChange({ ...data, education: next });
                  }}
                  placeholder="University / Institute"
                />
                <Input
                  value={edu.degree || ""}
                  onChange={(e) => {
                    const next = [...data.education];
                    next[idx] = { ...edu, degree: e.target.value };
                    onChange({ ...data, education: next });
                  }}
                  placeholder="Degree (e.g. B.Tech)"
                />
                <Input
                  value={edu.fieldOfStudy || ""}
                  onChange={(e) => {
                    const next = [...data.education];
                    next[idx] = { ...edu, fieldOfStudy: e.target.value };
                    onChange({ ...data, education: next });
                  }}
                  placeholder="Field of Study"
                />
                <Input
                  value={edu.endDate || ""}
                  onChange={(e) => {
                    const next = [...data.education];
                    next[idx] = { ...edu, endDate: e.target.value };
                    onChange({ ...data, education: next });
                  }}
                  placeholder="Graduation Year (e.g. 2024)"
                />
                <Input
                  value={edu.gpa || ""}
                  onChange={(e) => {
                    const next = [...data.education];
                    next[idx] = { ...edu, gpa: e.target.value };
                    onChange({ ...data, education: next });
                  }}
                  placeholder="CGPA / Percentage (optional)"
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Skills */}
      {active === "skills" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--ui-muted)]">
              Group skills by category (comma-separated)
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                onChange({
                  ...data,
                  skills: [
                    ...data.skills,
                    { id: uid("sk"), categoryName: "Technical Skills", category: "Technical Skills", items: [] } as any,
                  ],
                })
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add Category
            </Button>
          </div>
          {data.skills.map((cat, idx) => (
            <div
              key={cat.id || idx}
              className="space-y-2 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3.5"
            >
              <div className="flex items-center gap-2">
                <Input
                  value={(cat as any).categoryName || (cat as any).category || (cat as any).name || ""}
                  onChange={(e) => {
                    const next = [...data.skills];
                    const val = e.target.value;
                    next[idx] = { ...cat, categoryName: val, category: val } as any;
                    onChange({ ...data, skills: next });
                  }}
                  placeholder="Category (e.g. Cloud & DevOps)"
                />
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...data,
                      skills: data.skills.filter((_, i) => i !== idx),
                    })
                  }
                  className="text-rose-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <Textarea
                rows={2}
                value={(cat.items || []).join(", ")}
                onChange={(e) => {
                  const next = [...data.skills];
                  next[idx] = {
                    ...cat,
                    items: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  };
                  onChange({ ...data, skills: next });
                }}
                placeholder="AWS, Docker, Kubernetes, Terraform, Python"
              />
            </div>
          ))}
        </div>
      )}

      {/* Projects */}
      {active === "projects" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--ui-muted)]">
              {data.projects.length} project(s)
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                onChange({
                  ...data,
                  projects: [
                    ...data.projects,
                    {
                      id: uid("proj"),
                      name: "",
                      description: "",
                      techStack: [],
                      url: "",
                    },
                  ],
                })
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add Project
            </Button>
          </div>
          {data.projects.map((proj, idx) => (
            <div
              key={proj.id || idx}
              className="space-y-2.5 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">Project #{idx + 1}</span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={aiBusy === `proj-${idx}` || !proj.name.trim()}
                    onClick={() => onAiProject(idx)}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {aiBusy === `proj-${idx}` ? "Polishing..." : "AI Polish"}
                  </Button>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...data,
                        projects: data.projects.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Input
                  value={proj.name || ""}
                  onChange={(e) => {
                    const next = [...data.projects];
                    next[idx] = { ...proj, name: e.target.value };
                    onChange({ ...data, projects: next });
                  }}
                  placeholder="Project Name"
                />
                <Input
                  value={proj.url || ""}
                  onChange={(e) => {
                    const next = [...data.projects];
                    next[idx] = { ...proj, url: e.target.value };
                    onChange({ ...data, projects: next });
                  }}
                  placeholder="GitHub / Live URL"
                />
              </div>
              <Input
                value={(proj.techStack || []).join(", ")}
                onChange={(e) => {
                  const next = [...data.projects];
                  next[idx] = {
                    ...proj,
                    techStack: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  };
                  onChange({ ...data, projects: next });
                }}
                placeholder="Tech Stack (e.g. Python, Spark, Snowflake)"
              />
              <Textarea
                rows={3}
                value={proj.description || ""}
                onChange={(e) => {
                  const next = [...data.projects];
                  next[idx] = { ...proj, description: e.target.value };
                  onChange({ ...data, projects: next });
                }}
                placeholder="Describe architecture, scale, and measurable outcome..."
              />
              {/* Individual Project Bullet Points (highlights) */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[var(--ui-muted)]">
                    Project Bullet Points ({(proj.highlights || []).length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...data.projects];
                      next[idx] = {
                        ...proj,
                        highlights: [...(proj.highlights || []), ""],
                      };
                      onChange({ ...data, projects: next });
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-400 hover:text-indigo-300"
                  >
                    <Plus className="h-3 w-3" /> Add Bullet
                  </button>
                </div>
                {(proj.highlights || []).map((bullet: string, bIdx: number) => (
                  <div key={bIdx} className="flex items-start gap-1.5">
                    <Textarea
                      rows={2}
                      value={bullet}
                      onChange={(e) => {
                        const next = [...data.projects];
                        const nextBullets = [...(proj.highlights || [])];
                        nextBullets[bIdx] = e.target.value;
                        next[idx] = { ...proj, highlights: nextBullets };
                        onChange({ ...data, projects: next });
                      }}
                      placeholder={`Bullet point #${bIdx + 1}...`}
                      className="flex-1 text-xs"
                    />
                    <button
                      type="button"
                      title="Delete bullet"
                      onClick={() => {
                        const next = [...data.projects];
                        next[idx] = {
                          ...proj,
                          highlights: (proj.highlights || []).filter((_: string, i: number) => i !== bIdx),
                        };
                        onChange({ ...data, projects: next });
                      }}
                      className="mt-2 rounded p-1 text-rose-500 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Certifications */}
      {active === "certifications" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--ui-muted)]">
              {(data.certifications || []).length} certification(s)
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                onChange({
                  ...data,
                  certifications: [
                    ...(data.certifications || []),
                    { id: uid("cert"), name: "", issuer: "", date: "" },
                  ],
                })
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add Certification
            </Button>
          </div>
          {(data.certifications || []).map((cert, idx) => (
            <div
              key={cert.id || idx}
              className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3 sm:grid-cols-3"
            >
              <Input
                value={cert.name || ""}
                onChange={(e) => {
                  const next = [...data.certifications];
                  next[idx] = { ...cert, name: e.target.value };
                  onChange({ ...data, certifications: next });
                }}
                placeholder="Certification Name"
              />
              <Input
                value={cert.issuer || ""}
                onChange={(e) => {
                  const next = [...data.certifications];
                  next[idx] = { ...cert, issuer: e.target.value };
                  onChange({ ...data, certifications: next });
                }}
                placeholder="Issuer (e.g. AWS, Microsoft)"
              />
              <div className="flex items-center gap-2">
                <Input
                  value={cert.date || ""}
                  onChange={(e) => {
                    const next = [...data.certifications];
                    next[idx] = { ...cert, date: e.target.value };
                    onChange({ ...data, certifications: next });
                  }}
                  placeholder="Year"
                />
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...data,
                      certifications: data.certifications.filter((_, i) => i !== idx),
                    })
                  }
                  className="text-rose-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Languages */}
      {active === "languages" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--ui-muted)]">
              {(data.languages || []).length} language(s)
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                onChange({
                  ...data,
                  languages: [
                    ...(data.languages || []),
                    { id: uid("lang"), name: "", proficiency: "Fluent" },
                  ],
                })
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add Language
            </Button>
          </div>
          {(data.languages || []).map((lang, idx) => (
            <div
              key={lang.id || idx}
              className="flex items-center gap-2 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3"
            >
              <Input
                value={lang.name || ""}
                onChange={(e) => {
                  const next = [...data.languages];
                  next[idx] = { ...lang, name: e.target.value };
                  onChange({ ...data, languages: next });
                }}
                placeholder="Language"
              />
              <Input
                value={lang.proficiency || ""}
                onChange={(e) => {
                  const next = [...data.languages];
                  next[idx] = { ...lang, proficiency: e.target.value };
                  onChange({ ...data, languages: next });
                }}
                placeholder="Proficiency (e.g. Native, Fluent)"
              />
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...data,
                    languages: data.languages.filter((_, i) => i !== idx),
                  })
                }
                className="text-rose-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Custom */}
      {active === "custom" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--ui-muted)]">
              {(data.customSections || []).length} custom section(s)
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                onChange({
                  ...data,
                  customSections: [
                    ...(data.customSections || []),
                    {
                      id: uid("cust"),
                      title: "Awards & Honors",
                      items: [{ title: "", subtitle: "", date: "", description: "" }],
                    },
                  ],
                })
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add Custom Section
            </Button>
          </div>
          {(data.customSections || []).map((sec, idx) => (
            <div
              key={sec.id || idx}
              className="space-y-2 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3.5"
            >
              <div className="flex items-center gap-2">
                <Input
                  value={sec.title || ""}
                  onChange={(e) => {
                    const next = [...data.customSections];
                    next[idx] = { ...sec, title: e.target.value };
                    onChange({ ...data, customSections: next });
                  }}
                  placeholder="Section Heading"
                />
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...data,
                      customSections: data.customSections.filter((_, i) => i !== idx),
                    })
                  }
                  className="text-rose-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <Textarea
                rows={3}
                value={(sec.items || [])
                  .map((it) => it.description || it.title || "")
                  .join("\n")}
                onChange={(e) => {
                  const next = [...data.customSections];
                  next[idx] = {
                    ...sec,
                    items: e.target.value
                      .split("\n")
                      .map((line) => ({ title: line, description: line })),
                  };
                  onChange({ ...data, customSections: next });
                }}
                placeholder="One item per line..."
              />
            </div>
          ))}
        </div>
      )}

      {photoModalOpen && (
        <PhotoUploadModal
          isOpen={photoModalOpen}
          onClose={() => setPhotoModalOpen(false)}
          onConfirm={(url: string) => updatePersonal("photo", url)}
          currentPhoto={data.personalInfo.photo || null}
          templateName={data.templateId || "Active Template"}
        />
      )}
    </div>
  );
}
