"use client";

import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, ShieldCheck, X } from "lucide-react";
import { Badge, Button } from "@/Components/ui";

export type ParseResultPayload = {
  filename?: string;
  raw_text_length?: number;
  layout?: { page_count?: number; is_scanned?: boolean };
  resume_data: Record<string, unknown>;
  validation?: {
    overallConfidence?: number;
    unmapped?: Array<{ raw_text?: string; reason?: string }>;
    structuredWarnings?: Array<{ message?: string; severity?: string }>;
  };
  unmapped?: Array<{ raw_text?: string; reason?: string }>;
  structured_warnings?: Array<{ message?: string; severity?: string }>;
  confidence_score?: number;
  warnings?: string[];
};

export function ExtractionReviewModal({
  parseResult,
  onClose,
  onConfirm,
}: {
  parseResult: ParseResultPayload;
  onClose: () => void;
  onConfirm: (data: Record<string, unknown>) => void;
}) {
  const [resumeData, setResumeData] = useState<Record<string, unknown>>(
    () => parseResult.resume_data || {},
  );
  const [unmappedItems, setUnmappedItems] = useState<
    Array<{ raw_text?: string; reason?: string }>
  >(() => parseResult.validation?.unmapped || parseResult.unmapped || []);

  const warnings = parseResult.warnings || [];
  const confidence =
    parseResult.confidence_score ?? parseResult.validation?.overallConfidence ?? 85;
  const personal = (resumeData.personalInfo as Record<string, string>) || {};
  const experience = (resumeData.experience as unknown[]) || [];
  const education = (resumeData.education as unknown[]) || [];
  const projects = (resumeData.projects as unknown[]) || [];
  const skills = (resumeData.skills as unknown[]) || [];

  const handlePlaceUnmapped = (idx: number, target: "summary" | "skills") => {
    const item = unmappedItems[idx];
    if (!item?.raw_text) return;
    setResumeData((prev) => {
      const next = { ...prev };
      if (target === "summary") {
        const cur = String(prev.professionalSummary || "").trim();
        next.professionalSummary = cur ? `${cur}\n${item.raw_text}` : item.raw_text;
      } else {
        const existing = Array.isArray(prev.skills) ? [...prev.skills] : [];
        existing.push({ categoryName: "Imported", items: [item.raw_text] });
        next.skills = existing;
      }
      return next;
    });
    setUnmappedItems((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Resume extraction review"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--ui-border)] bg-[var(--ui-surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--ui-border)] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[var(--ui-text)]">
                Extraction Review
              </h2>
              <p className="text-xs text-[var(--ui-muted)]">
                {parseResult.filename || "Uploaded resume"} · Confidence {confidence}%
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--ui-muted)] hover:bg-[var(--ui-bg)] hover:text-[var(--ui-text)]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3">
              <div className="text-xs text-[var(--ui-muted)]">Candidate</div>
              <div className="mt-0.5 truncate font-semibold text-[var(--ui-text)]">
                {personal.fullName || "Not detected"}
              </div>
            </div>
            <div className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3">
              <div className="text-xs text-[var(--ui-muted)]">Experience</div>
              <div className="mt-0.5 font-semibold text-[var(--ui-text)]">
                {experience.length} roles
              </div>
            </div>
            <div className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3">
              <div className="text-xs text-[var(--ui-muted)]">Projects</div>
              <div className="mt-0.5 font-semibold text-[var(--ui-text)]">
                {projects.length} items
              </div>
            </div>
            <div className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3">
              <div className="text-xs text-[var(--ui-muted)]">Education & Skills</div>
              <div className="mt-0.5 font-semibold text-[var(--ui-text)]">
                {education.length} edu · {skills.length} grp
              </div>
            </div>
          </div>

          {warnings.length > 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5">
              <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4" />
                Extraction Notices ({warnings.length})
              </div>
              <ul className="list-disc space-y-1 pl-5 text-xs text-amber-800 dark:text-amber-200">
                {warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {unmappedItems.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-[var(--ui-muted)]">
                  Unmapped Snippets ({unmappedItems.length})
                </span>
                <Badge tone="neutral">Assign or ignore</Badge>
              </div>
              <div className="space-y-2">
                {unmappedItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col gap-2 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <p className="text-xs text-[var(--ui-text)]">{item.raw_text}</p>
                    <div className="flex shrink-0 gap-1.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handlePlaceUnmapped(idx, "summary")}
                      >
                        + Summary
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handlePlaceUnmapped(idx, "skills")}
                      >
                        + Skills
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {warnings.length === 0 && unmappedItems.length === 0 && (
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              All sections were extracted cleanly with no unmapped fragments.
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--ui-border)] px-5 py-3.5">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => onConfirm(resumeData)}>
            Apply to Editor
          </Button>
        </div>
      </div>
    </div>
  );
}
