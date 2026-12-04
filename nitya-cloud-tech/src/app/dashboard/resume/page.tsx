"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Copy,
  Download,
  FileText,
  Plus,
  Printer,
  Save,
  Sparkles,
  Target,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";

import { AiStatusNotice } from "@/Components/ai/ai-status-notice";
import {
  ResumePreview,
  type ResumeData,
  type ResumeTemplateId,
} from "@/Components/resume/ResumePreview";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  ProgressBar,
  SkeletonTable,
  Textarea,
  buttonClasses,
  useToast,
} from "@/Components/ui";

type ResumeRecord = {
  id: number;
  title: string;
  template_id: string | null;
  target_role: string | null;
  ats_score: number | null;
  jd_match_score: number | null;
  status: string;
  generated_count: number;
  created_at: string;
  updated_at: string;
  data: ResumeData & { missing_sections?: string[] };
};

type ImportResult = {
  resume: ResumeRecord;
  extraction: {
    kind: string;
    pages: number;
    ocr_used: boolean;
    warnings: string[];
    confidence: Record<string, number>;
    missing_sections: string[];
  };
  ats: { score: number; method: string; note: string; suggestions?: string[] };
};

type AtsReport = {
  score: number;
  matched_keywords?: string[];
  missing_keywords?: string[];
  keyword_coverage_percent?: number | null;
  recommendations?: string[];
  suggestions?: string[];
  section_scores?: Record<string, number>;
  breakdown?: Record<string, number>;
  jd_match?: { percent: number; matched: string[]; missing: string[] } | null;
  disclaimer?: string;
  note?: string;
  local_fallback?: boolean;
  model?: string;
};

const EMPTY_DATA: ResumeData = {
  contact: { name: "", email: "", phone: "", location: "", linkedin: "", github: "" },
  summary: "",
  skills: [],
  experience: [],
  projects: [],
  education: [],
  certifications: [],
};

