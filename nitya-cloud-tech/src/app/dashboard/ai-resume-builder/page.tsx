"use client";

import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  LayoutTemplate,
  Loader2,
  Plus,
  Redo2,
  Save,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Textarea,
  useToast,
} from "@/Components/ui";
import { A4PageSheet } from "@/Components/ai-resume-builder/engine/A4PageSheet";
import {
  CanvaDesignPanel,
  COLOR_PALETTES,
  FONT_PAIRINGS,
} from "@/Components/ai-resume-builder/engine/CanvaDesignPanel";
import { docxService } from "@/Components/ai-resume-builder/engine/docxService";
import { pdfService } from "@/Components/ai-resume-builder/engine/pdfService";
import { INITIAL_RESUME_DATA } from "@/Components/ai-resume-builder/engine/initialResumeData";
import { paginateResume } from "@/Components/ai-resume-builder/engine/resumePaginator";
import { sanitizeResumeData } from "@/Components/ai-resume-builder/engine/sanitizeResume";
import { ExtractionReviewModal } from "@/Components/ai-resume-builder/engine/ExtractionReviewModal";
import type { ParseResultPayload } from "@/Components/ai-resume-builder/ExtractionReviewModal";
import { ResumeSectionEditor } from "@/Components/ai-resume-builder/ResumeSectionEditor";
import { TemplateGalleryModal } from "@/Components/ai-resume-builder/TemplateGalleryModal";
import {
  createEmptyResumeData,
  type SavedResumeRecord,
  type StudioResumeData,
} from "@/Components/ai-resume-builder/types";
import "@/Components/ai-resume-builder/resume-studio.css";

type Phase = "edit" | "design" | "ats";
type PageMode = "auto" | "1_page" | "2_pages";

type ResumeUsageSummary = {
  allowed?: boolean;
  plan?: string | null;
  status?: string;
  source?: string;
  resumes_limit?: number | null;
  resumes_used?: number;
  resumes_remaining?: number | null;
  downloads_limit?: number | null;
  downloads_used?: number;
  downloads_remaining?: number | null;
  resets_on?: string | null;
  expires_at?: string | null;
  is_admin_unlimited?: boolean;
  is_free_mode?: boolean;
};

type ATSReport = {
  compatibility_score?: number;
  readability_score?: number;
  keyword_score?: number;
  formatting_score?: number;
  critical_issues?: string[];
  recommendations?: string[];
  missing_keywords?: string[];
  matched_keywords?: string[];
  detailed_checks?: Array<{
    id: number;
    name: string;
    category: string;
    status: string;
    explanation: string;
    recommended_fix?: string;
  }>;
};

type TailorReport = {
  tailored_summary?: string;
  added_keywords?: string[];
  recommended_skills?: string[];
  match_score_after?: number;
};

type ReviewReport = {
  overall_score?: number;
  strengths?: string[];
  improvements?: Array<{
    section: string;
    type: string;
    message: string;
    recommendation: string;
  }>;
  word_count?: number;
  estimated_read_time_seconds?: number;
};

const ACCEPTED_FORMATS = ".pdf,.docx,.doc,.txt,.rtf,.png,.jpg,.jpeg,.webp";

const EXTRACTION_STAGES = [
  "Uploading document",
  "Detecting file format & validating signature",
  "Reading document & detecting layout",
  "Extracting text & running OCR if needed",
  "Understanding sections & validating fields",
];

export default function AIResumeBuilderPage() {
  const { toast: pushToast } = useToast();

  const [savedList, setSavedList] = useState<SavedResumeRecord[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [title, setTitle] = useState("My Resume");
  const [resumeData, setResumeData] = useState<StudioResumeData>(() =>
    createEmptyResumeData("ats-classic"),
  );
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const [viewMode, setViewMode] = useState<"start" | "studio">("studio");
  const [uploadStage, setUploadStage] = useState(0);
  const [startRole, setStartRole] = useState("");
  const [phase, setPhase] = useState<Phase>("edit");
  const [pageMode, setPageMode] = useState<PageMode>("auto");
  const [showTemplates, setShowTemplates] = useState(false);
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [parseResult, setParseResult] = useState<ParseResultPayload | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [resumeUsage, setResumeUsage] = useState<ResumeUsageSummary | null>(null);
  const [quotaBlockedMsg, setQuotaBlockedMsg] = useState<string | null>(null);

  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [exporting, setExporting] = useState<"pdf" | "docx" | null>(null);

  const [targetCompany, setTargetCompany] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [atsReport, setAtsReport] = useState<ATSReport | null>(null);
  const [atsLoading, setAtsLoading] = useState(false);
  const [tailorReport, setTailorReport] = useState<TailorReport | null>(null);
  const [tailorLoading, setTailorLoading] = useState(false);
  const [reviewReport, setReviewReport] = useState<ReviewReport | null>(null);
  const [reviewLoading, setReviewLoading] = useState(false);
  const reviewReportRef = useRef<HTMLDivElement | null>(null);
  const [suggestedRoles, setSuggestedRoles] = useState<
    Array<{
      role: string;
      match_score: number;
      why_it_matches: string;
      supporting_skills: string[];
      relevant_projects: string[];
      missing_skills: string[];
      improvement_tip: string;
    }>
  >([]);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [summaryLength, setSummaryLength] = useState<"short" | "standard" | "detailed">("standard");
  const [layoutAdvice, setLayoutAdvice] = useState<string>("");
  const [zoom, setZoom] = useState(0.76);

  // Optimized 50-step Undo/Redo stack: immutable snapshots, JSON dedup,
  // 450ms typing coalescing, reactive step counters, and keyboard shortcuts.
  const MAX_HISTORY = 50;
  const COALESCE_MS = 450;

  const cloneSnapshot = useCallback((data: StudioResumeData): StudioResumeData => {
    try {
      return typeof structuredClone === "function"
        ? structuredClone(data)
        : (JSON.parse(JSON.stringify(data)) as StudioResumeData);
    } catch {
      return data;
    }
  }, []);

  const historyRef = useRef<StudioResumeData[]>([cloneSnapshot(resumeData)]);
  const historyIdxRef = useRef<number>(0);
  const lastJsonRef = useRef<string>(JSON.stringify(resumeData));
  const lastPushAtRef = useRef<number>(0);
  const [historyMeta, setHistoryMeta] = useState<{ idx: number; len: number }>({
    idx: 0,
    len: 1,
  });

  const resetHistory = useCallback(
    (snapshot: StudioResumeData) => {
      const cloned = cloneSnapshot(snapshot);
      historyRef.current = [cloned];
      historyIdxRef.current = 0;
      lastJsonRef.current = JSON.stringify(cloned);
      lastPushAtRef.current = 0;
      setHistoryMeta({ idx: 0, len: 1 });
    },
    [cloneSnapshot],
  );

  const pushHistory = useCallback(
    (snapshot: StudioResumeData) => {
      let nextJson = "";
      try {
        nextJson = JSON.stringify(snapshot);
      } catch {
        nextJson = "";
      }
      if (nextJson && nextJson === lastJsonRef.current) return;

      const cloned = cloneSnapshot(snapshot);
      const now = Date.now();
      const canCoalesce =
        historyIdxRef.current > 0 &&
        historyIdxRef.current === historyRef.current.length - 1 &&
        now - lastPushAtRef.current < COALESCE_MS;

      if (canCoalesce) {
        historyRef.current[historyIdxRef.current] = cloned;
      } else {
        const stack = historyRef.current.slice(0, historyIdxRef.current + 1);
        stack.push(cloned);
        if (stack.length > MAX_HISTORY) stack.shift();
        historyRef.current = stack;
        historyIdxRef.current = stack.length - 1;
      }

      if (nextJson) lastJsonRef.current = nextJson;
      lastPushAtRef.current = now;
      setHistoryMeta({
        idx: historyIdxRef.current,
        len: historyRef.current.length,
      });
    },
    [cloneSnapshot],
  );

  const updateData = useCallback(
    (next: StudioResumeData, recordHistory = true) => {
      setResumeData(next);
      setDirty(true);
      if (recordHistory) pushHistory(next);
    },
    [pushHistory],
  );

  const canUndo = historyMeta.idx > 0;
  const canRedo = historyMeta.idx < historyMeta.len - 1;

  const handleUndo = useCallback(() => {
    if (historyIdxRef.current <= 0) return;
    historyIdxRef.current -= 1;
    const snap = cloneSnapshot(historyRef.current[historyIdxRef.current]);
    lastJsonRef.current = JSON.stringify(snap);
    lastPushAtRef.current = 0;
    setResumeData(snap);
    setDirty(true);
    setHistoryMeta({
      idx: historyIdxRef.current,
      len: historyRef.current.length,
    });
  }, [cloneSnapshot]);

  const handleRedo = useCallback(() => {
    if (historyIdxRef.current >= historyRef.current.length - 1) return;
    historyIdxRef.current += 1;
    const snap = cloneSnapshot(historyRef.current[historyIdxRef.current]);
    lastJsonRef.current = JSON.stringify(snap);
    lastPushAtRef.current = 0;
    setResumeData(snap);
    setDirty(true);
    setHistoryMeta({
      idx: historyIdxRef.current,
      len: historyRef.current.length,
    });
  }, [cloneSnapshot]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || target?.isContentEditable) return;
      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        if (historyIdxRef.current > 0) {
          e.preventDefault();
          handleUndo();
        }
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        if (historyIdxRef.current < historyRef.current.length - 1) {
          e.preventDefault();
          handleRedo();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo]);

  const loadResumeRecord = useCallback(
    (rec: SavedResumeRecord) => {
      const merged = sanitizeResumeData({
        ...createEmptyResumeData(rec.template_id || "ats-classic"),
        ...(rec.data || {}),
        templateId: rec.template_id || (rec.data?.templateId as string) || "ats-classic",
      }) as StudioResumeData;
      setActiveId(rec.id);
      setTitle(rec.title || "Untitled Resume");
      setResumeData(merged);
      setDirty(false);
      resetHistory(merged);
      setAtsReport(null);
    },
    [resetHistory],
  );

  const fetchResumes = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await fetch("/api/user/proxy/resumes", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load saved resumes");
      const json = (await res.json()) as { items?: SavedResumeRecord[] };
      const items = json.items || [];
      setSavedList(items);
      if (items.length > 0 && activeId === null) {
        loadResumeRecord(items[0]);
        setViewMode("studio");
      } else if (items.length === 0 && historyRef.current.length === 0) {
        const empty = createEmptyResumeData("ats-classic");
        historyRef.current = [empty];
        historyIdxRef.current = 0;
        setViewMode("start");
      }
    } catch {
      pushToast({ title: "Could not load saved resumes", tone: "error" });
    } finally {
      setLoadingList(false);
    }
  }, [activeId, loadResumeRecord, pushToast]);

  const fetchUsage = useCallback(async () => {
    try {
      const res = await fetch("/api/user/proxy/resumes/usage/summary", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as ResumeUsageSummary;
      setResumeUsage(json);
      const isAllowed =
        json.allowed ?? (json.source !== "none" && json.source !== "disabled");
      if (
        !json.is_admin_unlimited &&
        !json.is_free_mode &&
        (!isAllowed || json.resumes_remaining === 0)
      ) {
        setQuotaBlockedMsg(
          "Your current plan limit has been reached. Upgrade your plan to continue using AI Resume Builder and resume extraction.",
        );
      } else {
        setQuotaBlockedMsg(null);
      }
    } catch {
      // ignore transient usage fetch errors
    }
  }, []);

  useEffect(() => {
    void fetchResumes();
    void fetchUsage();
  }, [fetchResumes, fetchUsage]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        title: title.trim() || "Untitled Resume",
        template_id: resumeData.templateId || "ats-classic",
        target_role: resumeData.personalInfo?.professionalTitle || null,
        data: resumeData,
      };
      const url = activeId
        ? `/api/user/proxy/resumes/${activeId}`
        : "/api/user/proxy/resumes";
      const method = activeId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message || "Save failed");
      }
      const saved = (await res.json()) as SavedResumeRecord;
      setActiveId(saved.id);
      setDirty(false);
      setSavedList((prev) => {
        const exists = prev.some((r) => r.id === saved.id);
        return exists
          ? prev.map((r) => (r.id === saved.id ? saved : r))
          : [saved, ...prev];
      });
      pushToast({ title: "Resume saved", tone: "success" });
    } catch (err) {
      pushToast({
        title: "Failed to save resume",
        description: err instanceof Error ? err.message : undefined,
        tone: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleNewResume = () => {
    const empty = createEmptyResumeData("ats-classic");
    setActiveId(null);
    setTitle("Untitled Resume");
    setResumeData(empty);
    setDirty(false);
    resetHistory(empty);
    setAtsReport(null);
    setShowSavedDrawer(false);
    setViewMode("start");
  };

  const handleDeleteResume = async (id: number) => {
    try {
      const res = await fetch(`/api/user/proxy/resumes/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      const next = savedList.filter((r) => r.id !== id);
      setSavedList(next);
      if (activeId === id) {
        if (next.length > 0) loadResumeRecord(next[0]);
        else handleNewResume();
      }
      pushToast({ title: "Resume deleted", tone: "success" });
    } catch {
      pushToast({ title: "Could not delete resume", tone: "error" });
    }
  };

  const handleFileUpload = async (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      pushToast({
        title: "File too large",
        description: "Maximum allowed size is 10 MB.",
        tone: "error",
      });
      return;
    }
    setUploading(true);
    setUploadStage(0);
    const stageTimer = setInterval(() => {
      setUploadStage((prev) =>
        prev < EXTRACTION_STAGES.length - 1 ? prev + 1 : prev,
      );
    }, 900);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/user/proxy/resumes/studio/parse", {
        method: "POST",
        body: form,
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 402) {
        const msg =
          json?.error?.message ||
          "Your current plan limit has been reached. Upgrade your plan to continue using AI Resume Builder and resume extraction.";
        setQuotaBlockedMsg(msg);
        void fetchUsage();
        throw new Error(msg);
      }
      if (!res.ok || !json?.data) {
        throw new Error(
          json?.error?.message || json?.detail || "Could not parse this file.",
        );
      }
      if (json?.usage) {
        setResumeUsage(json.usage as ResumeUsageSummary);
      } else {
        void fetchUsage();
      }
      setParseResult(json.data as ParseResultPayload);
    } catch (err) {
      pushToast({
        title: "Resume parsing failed",
        description: err instanceof Error ? err.message : undefined,
        tone: "error",
      });
    } finally {
      clearInterval(stageTimer);
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleApplyParsed = (extracted: Record<string, unknown>) => {
    const sanitized = sanitizeResumeData({
      ...createEmptyResumeData(resumeData.templateId || "ats-classic"),
      ...extracted,
      templateId: resumeData.templateId || "ats-classic",
    }) as StudioResumeData;
    const candidateName = sanitized.personalInfo?.fullName?.trim();
    if (candidateName && (title === "My Resume" || title === "Untitled Resume")) {
      setTitle(`${candidateName} Resume`);
    }
    updateData(sanitized);
    setParseResult(null);
    setViewMode("studio");
    pushToast({ title: "Extracted resume applied to editor", tone: "success" });
  };

  const handleSmartCondense = async (target: "auto" | 1 | 2) => {
    const mode = target === "auto" ? "auto" : target === 1 ? "1_page" : "2_pages";
    setPageMode(mode);
    try {
      const res = await fetch("/api/user/proxy/resumes/studio/smart-condense", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume_data: resumeData,
          target_pages: target === 2 ? 2 : 1,
          mode,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.data) {
          updateData(sanitizeResumeData(json.data) as StudioResumeData);
          if (json?.message) setLayoutAdvice(String(json.message));
          pushToast({
            title:
              target === "auto"
                ? `Auto-fit: ${json?.layout_analysis?.effective_pages || 1} page(s)`
                : `Calibrated for ${target} page${target > 1 ? "s" : ""}`,
            tone: json?.layout_analysis?.recommend_two_pages ? "info" : "success",
          });
        }
      }
    } catch {
      // Visual pageMode still updates locally
    }
  };

  const handleAiSummary = async () => {
    setAiBusy("summary");
    try {
      const res = await fetch("/api/user/proxy/resumes/studio/generate-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          personal_info: resumeData.personalInfo,
          target_role: resumeData.personalInfo?.professionalTitle || "",
          target_company: targetCompany.trim(),
          experience: resumeData.experience,
          projects: resumeData.projects,
          skills: resumeData.skills,
          education: resumeData.education,
          certifications: resumeData.certifications,
          job_description: jobDescription.slice(0, 3500),
          length: summaryLength,
        }),
      });
      const json = await res.json();
      if (res.ok && json?.data?.summary) {
        updateData({ ...resumeData, professionalSummary: json.data.summary });
        pushToast({ title: `Summary generated (${summaryLength})`, tone: "success" });
      }
    } catch {
      pushToast({ title: "Could not generate summary", tone: "error" });
    } finally {
      setAiBusy(null);
    }
  };

  const handleSuggestRoles = async () => {
    setRolesLoading(true);
    try {
      const res = await fetch("/api/user/proxy/resumes/studio/suggest-roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume_data: resumeData, top_k: 5 }),
      });
      const json = await res.json();
      if (res.ok && Array.isArray(json?.data?.roles)) {
        setSuggestedRoles(json.data.roles);
        pushToast({ title: `Found ${json.data.roles.length} matching target roles`, tone: "success" });
      }
    } catch {
      pushToast({ title: "Could not suggest roles", tone: "error" });
    } finally {
      setRolesLoading(false);
    }
  };

  // Debounced dynamic ATS recalculation when editing while ATS view is active
  useEffect(() => {
    if (phase !== "ats" && !atsReport) return;
    const timer = setTimeout(() => {
      void fetch("/api/user/proxy/resumes/studio/ats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume_data: resumeData,
          target_role: resumeData.personalInfo?.professionalTitle || "",
          target_company: targetCompany.trim(),
          job_description: jobDescription || undefined,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (j?.data) setAtsReport(j.data as ATSReport);
        })
        .catch(() => {});
    }, 1200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeData, jobDescription, phase]);

  const handleAiBullet = async (
    expIdx: number,
    bulletIdx: number,
    text: string,
  ) => {
    setAiBusy(`bullet-${expIdx}-${bulletIdx}`);
    try {
      const res = await fetch("/api/user/proxy/resumes/studio/improve-bullet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bullet: text,
          target_role: resumeData.personalInfo?.professionalTitle || "",
          target_company: targetCompany.trim(),
          job_description: jobDescription.slice(0, 3500),
        }),
      });
      const json = await res.json();
      const improved = json?.data?.variants?.[0];
      if (res.ok && improved) {
        const nextExp = [...resumeData.experience];
        const bullets = [...(nextExp[expIdx].responsibilities || [])];
        bullets[bulletIdx] = improved;
        nextExp[expIdx] = { ...nextExp[expIdx], responsibilities: bullets };
        updateData({ ...resumeData, experience: nextExp });
        pushToast({ title: "Bullet improved", tone: "success" });
      }
    } catch {
      pushToast({ title: "Could not improve bullet", tone: "error" });
    } finally {
      setAiBusy(null);
    }
  };

  const handleAiProject = async (projIdx: number) => {
    const proj = resumeData.projects[projIdx];
    if (!proj) return;
    setAiBusy(`proj-${projIdx}`);
    try {
      const res = await fetch("/api/user/proxy/resumes/studio/improve-project", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: proj.name,
          description: proj.description,
          tech_stack: proj.techStack || [],
          target_role: resumeData.personalInfo?.professionalTitle || "",
          target_company: targetCompany.trim(),
          job_description: jobDescription.slice(0, 3500),
        }),
      });
      const json = await res.json();
      if (res.ok && json?.data?.description) {
        const nextProj = [...resumeData.projects];
        nextProj[projIdx] = { ...proj, description: json.data.description };
        updateData({ ...resumeData, projects: nextProj });
        pushToast({ title: "Project description polished", tone: "success" });
      }
    } catch {
      pushToast({ title: "Could not polish project", tone: "error" });
    } finally {
      setAiBusy(null);
    }
  };

  const handleRunATS = async () => {
    setAtsLoading(true);
    try {
      const res = await fetch("/api/user/proxy/resumes/studio/ats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume_data: resumeData,
          target_role: resumeData.personalInfo?.professionalTitle || "",
          target_company: targetCompany.trim(),
          job_description: jobDescription,
        }),
      });
      const json = await res.json();
      if (res.ok && json?.data) {
        setAtsReport(json.data as ATSReport);
      } else {
        throw new Error("ATS check failed");
      }
    } catch {
      pushToast({ title: "ATS analysis failed", tone: "error" });
    } finally {
      setAtsLoading(false);
    }
  };

  const handleTailorJD = async () => {
    if (jobDescription.trim().length < 10) {
      pushToast({
        title: "Paste a job description first (min 10 chars)",
        tone: "warning",
      });
      return;
    }
    setTailorLoading(true);
    try {
      const res = await fetch("/api/user/proxy/resumes/studio/tailor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume_data: resumeData,
          target_role: resumeData.personalInfo?.professionalTitle || "",
          target_company: targetCompany.trim(),
          job_description: jobDescription,
        }),
      });
      const json = await res.json();
      if (res.ok && json?.data) {
        setTailorReport(json.data as TailorReport);
        pushToast({ title: "Tailoring suggestions ready", tone: "success" });
      }
    } catch {
      pushToast({ title: "Tailoring failed", tone: "error" });
    } finally {
      setTailorLoading(false);
    }
  };

  const handleRunReview = async () => {
    setReviewLoading(true);
    try {
      const res = await fetch("/api/user/proxy/resumes/studio/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume_data: resumeData }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.data) {
        const report = json.data as ReviewReport;
        setReviewReport(report);
        pushToast({
          title: `AI Review complete (${report.overall_score ?? 0} / 100)`,
          tone: "success",
        });
        setTimeout(() => {
          reviewReportRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "nearest",
          });
        }, 60);
      } else {
        pushToast({
          title:
            json?.error?.message ||
            json?.detail ||
            "Resume review failed",
          tone: "error",
        });
      }
    } catch {
      pushToast({ title: "Resume review failed", tone: "error" });
    } finally {
      setReviewLoading(false);
    }
  };

  const handleLoadSample = () => {
    const sample = sanitizeResumeData({
      ...INITIAL_RESUME_DATA,
      templateId: resumeData.templateId || "ats-classic",
    }) as StudioResumeData;
    updateData(sample);
    if (!title || title === "My Resume" || title === "Untitled Resume") {
      setTitle(`${sample.personalInfo?.fullName || "Sample"} Resume`);
    }
    pushToast({ title: "Sample resume loaded", tone: "info" });
  };

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(resumeData, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(title || "resume").replace(/[^a-zA-Z0-9_-]+/g, "_")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const authorizeDownload = async (format: "pdf" | "docx") => {
    const authRes = await fetch("/api/user/proxy/resumes/studio/export-authorize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        format,
        resume_id: activeId || null,
      }),
    });
    const authJson = (await authRes.json().catch(() => ({}))) as {
      error?: { message?: string };
      usage?: ResumeUsageSummary;
    };
    if (!authRes.ok) {
      const msg =
        authJson.error?.message ||
        "Your resume credit limit has been reached. Please upgrade or contact support.";
      if (authRes.status === 402) {
        setQuotaBlockedMsg(msg);
        void fetchUsage();
      }
      throw new Error(msg);
    }
    if (authJson.usage) {
      setResumeUsage(authJson.usage);
    } else {
      await fetchUsage();
    }
  };

  const handleExportPDF = async () => {
    setExporting("pdf");
    try {
      await authorizeDownload("pdf");
      const rootEl = document.getElementById("ai-resume-preview-root");
      if (!rootEl) {
        throw new Error("Resume preview container not found.");
      }
      const safeName = `${(title || "resume").replace(/[^a-zA-Z0-9_-]+/g, "_")}.pdf`;
      await pdfService.exportToPDF(rootEl, safeName, {
        format: resumeData.preferences?.paperFormat || "a4",
      });
      pushToast({ title: "Searchable PDF downloaded", tone: "success" });
    } catch (err) {
      pushToast({
        title: "PDF export blocked",
        description: err instanceof Error ? err.message : undefined,
        tone: "error",
      });
    } finally {
      setExporting(null);
    }
  };

  const handleExportDOCX = async () => {
    setExporting("docx");
    try {
      await authorizeDownload("docx");
      const safeName = `${(title || "resume").replace(/[^a-zA-Z0-9_-]+/g, "_")}.docx`;
      await docxService.exportToDocx(resumeData, safeName);
      pushToast({ title: "Word (.docx) downloaded", tone: "success" });
    } catch (err) {
      pushToast({
        title: "DOCX export blocked",
        description: err instanceof Error ? err.message : undefined,
        tone: "error",
      });
    } finally {
      setExporting(null);
    }
  };

  const deferredResumeData = useDeferredValue(resumeData);
  const pages = useMemo(() => {
    const paginated = paginateResume(deferredResumeData, {
      mode: pageMode,
      forceSinglePage: pageMode === "1_page",
      forceTwoPages: pageMode === "2_pages",
    });
    return Array.isArray(paginated) && paginated.length > 0
      ? paginated
      : [deferredResumeData];
  }, [deferredResumeData, pageMode]);

  if (viewMode === "start") {
    return (
      <div className="mx-auto max-w-5xl space-y-6 py-4">
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_FORMATS}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFileUpload(file);
          }}
        />
        <div className="space-y-2 text-center">
          <Badge tone="neutral">AI Resume Builder · 100 ATS Templates</Badge>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ui-text)] sm:text-3xl">
            How would you like to build your resume?
          </h1>
          <p className="mx-auto max-w-2xl text-sm text-[var(--ui-muted)]">
            Upload an existing resume for instant multi-stage extraction, or start fresh with a template.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Option 1: Upload Existing Resume */}
          <Card className="flex flex-col justify-between p-6">
            <div className="space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--ui-brand)]/10 text-[var(--ui-brand)]">
                <Upload className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[var(--ui-text)]">
                  Upload Existing Resume
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ui-muted)]">
                  Supports PDF, DOCX, DOC, TXT, RTF, and scanned images (PNG, JPG, WebP up to 10 MB). Extracts sections, bullets, and contact details without inventing anything.
                </p>
              </div>
              {uploading && (
                <div className="space-y-1.5 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3 text-xs">
                  <div className="flex items-center gap-2 font-medium text-[var(--ui-text)]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--ui-brand)]" />
                    {EXTRACTION_STAGES[uploadStage]}
                  </div>
                </div>
              )}
            </div>
            <div className="mt-6">
              <Button
                className="w-full"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                <Upload className="h-4 w-4" />
                {uploading ? "Extracting..." : "Choose File & Extract"}
              </Button>
            </div>
          </Card>

          {/* Option 2: Create New Resume */}
          <Card className="flex flex-col justify-between p-6">
            <div className="space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600">
                <Plus className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[var(--ui-text)]">
                  Create New Resume
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ui-muted)]">
                  Start from scratch or pick from 100 ATS-tested templates across 10 industries, then customize fonts, colors, and layout.
                </p>
              </div>
              <Input
                value={startRole}
                onChange={(e) => setStartRole(e.target.value)}
                placeholder="Target Role (optional, e.g. Cloud Data Engineer)"
              />
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button
                className="flex-1"
                onClick={() => {
                  const fresh = createEmptyResumeData("ats-classic");
                  if (startRole.trim()) {
                    fresh.personalInfo.professionalTitle = startRole.trim();
                    setTitle(`${startRole.trim()} Resume`);
                  }
                  updateData(fresh);
                  setViewMode("studio");
                }}
              >
                <FileText className="h-4 w-4" />
                Start Blank
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  const fresh = createEmptyResumeData("ats-classic");
                  if (startRole.trim()) {
                    fresh.personalInfo.professionalTitle = startRole.trim();
                  }
                  updateData(fresh);
                  setViewMode("studio");
                  setShowTemplates(true);
                }}
              >
                <LayoutTemplate className="h-4 w-4" />
                Pick Template
              </Button>
            </div>
          </Card>
        </div>

        {savedList.length > 0 && (
          <div className="text-center">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                loadResumeRecord(savedList[0]);
                setViewMode("studio");
              }}
            >
              Back to Saved Resumes ({savedList.length})
            </Button>
          </div>
        )}

        {parseResult && (
          <ExtractionReviewModal
            isOpen={Boolean(parseResult)}
            parseResult={parseResult}
            onClose={() => setParseResult(null)}
            onConfirm={handleApplyParsed}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Studio Toolbar */}
      <Card className="p-3.5 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <Input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setDirty(true);
              }}
              aria-label="Resume title"
              className="w-48 font-semibold sm:w-60"
            />
            {dirty ? (
              <Badge tone="warning">Unsaved changes</Badge>
            ) : activeId ? (
              <Badge tone="success">Saved</Badge>
            ) : (
              <Badge tone="neutral">New draft</Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_FORMATS}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileUpload(file);
              }}
            />
            <Button
              size="sm"
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
              disabled={
                uploading ||
                Boolean(
                  resumeUsage &&
                    !resumeUsage.is_admin_unlimited &&
                    !resumeUsage.is_free_mode &&
                    (!(resumeUsage.allowed ?? (resumeUsage.source !== "none" && resumeUsage.source !== "disabled")) ||
                      resumeUsage.resumes_remaining === 0),
                )
              }
              title={
                resumeUsage &&
                !resumeUsage.is_admin_unlimited &&
                !resumeUsage.is_free_mode &&
                (!(resumeUsage.allowed ?? (resumeUsage.source !== "none" && resumeUsage.source !== "disabled")) ||
                  resumeUsage.resumes_remaining === 0)
                  ? "Plan limit reached — upgrade your plan to extract resumes"
                  : "Upload PDF, DOCX, or image resume"
              }
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              {uploading ? "Parsing..." : "Upload Resume"}
            </Button>

            <Button
              size="sm"
              variant="secondary"
              onClick={() => setShowTemplates(true)}
            >
              <LayoutTemplate className="h-3.5 w-3.5" />
              Templates (100)
            </Button>

            <Button
              size="sm"
              variant="secondary"
              onClick={() => setShowSavedDrawer((v) => !v)}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              My Resumes ({savedList.length})
            </Button>

            <div className="flex items-center gap-1">
              <Button
                size="sm"
                variant="ghost"
                onClick={handleUndo}
                disabled={!canUndo}
                title={`Undo (Ctrl+Z)${historyMeta.idx > 0 ? ` · ${historyMeta.idx} step${historyMeta.idx === 1 ? "" : "s"}` : ""}`}
                aria-label="Undo last change"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={handleRedo}
                disabled={!canRedo}
                title={`Redo (Ctrl+Y)${historyMeta.len - 1 - historyMeta.idx > 0 ? ` · ${historyMeta.len - 1 - historyMeta.idx} step${historyMeta.len - 1 - historyMeta.idx === 1 ? "" : "s"}` : ""}`}
                aria-label="Redo last undone change"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </Button>
            </div>

            <Button size="sm" onClick={handleSave} disabled={saving}>
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {saving ? "Saving..." : "Save"}
            </Button>

            <Button
              size="sm"
              variant="secondary"
              onClick={handleLoadSample}
              title="Load sample resume data"
            >
              Sample
            </Button>

            <Button
              size="sm"
              variant="secondary"
              onClick={handleExportJSON}
              title="Download JSON backup"
            >
              <FileJson className="h-3.5 w-3.5" />
              JSON
            </Button>

            <Button
              size="sm"
              variant="secondary"
              onClick={handleExportPDF}
              disabled={exporting !== null}
            >
              <Download className="h-3.5 w-3.5" />
              {exporting === "pdf" ? "Exporting..." : "PDF"}
            </Button>

            <Button
              size="sm"
              variant="secondary"
              onClick={handleExportDOCX}
              disabled={exporting !== null}
              title="Download Microsoft Word (.docx)"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              {exporting === "docx" ? "Exporting..." : "DOCX"}
            </Button>
          </div>
        </div>

        {/* Plan & Quota Status Bar */}
        {resumeUsage ? (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-[var(--ui-text-muted)]">
              <Badge
                tone={
                  (resumeUsage.allowed ?? (resumeUsage.source !== "none" && resumeUsage.source !== "disabled")) ||
                  resumeUsage.is_admin_unlimited
                    ? "brand"
                    : "danger"
                }
              >
                {resumeUsage.is_admin_unlimited
                  ? "Admin Unlimited"
                  : resumeUsage.plan || "No Active Plan"}
              </Badge>
              <span>
                Credits:{" "}
                <strong className="text-[var(--ui-text)]">
                  {resumeUsage.is_admin_unlimited || resumeUsage.resumes_limit == null
                    ? "Unlimited"
                    : resumeUsage.resumes_limit > 0
                      ? `${resumeUsage.resumes_remaining ?? 0} / ${resumeUsage.resumes_limit} left`
                      : `${resumeUsage.resumes_remaining ?? 0} left`}
                </strong>
              </span>
              {resumeUsage.expires_at ? (
                <span>
                  · Expires {new Date(resumeUsage.expires_at).toLocaleDateString()}
                </span>
              ) : resumeUsage.resets_on ? (
                <span>
                  · Resets {new Date(resumeUsage.resets_on).toLocaleDateString()}
                </span>
              ) : null}
            </div>
            {!resumeUsage.is_admin_unlimited &&
            !resumeUsage.is_free_mode &&
            (!(resumeUsage.allowed ?? (resumeUsage.source !== "none" && resumeUsage.source !== "disabled")) ||
              resumeUsage.resumes_remaining === 0) ? (
              <a
                href="/pricing"
                className="inline-flex items-center gap-1 rounded-[var(--ui-radius-sm)] bg-[var(--ui-brand)] px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-90"
              >
                Upgrade Plan
              </a>
            ) : null}
          </div>
        ) : null}

        {quotaBlockedMsg ? (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-[var(--ui-radius-sm)] border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
            <span>{quotaBlockedMsg}</span>
            <a
              href="/pricing"
              className="inline-flex items-center rounded-[var(--ui-radius-sm)] bg-red-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-red-700"
            >
              View Plans &amp; Upgrade
            </a>
          </div>
        ) : null}

        {/* Saved Resumes Drawer */}
        {showSavedDrawer && (
          <div className="mt-3 border-t border-[var(--ui-border)] pt-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--ui-muted)]">
                Saved Resumes
              </span>
              <Button size="sm" variant="secondary" onClick={handleNewResume}>
                <Plus className="h-3.5 w-3.5" /> New Blank Resume
              </Button>
            </div>
            {loadingList ? (
              <div className="py-4 text-xs text-[var(--ui-muted)]">
                Loading your resumes...
              </div>
            ) : savedList.length === 0 ? (
              <EmptyState
                title="No saved resumes yet"
                description="Upload an existing resume or fill in your details and click Save."
              />
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {savedList.map((rec) => (
                  <div
                    key={rec.id}
                    className={`flex items-center justify-between rounded-xl border p-2.5 text-xs ${
                      rec.id === activeId
                        ? "border-[var(--ui-brand)] bg-[var(--ui-brand)]/5"
                        : "border-[var(--ui-border)] bg-[var(--ui-bg)]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        loadResumeRecord(rec);
                        setShowSavedDrawer(false);
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="truncate font-semibold text-[var(--ui-text)]">
                        {rec.title}
                      </div>
                      <div className="truncate text-[11px] text-[var(--ui-muted)]">
                        {rec.template_id || "ats-classic"} ·{" "}
                        {new Date(rec.updated_at).toLocaleDateString()}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteResume(rec.id)}
                      className="ml-2 rounded p-1 text-rose-500 hover:bg-rose-500/10"
                      aria-label={`Delete ${rec.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Main Split Workspace: Editor Left + Live A4 Preview Right */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left: Controls & Forms (independent scroll on lg+) */}
        <div className="flex flex-col gap-4 lg:sticky lg:top-4 lg:col-span-5 lg:h-[calc(100vh-10.5rem)]">
          <div className="flex shrink-0 gap-1.5 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface)] p-1">
            {(
              [
                { id: "edit", label: "1. Edit Content", icon: FileText },
                { id: "design", label: "2. Design & Fit", icon: Sparkles },
                { id: "ats", label: "3. ATS & Export", icon: ShieldCheck },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = phase === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPhase(tab.id)}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                    isActive
                      ? "bg-[var(--ui-brand)] text-white"
                      : "text-[var(--ui-muted)] hover:text-[var(--ui-text)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1">
            <Card className="p-4">
            {phase === "edit" && (
              <ResumeSectionEditor
                data={resumeData}
                onChange={(next) => updateData(next)}
                onAiSummary={handleAiSummary}
                onAiBullet={handleAiBullet}
                onAiProject={handleAiProject}
                aiBusy={aiBusy}
              />
            )}

            {phase === "design" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3">
                  <div>
                    <div className="text-xs font-semibold text-[var(--ui-text)]">
                      Page Fit Mode
                    </div>
                    <div className="text-[11px] text-[var(--ui-muted)]">
                      Auto-calibrate spacing for 1 or 2 pages
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      variant={pageMode === "auto" ? "primary" : "secondary"}
                      onClick={() => void handleSmartCondense("auto")}
                    >
                      Auto
                    </Button>
                    <Button
                      size="sm"
                      variant={pageMode === "1_page" ? "primary" : "secondary"}
                      onClick={() => void handleSmartCondense(1)}
                    >
                      1 Page
                    </Button>
                    <Button
                      size="sm"
                      variant={pageMode === "2_pages" ? "primary" : "secondary"}
                      onClick={() => void handleSmartCondense(2)}
                    >
                      2 Pages
                    </Button>
                  </div>
                </div>

                <CanvaDesignPanel
                  preferences={resumeData.preferences}
                  onUpdatePreferences={(prefs: Record<string, unknown>) =>
                    updateData({
                      ...resumeData,
                      preferences: { ...resumeData.preferences, ...prefs },
                    })
                  }
                  atsScore={atsReport?.compatibility_score ?? 85}
                  onResetDefaults={() =>
                    updateData({
                      ...resumeData,
                      preferences: {
                        paperFormat: "a4",
                        targetPages: 1,
                        fontScale: 1,
                        nameScale: 1,
                        lineHeight: 1.35,
                        marginSize: "normal",
                        sectionGap: "normal",
                        headingCase: "uppercase",
                        letterSpacing: "normal",
                        headerStyle: "auto",
                        skillStyle: "auto",
                        dividerStyle: "line",
                        bulletStyle: "disc",
                        backgroundColor: "#ffffff",
                      },
                    })
                  }
                />
              </div>
            )}

            {phase === "ats" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Button
                    onClick={handleExportPDF}
                    disabled={exporting !== null}
                  >
                    <Download className="h-4 w-4" />
                    {exporting === "pdf"
                      ? "Generating PDF..."
                      : "Download Searchable PDF"}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={handleExportDOCX}
                    disabled={exporting !== null}
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    {exporting === "docx"
                      ? "Generating DOCX..."
                      : "Download Word (.docx)"}
                  </Button>
                </div>

                <div className="space-y-2 border-t border-[var(--ui-border)] pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--ui-text)]">
                      ATS Check, JD Tailor & AI Review
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={handleRunATS}
                        disabled={atsLoading}
                      >
                        {atsLoading ? "Analyzing..." : "ATS Check"}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={handleTailorJD}
                        disabled={tailorLoading}
                      >
                        <Target className="h-3.5 w-3.5" />
                        {tailorLoading ? "Tailoring..." : "Tailor to JD"}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={handleRunReview}
                        disabled={reviewLoading}
                      >
                        {reviewLoading ? "Reviewing..." : "AI Review"}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={handleSuggestRoles}
                        disabled={rolesLoading}
                      >
                        {rolesLoading ? "Matching..." : "Suggest Roles"}
                      </Button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--ui-muted)]">
                    <span>Summary length:</span>
                    {(["short", "standard", "detailed"] as const).map((len) => (
                      <button
                        key={len}
                        type="button"
                        onClick={() => setSummaryLength(len)}
                        className={`rounded-md border px-2 py-0.5 capitalize ${
                          summaryLength === len
                            ? "border-indigo-500 bg-indigo-500/15 font-semibold text-indigo-300"
                            : "border-[var(--ui-border)]"
                        }`}
                      >
                        {len}
                      </button>
                    ))}
                    {layoutAdvice && (
                      <span className="ml-auto text-emerald-400">{layoutAdvice}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      value={targetCompany}
                      onChange={(e) => setTargetCompany(e.target.value)}
                      placeholder="Optional: target company (e.g. Google, Razorpay, Infosys)"
                    />
                    {(targetCompany || jobDescription) && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setTargetCompany("");
                          setJobDescription("");
                          setTailorReport(null);
                        }}
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                  <Textarea
                    rows={4}
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    placeholder="Optional: paste a target Job Description to check keyword match or tailor your resume..."
                  />
                </div>

                {suggestedRoles.length > 0 && (
                  <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs">
                    <div className="font-semibold text-[var(--ui-text)]">
                      Recommended Target Roles (Based on Your Profile)
                    </div>
                    <div className="space-y-2">
                      {suggestedRoles.map((sr) => (
                        <div
                          key={sr.role}
                          className="flex flex-col gap-1 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-bg)] p-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--ui-text)]">
                              {sr.role} ({sr.match_score}% match)
                            </span>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                updateData({
                                  ...resumeData,
                                  personalInfo: {
                                    ...resumeData.personalInfo,
                                    professionalTitle: sr.role,
                                  },
                                });
                                pushToast({ title: `Target role set to ${sr.role}`, tone: "success" });
                              }}
                            >
                              Set Role
                            </Button>
                          </div>
                          <p className="text-[11px] text-[var(--ui-muted)]">{sr.why_it_matches}</p>
                          {sr.missing_skills.length > 0 && (
                            <p className="text-[11px] text-amber-400">
                              Learning gaps: {sr.missing_skills.join(", ")}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {tailorReport && (
                  <div className="space-y-2.5 rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-3.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[var(--ui-text)]">
                        Tailored Summary Suggestion
                      </span>
                      {tailorReport.tailored_summary && (
                        <Button
                          size="sm"
                          onClick={() => {
                            updateData({
                              ...resumeData,
                              professionalSummary: tailorReport.tailored_summary!,
                            });
                            pushToast({ title: "Tailored summary applied", tone: "success" });
                          }}
                        >
                          Apply Summary
                        </Button>
                      )}
                    </div>
                    {tailorReport.tailored_summary && (
                      <p className="text-[var(--ui-muted)]">{tailorReport.tailored_summary}</p>
                    )}
                    {(tailorReport.recommended_skills || []).length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {tailorReport.recommended_skills!.slice(0, 10).map((sk) => (
                          <Badge key={sk} tone="neutral">
                            + {sk}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {reviewReport && (
                  <div
                    ref={reviewReportRef}
                    className="space-y-2 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[var(--ui-text)]">
                        AI Resume Review ({reviewReport.word_count ?? 0} words)
                      </span>
                      <Badge tone={(reviewReport.overall_score ?? 0) >= 75 ? "success" : "warning"}>
                        {reviewReport.overall_score ?? 0} / 100
                      </Badge>
                    </div>
                    {(reviewReport.improvements || []).length === 0 ? (
                      <p className="text-[var(--ui-muted)]">
                        No major improvements needed — your resume structure looks strong.
                      </p>
                    ) : (
                      (reviewReport.improvements || []).slice(0, 4).map((imp, i) => (
                        <div key={i} className="text-[var(--ui-muted)]">
                          <strong className="text-[var(--ui-text)]">{imp.section}:</strong>{" "}
                          {imp.message} — {imp.recommendation}
                        </div>
                      ))
                    )}
                  </div>
                )}

                {atsReport && (
                  <div className="space-y-3 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[var(--ui-text)]">
                        Overall ATS Score
                      </span>
                      <Badge
                        tone={
                          (atsReport.compatibility_score ?? 0) >= 75
                            ? "success"
                            : "warning"
                        }
                      >
                        {Math.round(atsReport.compatibility_score ?? 0)} / 100
                      </Badge>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] p-2">
                        <div className="text-[10px] text-[var(--ui-muted)]">Keywords</div>
                        <div className="font-semibold">{atsReport.keyword_score ?? 0}%</div>
                      </div>
                      <div className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] p-2">
                        <div className="text-[10px] text-[var(--ui-muted)]">Readability</div>
                        <div className="font-semibold">{atsReport.readability_score ?? 0}%</div>
                      </div>
                      <div className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] p-2">
                        <div className="text-[10px] text-[var(--ui-muted)]">Formatting</div>
                        <div className="font-semibold">{atsReport.formatting_score ?? 0}%</div>
                      </div>
                    </div>
                    {(atsReport.missing_keywords || []).length > 0 && (
                      <div>
                        <div className="mb-1 font-medium text-[var(--ui-text)]">
                          Missing JD Keywords
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {atsReport.missing_keywords!.slice(0, 12).map((kw) => (
                            <Badge key={kw} tone="warning">
                              {kw}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                    {(atsReport.detailed_checks || []).length > 0 && (
                      <div className="space-y-1.5">
                        {atsReport.detailed_checks!.map((chk) => (
                          <div
                            key={chk.id}
                            className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] p-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-[var(--ui-text)]">
                                {chk.name}
                              </span>
                              <Badge
                                tone={
                                  chk.status === "pass"
                                    ? "success"
                                    : chk.status === "warning"
                                      ? "warning"
                                      : "danger"
                                }
                              >
                                {chk.status}
                              </Badge>
                            </div>
                            <p className="mt-0.5 text-[11px] text-[var(--ui-muted)]">
                              {chk.explanation}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
            </Card>
          </div>
        </div>

        {/* Right: Live A4 Preview (independent scroll on lg+) */}
        <div className="lg:sticky lg:top-4 lg:col-span-7 lg:h-[calc(100vh-10.5rem)]">
          <div className="flex flex-col rounded-2xl border border-[var(--ui-border)] bg-slate-200/70 p-4 dark:bg-slate-900/60 lg:h-full">
            <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2 text-xs text-[var(--ui-muted)]">
              <div className="flex flex-wrap items-center gap-2">
                <span>
                  Live Preview · Template:{" "}
                  <strong className="text-[var(--ui-text)]">
                    {resumeData.templateId}
                  </strong>
                </span>
                <div className="hidden items-center gap-1 rounded-full border border-[var(--ui-border)] bg-[var(--ui-surface)] px-2 py-0.5 sm:inline-flex">
                  {COLOR_PALETTES.slice(0, 6).map((pal) => {
                    const activePal =
                      (resumeData.preferences?.primaryColor || "#0f172a").toLowerCase() ===
                      pal.primary.toLowerCase();
                    return (
                      <button
                        key={pal.id}
                        type="button"
                        title={`Apply ${pal.name} palette`}
                        onClick={() =>
                          updateData({
                            ...resumeData,
                            preferences: {
                              ...resumeData.preferences,
                              primaryColor: pal.primary,
                              themeColor: pal.primary,
                              accentColor: pal.accent,
                            },
                          })
                        }
                        className={`h-3.5 w-3.5 rounded-full border transition-transform hover:scale-110 ${
                          activePal ? "ring-2 ring-[var(--ui-brand)] ring-offset-1" : "border-black/20"
                        }`}
                        style={{ backgroundColor: pal.primary }}
                      />
                    );
                  })}
                  <select
                    aria-label="Quick Font Pairing"
                    value={resumeData.preferences?.fontPairingId || ""}
                    onChange={(e) => {
                      const pair = FONT_PAIRINGS.find((p) => p.id === e.target.value);
                      if (!pair) return;
                      updateData({
                        ...resumeData,
                        preferences: {
                          ...resumeData.preferences,
                          fontPairingId: pair.id,
                          headingFont: pair.headingFont,
                          fontFamily: pair.fontFamily,
                        },
                      });
                    }}
                    className="ml-1 bg-transparent text-[10px] font-semibold text-[var(--ui-text)] outline-none"
                  >
                    <option value="">Font Pairing…</option>
                    {FONT_PAIRINGS.map((pair) => (
                      <option key={pair.id} value={pair.id}>
                        {pair.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.45, +(z - 0.1).toFixed(2)))}
                  className="rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] p-1 hover:text-[var(--ui-text)]"
                  title="Zoom out"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(0.75)}
                  className="w-10 text-center font-medium text-[var(--ui-text)] hover:underline"
                  title="Reset zoom to 75%"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.15, +(z + 0.1).toFixed(2)))}
                  className="rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] p-1 hover:text-[var(--ui-text)]"
                  title="Zoom in"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <span className="ml-2">
                  {pages.length} page{pages.length > 1 ? "s" : ""}
                </span>
              </div>
            </div>
            <div
              id="ai-resume-preview-root"
              className="flex flex-col items-center gap-6 overflow-x-auto pb-2 lg:min-h-0 lg:flex-1 lg:overflow-y-auto"
            >
              {pages.map((pageData, idx) => (
                <div
                  key={idx}
                  style={{
                    transform: `scale(${zoom})`,
                    transformOrigin: "top center",
                    marginBottom: `calc((${zoom} - 1) * 297mm)`,
                  }}
                >
                  <A4PageSheet
                    pageData={pageData}
                    pageIdx={idx}
                    pageCount={pages.length}
                    isMultiPage={pages.length > 1}
                    pageLayoutMode={pageMode}
                    resumeData={deferredResumeData}
                    templateId={deferredResumeData.templateId}
                    designOverrides={deferredResumeData.preferences}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {showTemplates && (
        <TemplateGalleryModal
          selectedTemplateId={resumeData.templateId || "ats-classic"}
          resumeData={resumeData}
          onSelect={(tplId) => updateData({ ...resumeData, templateId: tplId })}
          onUpdatePhoto={(photoUrl) =>
            updateData({
              ...resumeData,
              personalInfo: { ...resumeData.personalInfo, photo: photoUrl },
            })
          }
          onClose={() => setShowTemplates(false)}
        />
      )}

      {parseResult && (
        <ExtractionReviewModal
          isOpen={Boolean(parseResult)}
          parseResult={parseResult}
          onClose={() => setParseResult(null)}
          onConfirm={handleApplyParsed}
        />
      )}
    </div>
  );
}