export default function ResumeBuilderPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<ResumeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [templateId, setTemplateId] = useState<ResumeTemplateId>("classic");
  const [draft, setDraft] = useState<ResumeData>(EMPTY_DATA);
  const [dirty, setDirty] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [skillInput, setSkillInput] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [atsReport, setAtsReport] = useState<AtsReport | null>(null);
  const [importReport, setImportReport] = useState<ImportResult | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ResumeRecord | null>(null);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [activeTab, setActiveTab] = useState<"edit" | "ats" | "preview">("edit");
  const inputRef = useRef<HTMLInputElement | null>(null);

  const selectResume = useCallback((doc: ResumeRecord) => {
    setSelectedId(doc.id);
    setTitle(doc.title);
    setTargetRole(doc.target_role ?? "");
    const tpl = doc.template_id;
    setTemplateId(tpl === "modern" || tpl === "minimal" ? tpl : "classic");
    setDraft({
      contact: {
        name: doc.data?.contact?.name ?? "",
        email: doc.data?.contact?.email ?? "",
        phone: doc.data?.contact?.phone ?? "",
        location: doc.data?.contact?.location ?? "",
        linkedin: doc.data?.contact?.linkedin ?? "",
        github: doc.data?.contact?.github ?? "",
      },
      summary: doc.data?.summary ?? "",
      skills: doc.data?.skills ?? [],
      experience: (doc.data?.experience ?? []).map((e) => ({
        title: e.title ?? "",
        company: e.company ?? "",
        duration: e.duration ?? "",
        bullets: e.bullets ?? [],
      })),
      projects: (doc.data?.projects ?? []).map((p) => ({
        name: p.name ?? "",
        bullets: p.bullets ?? [],
      })),
      education: doc.data?.education ?? [],
      certifications: doc.data?.certifications ?? [],
      source: doc.data?.source,
    });
    setDirty(false);
    setAtsReport(null);
  }, []);

  const load = useCallback(
    async (preferId?: number) => {
      setLoading(true);
      setError(false);
      try {
        const response = await fetch("/api/user/proxy/resumes", { cache: "no-store" });
        if (response.status === 401) {
          window.location.href = "/login";
          return;
        }
        if (!response.ok) {
          setError(true);
          return;
        }
        const body = (await response.json()) as { items?: ResumeRecord[] };
        const list = body.items ?? [];
        setItems(list);
        const target =
          (preferId ? list.find((r) => r.id === preferId) : null) ??
          (selectedId ? list.find((r) => r.id === selectedId) : null) ??
          list[0];
        if (target && (!dirty || preferId)) {
          selectResume(target);
        }
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    },
    [dirty, selectResume, selectedId],
  );

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Warn before closing tab with unsaved resume edits.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const updateDraft = (updater: (prev: ResumeData) => ResumeData) => {
    setDraft((prev) => updater(prev));
    setDirty(true);
  };

  const createBlank = async () => {
    setAiBusy("create");
    try {
      const response = await fetch("/api/user/proxy/resumes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "New Resume",
          template_id: "classic",
          target_role: "Data Engineer",
          data: EMPTY_DATA,
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast({
          tone: "error",
          title: "Could not create resume",
          description: body?.error?.message ?? "Please try again.",
        });
        return;
      }
      toast({ tone: "success", title: "Resume created" });
      await load((body as ResumeRecord).id);
      setActiveTab("edit");
    } finally {
      setAiBusy(null);
    }
  };

  const upload = async (file: File) => {
    setUploading(true);
    setImportReport(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("title", file.name.replace(/\.[^.]+$/, ""));
      const response = await fetch("/api/user/proxy/resumes/import", {
        method: "POST",
        body: form,
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast({
          tone: "error",
          title: "Could not read that file",
          description: body?.error?.message ?? "Upload a PDF or DOCX resume.",
        });
        return;
      }
      const res = body as ImportResult;
      setImportReport(res);
      toast({ tone: "success", title: "Resume imported", description: "Review and edit the extracted sections." });
      await load(res.resume.id);
    } catch {
      toast({ tone: "error", title: "Upload failed", description: "Please try again." });
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const saveResume = async (): Promise<boolean> => {
    if (!selectedId) return false;
    setSaving(true);
    try {
      const response = await fetch(`/api/user/proxy/resumes/${selectedId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || "Untitled resume",
          template_id: templateId,
          target_role: targetRole.trim() || null,
          data: draft,
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast({
          tone: "error",
          title: "Save failed",
          description: body?.error?.message ?? "Could not save changes.",
        });
        return false;
      }
      setDirty(false);
      toast({ tone: "success", title: "Saved", description: "Your resume edits are stored safely." });
      await load(selectedId);
      return true;
    } finally {
      setSaving(false);
    }
  };

  const optimizeSummary = async () => {
    if (!selectedId || aiBusy) return;
    if (dirty) await saveResume();
    setAiBusy("summary");
    try {
      const response = await fetch(`/api/user/proxy/resumes/${selectedId}/optimize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "summary" }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast({
          tone: "error",
          title: "Summary optimization unavailable",
          description: body?.error?.message ?? "Please check your plan or AI status.",
        });
        return;
      }
      const improved = (body as { result?: { summary?: string; local_fallback?: boolean } }).result;
      if (improved?.summary) {
        updateDraft((prev) => ({ ...prev, summary: improved.summary }));
        toast({
          tone: "success",
          title: improved.local_fallback ? "Summary polished (Local Mode)" : "Summary polished",
          description: "Review and click Save changes to keep it.",
        });
      }
    } finally {
      setAiBusy(null);
    }
  };

  const optimizeExpBullets = async (index: number) => {
    if (!selectedId || aiBusy) return;
    const bullets = draft.experience?.[index]?.bullets?.filter((b) => b.trim()) ?? [];
    if (!bullets.length) {
      toast({ tone: "warning", title: "Add at least one bullet first" });
      return;
    }
    setAiBusy(`bullets-${index}`);
    try {
      const response = await fetch(`/api/user/proxy/resumes/${selectedId}/optimize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "bullets", bullets }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast({
          tone: "error",
          title: "Bullet optimization failed",
          description: body?.error?.message ?? "Please try again.",
        });
        return;
      }
      const improved = (body as { result?: { bullets?: string[] } }).result?.bullets;
      if (improved?.length) {
        updateDraft((prev) => {
          const nextExp = [...(prev.experience ?? [])];
          nextExp[index] = { ...nextExp[index], bullets: improved };
          return { ...prev, experience: nextExp };
        });
        toast({ tone: "success", title: "Bullets refined", description: "Click Save changes to persist." });
      }
    } finally {
      setAiBusy(null);
    }
  };

  const runGenerate = async () => {
    if (!selectedId || aiBusy) return;
    setConfirmOverwrite(false);
    if (dirty) await saveResume();
    setAiBusy("generate");
    try {
      const qs = jobDescription.trim()
        ? `?job_description=${encodeURIComponent(jobDescription.trim())}`
        : "";
      const response = await fetch(`/api/user/proxy/resumes/${selectedId}/generate${qs}`, {
        method: "POST",
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast({
          tone: "error",
          title: "AI generation failed",
          description: body?.error?.message ?? "No credits were deducted.",
        });
        return;
      }
      const res = body as { resume: ResumeRecord; local_fallback?: boolean };
      selectResume(res.resume);
      toast({
        tone: "success",
        title: res.local_fallback ? "Tailored in Demo / Local Mode (Not real AI)" : "Resume tailored with AI",
      });
      await load(selectedId);
    } finally {
      setAiBusy(null);
    }
  };

  const runAts = async (mode: "local" | "ai") => {
    if (!selectedId || aiBusy) return;
    if (dirty) await saveResume();
    if (mode === "ai" && jobDescription.trim().length < 40) {
      toast({
        tone: "warning",
        title: "Paste a fuller job description",
        description: "AI ATS matching needs at least 40 characters.",
      });
      return;
    }
    setAiBusy(`ats-${mode}`);
    try {
      const qs = jobDescription.trim()
        ? `?job_description=${encodeURIComponent(jobDescription.trim())}`
        : "";
      const path =
        mode === "local"
          ? `/api/user/proxy/resumes/${selectedId}/ats/local${qs}`
          : `/api/user/proxy/resumes/${selectedId}/ats${qs}`;
      const response = await fetch(path, { method: "POST" });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast({
          tone: "error",
          title: "ATS analysis failed",
          description: body?.error?.message ?? "Please try again.",
        });
        return;
      }
      setAtsReport(body as AtsReport);
      setActiveTab("ats");
      toast({ tone: "success", title: "ATS report ready" });
    } finally {
      setAiBusy(null);
    }
  };

  const duplicate = async (resume: ResumeRecord) => {
    const response = await fetch(`/api/user/proxy/resumes/${resume.id}/duplicate`, {
      method: "POST",
    });
    if (!response.ok) {
      toast({ tone: "error", title: "Could not duplicate resume" });
      return;
    }
    const copy = (await response.json()) as ResumeRecord;
    toast({ tone: "success", title: "Resume duplicated" });
    await load(copy.id);
  };

  const remove = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/user/proxy/resumes/${pendingDelete.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        toast({ tone: "error", title: "Delete failed" });
        return;
      }
      const deletedId = pendingDelete.id;
      toast({ tone: "success", title: "Resume deleted" });
      setPendingDelete(null);
      if (selectedId === deletedId) {
        setSelectedId(null);
        setDirty(false);
      }
      await load();
    } finally {
      setDeleting(false);
    }
  };

  const printExactPdf = async () => {
    if (dirty) await saveResume();
    setActiveTab("preview");
    setTimeout(() => window.print(), 140);
  };

  const exportDocument = async (format: "pdf" | "docx") => {
    if (!selectedId || aiBusy) return;
    if (dirty) {
      const ok = await saveResume();
      if (!ok) return;
    }
    setAiBusy(`export-${format}`);
    try {
      const url = `/api/user/proxy/resumes/${selectedId}/export/${format}?template_id=${encodeURIComponent(templateId)}`;
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) {
        toast({ tone: "error", title: `Could not export ${format.toUpperCase()}` });
        return;
      }
      const blob = await res.blob();
      const dlUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = dlUrl;
      a.download = `${(title.trim() || "resume").replace(/[^a-zA-Z0-9._-]+/g, "_")}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(dlUrl);
    } finally {
      setAiBusy(null);
    }
  };

  const completeness = (() => {
    let score = 0;
    if (draft.contact?.email?.trim()) score += 15;
    if (draft.contact?.name?.trim()) score += 10;
    if ((draft.summary?.trim().length ?? 0) >= 80) score += 20;
    if ((draft.skills?.length ?? 0) >= 5) score += 20;
    if ((draft.experience?.some((e) => (e.bullets?.length ?? 0) > 0) ?? false) || (draft.projects?.some((p) => (p.bullets?.length ?? 0) > 0) ?? false)) score += 25;
    if ((draft.education?.length ?? 0) > 0) score += 10;
    return score;
  })();

  const addSkill = () => {
    const val = skillInput.trim();
    if (!val) return;
    if ((draft.skills ?? []).some((s) => s.toLowerCase() === val.toLowerCase())) {
      setSkillInput("");
      return;
    }
    updateDraft((prev) => ({ ...prev, skills: [...(prev.skills ?? []), val] }));
    setSkillInput("");
  };

  return (
    <div className="space-y-6">
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #resume-print-sheet,
          #resume-print-sheet * {
            visibility: visible;
          }
          #resume-print-sheet {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            max-width: none;
            box-shadow: none !important;
            border: none !important;
          }
        }
      `}</style>

      <AiStatusNotice />

      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
            AI Resume Builder
          </h1>
          <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
            Upload a resume or build from scratch, match against job descriptions, and export clean PDF or DOCX.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={createBlank} loading={aiBusy === "create"}>
            <Plus size={14} /> New blank resume
          </Button>
          <label className={buttonClasses({ size: "sm", className: "cursor-pointer" })}>
            <Upload size={14} /> {uploading ? "Reading…" : "Import PDF / DOCX"}
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="sr-only"
              disabled={uploading}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void upload(file);
              }}
            />
          </label>
        </div>
      </header>

      {importReport ? (
        <Card>
          <CardHeader
            title="Extraction report"
            description="Only facts found in your uploaded file were extracted — nothing was invented."
            actions={<Badge tone="info">ATS {importReport.ats.score}/100</Badge>}
          />
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-3">
              <p className="text-[11px] uppercase text-[var(--ui-text-subtle)]">Format</p>
              <p className="mt-1 text-sm font-medium text-[var(--ui-text)]">
                {importReport.extraction.kind.toUpperCase()} · {importReport.extraction.pages} page(s)
              </p>
            </div>
            <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-3">
              <p className="text-[11px] uppercase text-[var(--ui-text-subtle)]">Name found</p>
              <p className="mt-1 text-sm font-medium text-[var(--ui-text)]">
                {importReport.resume.data.contact?.name || "Not found"}
              </p>
            </div>
            <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-3">
              <p className="text-[11px] uppercase text-[var(--ui-text-subtle)]">Skills parsed</p>
              <p className="mt-1 text-sm font-medium text-[var(--ui-text)]">
                {importReport.resume.data.skills?.length ?? 0}
              </p>
            </div>
            <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-3">
              <p className="text-[11px] uppercase text-[var(--ui-text-subtle)]">Missing sections</p>
              <p className="mt-1 text-sm font-medium text-[var(--ui-text)]">
                {importReport.extraction.missing_sections.length
                  ? importReport.extraction.missing_sections.join(", ")
                  : "None"}
              </p>
            </div>
          </div>
          {importReport.extraction.warnings.length > 0 ? (
            <ul className="mt-3 space-y-1 text-xs text-[var(--ui-text-muted)]">
              {importReport.extraction.warnings.map((w) => (
                <li key={w}>• {w}</li>
              ))}
            </ul>
          ) : null}
        </Card>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
        {/* Left sidebar: saved resumes */}
        <Card className="h-fit">
          <CardHeader title="My resumes" description="Select a resume to edit or export." />
          {loading ? (
            <SkeletonTable rows={3} />
          ) : error ? (
            <ErrorState description="Could not load resumes." onRetry={() => void load()} />
          ) : items.length === 0 ? (
            <EmptyState
              icon={<FileText size={18} />}
              title="No resumes yet"
              description="Import a PDF/DOCX or click New blank resume."
            />
          ) : (
            <ul className="space-y-2">
              {items.map((doc) => {
                const active = doc.id === selectedId;
                return (
                  <li
                    key={doc.id}
                    className={`rounded-[var(--ui-radius-sm)] border p-3 transition-colors ${
                      active
                        ? "border-[var(--ui-brand)] bg-[var(--ui-brand-soft)]"
                        : "border-[var(--ui-border)] hover:bg-[var(--ui-surface-muted)]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => selectResume(doc)}
                      className="w-full text-left"
                    >
                      <p className="truncate text-sm font-semibold text-[var(--ui-text)]">{doc.title}</p>
                      <p className="mt-0.5 text-[11px] text-[var(--ui-text-subtle)]">
                        {doc.target_role || "No role set"}
                        {doc.ats_score !== null ? ` · ATS ${Math.round(doc.ats_score)}` : ""}
                      </p>
                    </button>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                      {doc.data?.source?.filename ? (
                        <a
                          href={`/api/user/proxy/resumes/${doc.id}/source`}
                          className="text-[var(--ui-brand)] hover:underline"
                        >
                          Original
                        </a>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => void duplicate(doc)}
                        className="inline-flex items-center gap-1 text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
                      >
                        <Copy size={11} /> Copy
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(doc)}
                        className="inline-flex items-center gap-1 text-[var(--ui-danger)] hover:underline"
                      >
                        <Trash2 size={11} /> Delete
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* Right workspace */}
        {!selectedId ? (
          <Card>
            <EmptyState
              icon={<Sparkles size={18} />}
              title="Select or create a resume"
              description="Import an existing PDF/DOCX or start a blank resume to begin editing, ATS scoring, and exporting."
              action={
                <Button size="sm" onClick={createBlank} loading={aiBusy === "create"}>
                  <Plus size={14} /> Create my first resume
                </Button>
              }
            />
          </Card>
        ) : (
          <div className="space-y-4">
            {/* Toolbar */}
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ["edit", "Editor"],
                      ["ats", "ATS & JD Match"],
                      ["preview", "Template & Export"],
                    ] as const
                  ).map(([tab, label]) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveTab(tab)}
                      className={`rounded-[var(--ui-radius-sm)] px-3 py-1.5 text-xs font-semibold transition-colors ${
                        activeTab === tab
                          ? "bg-[var(--ui-brand)] text-white"
                          : "bg-[var(--ui-surface-muted)] text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {dirty ? <Badge tone="warning">Unsaved changes</Badge> : <Badge tone="success">Saved</Badge>}
                  <Button size="sm" variant="secondary" onClick={() => void saveResume()} loading={saving}>
                    <Save size={14} /> Save
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      if (dirty || (draft.summary && draft.experience?.length)) {
                        setConfirmOverwrite(true);
                      } else {
                        void runGenerate();
                      }
                    }}
                    loading={aiBusy === "generate"}
                  >
                    <Wand2 size={14} /> AI Tailor
                  </Button>
                </div>
              </div>
              <div className="mt-3">
                <ProgressBar label={`Resume completeness (${completeness}%)`} value={completeness} />
              </div>
            </Card>

            {activeTab === "edit" ? (
              <div className="space-y-4">
                <Card>
                  <CardHeader title="Resume details & contact" />
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[var(--ui-text-muted)]">
                        Document title
                      </label>
                      <Input
                        value={title}
                        onChange={(e) => {
                          setTitle(e.target.value);
                          setDirty(true);
                        }}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[var(--ui-text-muted)]">
                        Target role
                      </label>
                      <Input
                        placeholder="e.g. Data Engineer"
                        value={targetRole}
                        onChange={(e) => {
                          setTargetRole(e.target.value);
                          setDirty(true);
                        }}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[var(--ui-text-muted)]">
                        Template style
                      </label>
                      <select
                        value={templateId}
                        onChange={(e) => {
                          setTemplateId(e.target.value as ResumeTemplateId);
                          setDirty(true);
                        }}
                        className="h-10 w-full rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-sm text-[var(--ui-text)]"
                      >
                        <option value="classic">Classic</option>
                        <option value="modern">Modern</option>
                        <option value="minimal">Minimal</option>
                      </select>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    {(
                      [
                        ["name", "Full name"],
                        ["email", "Email"],
                        ["phone", "Phone"],
                        ["location", "Location"],
                        ["linkedin", "LinkedIn URL"],
                        ["github", "GitHub URL"],
                      ] as const
                    ).map(([key, label]) => (
                      <div key={key}>
                        <label className="mb-1 block text-xs font-medium text-[var(--ui-text-muted)]">
                          {label}
                        </label>
                        <Input
                          value={draft.contact?.[key] ?? ""}
                          onChange={(e) =>
                            updateDraft((prev) => ({
                              ...prev,
                              contact: { ...(prev.contact ?? {}), [key]: e.target.value },
                            }))
                          }
                        />
                      </div>
                    ))}
                  </div>
                </Card>

                <Card>
                  <CardHeader
                    title="Professional summary"
                    actions={
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void optimizeSummary()}
                        loading={aiBusy === "summary"}
                      >
                        <Sparkles size={13} /> Improve summary
                      </Button>
                    }
                  />
                  <Textarea
                    rows={4}
                    placeholder="Write 2-4 factual sentences summarizing your skills, domain focus, and key results…"
                    value={draft.summary ?? ""}
                    onChange={(e) => updateDraft((prev) => ({ ...prev, summary: e.target.value }))}
                  />
                </Card>

                <Card>
                  <CardHeader title="Skills" />
                  <div className="flex flex-wrap gap-1.5">
                    {(draft.skills ?? []).map((skill, idx) => (
                      <span
                        key={`${skill}-${idx}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-3 py-1 text-xs font-medium text-[var(--ui-text)]"
                      >
                        {skill}
                        <button
                          type="button"
                          aria-label={`Remove ${skill}`}
                          onClick={() =>
                            updateDraft((prev) => ({
                              ...prev,
                              skills: (prev.skills ?? []).filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-[var(--ui-text-subtle)] hover:text-[var(--ui-danger)]"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Input
                      placeholder="Add a skill (e.g. Microsoft Fabric, PySpark, SQL)"
                      value={skillInput}
                      onChange={(e) => setSkillInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addSkill();
                        }
                      }}
                    />
                    <Button type="button" variant="secondary" size="sm" onClick={addSkill}>
                      Add
                    </Button>
                  </div>
                </Card>

                <Card>
                  <CardHeader
                    title="Work experience"
                    actions={
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          updateDraft((prev) => ({
                            ...prev,
                            experience: [
                              ...(prev.experience ?? []),
                              { title: "", company: "", duration: "", bullets: [""] },
                            ],
                          }))
                        }
                      >
                        <Plus size={13} /> Add role
                      </Button>
                    }
                  />
                  {(draft.experience ?? []).length === 0 ? (
                    <p className="text-xs text-[var(--ui-text-muted)]">
                      No experience entries yet. Click &ldquo;Add role&rdquo; if applicable.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {(draft.experience ?? []).map((exp, idx) => (
                        <div
                          key={idx}
                          className="space-y-3 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-4"
                        >
                          <div className="grid gap-2 sm:grid-cols-3">
                            <Input
                              placeholder="Job title"
                              value={exp.title ?? ""}
                              onChange={(e) =>
                                updateDraft((prev) => {
                                  const next = [...(prev.experience ?? [])];
                                  next[idx] = { ...next[idx], title: e.target.value };
                                  return { ...prev, experience: next };
                                })
                              }
                            />
                            <Input
                              placeholder="Company"
                              value={exp.company ?? ""}
                              onChange={(e) =>
                                updateDraft((prev) => {
                                  const next = [...(prev.experience ?? [])];
                                  next[idx] = { ...next[idx], company: e.target.value };
                                  return { ...prev, experience: next };
                                })
                              }
                            />
                            <Input
                              placeholder="Duration (e.g. 2022–Present)"
                              value={exp.duration ?? ""}
                              onChange={(e) =>
                                updateDraft((prev) => {
                                  const next = [...(prev.experience ?? [])];
                                  next[idx] = { ...next[idx], duration: e.target.value };
                                  return { ...prev, experience: next };
                                })
                              }
                            />
                          </div>
                          <div>
                            <div className="mb-1 flex items-center justify-between">
                              <span className="text-xs font-medium text-[var(--ui-text-muted)]">
                                Bullets (one per line)
                              </span>
                              <div className="flex gap-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="secondary"
                                  loading={aiBusy === `bullets-${idx}`}
                                  onClick={() => void optimizeExpBullets(idx)}
                                >
                                  <Sparkles size={12} /> Polish bullets
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    updateDraft((prev) => ({
                                      ...prev,
                                      experience: (prev.experience ?? []).filter((_, i) => i !== idx),
                                    }))
                                  }
                                >
                                  Remove
                                </Button>
                              </div>
                            </div>
                            <Textarea
                              rows={3}
                              value={(exp.bullets ?? []).join("\n")}
                              onChange={(e) =>
                                updateDraft((prev) => {
                                  const next = [...(prev.experience ?? [])];
                                  next[idx] = {
                                    ...next[idx],
                                    bullets: e.target.value.split("\n"),
                                  };
                                  return { ...prev, experience: next };
                                })
                              }
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                <Card>
                  <CardHeader
                    title="Projects"
                    actions={
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          updateDraft((prev) => ({
                            ...prev,
                            projects: [...(prev.projects ?? []), { name: "", bullets: [""] }],
                          }))
                        }
                      >
                        <Plus size={13} /> Add project
                      </Button>
                    }
                  />
                  <div className="space-y-3">
                    {(draft.projects ?? []).map((proj, idx) => (
                      <div
                        key={idx}
                        className="space-y-2 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-4"
                      >
                        <div className="flex gap-2">
                          <Input
                            placeholder="Project name"
                            value={proj.name ?? ""}
                            onChange={(e) =>
                              updateDraft((prev) => {
                                const next = [...(prev.projects ?? [])];
                                next[idx] = { ...next[idx], name: e.target.value };
                                return { ...prev, projects: next };
                              })
                            }
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              updateDraft((prev) => ({
                                ...prev,
                                projects: (prev.projects ?? []).filter((_, i) => i !== idx),
                              }))
                            }
                          >
                            Remove
                          </Button>
                        </div>
                        <Textarea
                          rows={2}
                          placeholder="Key points (one per line)"
                          value={(proj.bullets ?? []).join("\n")}
                          onChange={(e) =>
                            updateDraft((prev) => {
                              const next = [...(prev.projects ?? [])];
                              next[idx] = { ...next[idx], bullets: e.target.value.split("\n") };
                              return { ...prev, projects: next };
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>
                </Card>

                <div className="grid gap-4 sm:grid-cols-3">
                  <Card>
                    <CardHeader title="Education" description="One entry per line." />
                    <Textarea
                      rows={4}
                      placeholder="B.Tech in Computer Science — XYZ University (2023)"
                      value={(draft.education ?? [])
                        .map((e) => (typeof e === "string" ? e : e.raw || ""))
                        .join("\n")}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          education: e.target.value
                            .split("\n")
                            .filter((line) => line.trim())
                            .map((raw) => ({ raw })),
                        }))
                      }
                    />
                  </Card>
                  <Card>
                    <CardHeader title="Certifications" description="One per line." />
                    <Textarea
                      rows={4}
                      placeholder="Microsoft Certified: Fabric Analytics Engineer Associate"
                      value={(draft.certifications ?? []).join("\n")}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          certifications: e.target.value.split("\n").filter((l) => l.trim()),
                        }))
                      }
                    />
                  </Card>
                  <Card>
                    <CardHeader title="Achievements" description="One per line." />
                    <Textarea
                      rows={4}
                      placeholder="Won internal Hackathon 2025 for ETL pipeline automation"
                      value={(draft.achievements ?? []).join("\n")}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          achievements: e.target.value.split("\n").filter((l) => l.trim()),
                        }))
                      }
                    />
                  </Card>
                </div>
              </div>
            ) : null}

            {activeTab === "ats" ? (
              <div className="space-y-4">
                <Card>
                  <CardHeader
                    title="Job description & ATS compatibility check"
                    description="Compare your resume against a target job description without losing your edits."
                  />
                  <Textarea
                    rows={6}
                    placeholder="Paste the target job description here (at least 40 characters for AI ATS matching)…"
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                  />
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={aiBusy === "ats-local"}
                      onClick={() => void runAts("local")}
                    >
                      <Target size={14} /> Quick local ATS check
                    </Button>
                    <Button
                      size="sm"
                      loading={aiBusy === "ats-ai"}
                      onClick={() => void runAts("ai")}
                    >
                      <Sparkles size={14} /> Run AI ATS analysis
                    </Button>
                  </div>
                </Card>

                {atsReport ? (
                  <Card>
                    <CardHeader
                      title={`ATS Estimate: ${Math.round(atsReport.score)} / 100`}
                      description={atsReport.disclaimer || atsReport.note}
                      actions={
                        atsReport.local_fallback ? (
                          <Badge tone="warning">Demo / Local Mode (Not real AI)</Badge>
                        ) : atsReport.model ? (
                          <Badge tone="brand">{atsReport.model}</Badge>
                        ) : null
                      }
                    />
                    <ProgressBar label="Estimated compatibility" value={atsReport.score} />

                    {atsReport.breakdown ? (
                      <div className="mt-4 grid gap-2 sm:grid-cols-4">
                        {Object.entries(atsReport.breakdown).map(([k, v]) => (
                          <div
                            key={k}
                            className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-2.5"
                          >
                            <p className="text-[11px] uppercase text-[var(--ui-text-subtle)]">{k}</p>
                            <p className="text-sm font-semibold text-[var(--ui-text)]">{v}</p>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {atsReport.section_scores ? (
                      <div className="mt-4 grid gap-2 sm:grid-cols-4">
                        {Object.entries(atsReport.section_scores).map(([k, v]) => (
                          <div
                            key={k}
                            className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-2.5"
                          >
                            <p className="text-[11px] uppercase text-[var(--ui-text-subtle)]">{k}</p>
                            <p className="text-sm font-semibold text-[var(--ui-text)]">{v}%</p>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <div>
                        <p className="text-xs font-semibold text-[var(--ui-success)]">
                          Matched keywords (
                          {(atsReport.matched_keywords ?? atsReport.jd_match?.matched ?? []).length})
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {(atsReport.matched_keywords ?? atsReport.jd_match?.matched ?? []).map(
                            (kw) => (
                              <Badge key={kw} tone="success">
                                {kw}
                              </Badge>
                            ),
                          )}
                        </div>
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-[var(--ui-warning)]">
                          Missing keywords (
                          {(atsReport.missing_keywords ?? atsReport.jd_match?.missing ?? []).length})
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {(atsReport.missing_keywords ?? atsReport.jd_match?.missing ?? []).map(
                            (kw) => (
                              <Badge key={kw} tone="warning">
                                {kw}
                              </Badge>
                            ),
                          )}
                        </div>
                      </div>
                    </div>

                    {(atsReport.recommendations ?? atsReport.suggestions ?? []).length > 0 ? (
                      <div className="mt-4">
                        <p className="text-xs font-semibold text-[var(--ui-text)]">
                          Actionable suggestions
                        </p>
                        <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-[var(--ui-text-muted)]">
                          {(atsReport.recommendations ?? atsReport.suggestions ?? []).map((r, i) => (
                            <li key={i}>{r}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </Card>
                ) : null}
              </div>
            ) : null}

            {activeTab === "preview" ? (
              <div className="space-y-4">
                <Card>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-[var(--ui-text-muted)]">Template:</span>
                      {(["classic", "modern", "minimal"] as const).map((tpl) => (
                        <button
                          key={tpl}
                          type="button"
                          onClick={() => {
                            setTemplateId(tpl);
                            setDirty(true);
                          }}
                          className={`rounded-[var(--ui-radius-sm)] border px-3 py-1 text-xs font-semibold capitalize ${
                            templateId === tpl
                              ? "border-[var(--ui-brand)] bg-[var(--ui-brand-soft)] text-[var(--ui-brand)]"
                              : "border-[var(--ui-border)] text-[var(--ui-text-muted)]"
                          }`}
                        >
                          {tpl}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="secondary" onClick={() => void printExactPdf()}>
                        <Printer size={14} /> Print / Save exact PDF
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={aiBusy === "export-pdf"}
                        onClick={() => void exportDocument("pdf")}
                      >
                        <Download size={14} /> Download PDF
                      </Button>
                      <Button
                        size="sm"
                        loading={aiBusy === "export-docx"}
                        onClick={() => void exportDocument("docx")}
                      >
                        <Download size={14} /> Download DOCX
                      </Button>
                    </div>
                  </div>
                </Card>

                <ResumePreview
                  title={title}
                  targetRole={targetRole}
                  data={draft}
                  templateId={templateId}
                />
              </div>
            ) : null}
          </div>
        )}
      </div>

      <Alert tone="info" title="Data safety & privacy">
        Uploaded originals stay in a private per-user folder and are removed if you delete the resume.
        AI features never fabricate employers, degrees, or metrics.
      </Alert>

      <ConfirmDialog
        open={confirmOverwrite}
        title="Tailor resume with AI?"
        description="AI tailoring will rewrite your summary, skills, experience bullets, and projects using only your provided facts (while keeping contact, education, and certifications intact). Save or duplicate first if you want a backup."
        confirmLabel="Tailor resume"
        loading={aiBusy === "generate"}
        onConfirm={runGenerate}
        onCancel={() => setConfirmOverwrite(false)}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this resume?"
        description={`"${pendingDelete?.title ?? ""}" and its stored original will be removed. This cannot be undone.`}
        confirmLabel="Delete resume"
        loading={deleting}
        onConfirm={remove}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
