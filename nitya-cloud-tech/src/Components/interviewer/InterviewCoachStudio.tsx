"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Award,
  BarChart3,
  Bot,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  FileText,
  GripHorizontal,
  Layers,
  Lightbulb,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  Pause,
  Play,
  Printer,
  RotateCcw,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Upload,
  User as UserIcon,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

import { AiStatusNotice } from "@/Components/ai/ai-status-notice";
import AIAvatar1O, { type PersonaKey } from "@/Components/interviewer/AIAvatar1O";
import {
  CameraProctorMonitor,
  type CameraProctorState,
} from "@/Components/interviewer/CameraProctorMonitor";
import { useTabDetection } from "@/Components/interviewer/useTabDetection";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Input,
  StatCard,
  Textarea,
  useToast,
} from "@/Components/ui";
import type { AvatarState } from "@/lib/interviewerVoice";

const Interviewer3D = dynamic(() => import("@/Components/interviewer/Interviewer3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[300px] items-center justify-center rounded-[var(--ui-radius)] bg-slate-900 text-sm text-slate-400 sm:h-[340px]">
      Preparing your AI Interviewer…
    </div>
  ),
});

type Question = { seq: number; question: string; category?: string; focus?: string };
type InterviewTemplateItem = {
  id: number;
  title: string;
  role_title: string;
  difficulty: string;
  allowed: boolean;
  grant_source: string | null;
  expires_at: string | null;
};
type Usage = {
  minutes_limit: number | null;
  minutes_remaining: number | null;
  plan: string | null;
  status: string;
  is_admin_unlimited?: boolean;
  is_free_mode?: boolean;
};
type ResumeSummary = { id: number; title: string; target_role: string | null };
type Evaluation = {
  score: number;
  technical: number;
  communication: number;
  clarity: number;
  strengths: string[];
  improvements: string[];
  ideal_answer: string;
  local_fallback?: boolean;
};
type SessionSummaryItem = {
  id: number;
  job_role: string;
  company: string | null;
  status: string;
  question_count: number;
  overall_score: number | null;
  minutes_billed: number;
  started_at: string;
};
type DialogueEntry = {
  role: string;
  text: string;
  intent?: string;
  at?: string;
};
type HintData = {
  hint_title: string;
  hint_text: string;
  mental_model: string;
  guiding_questions: string[];
  expected_concepts?: string[];
  local_fallback?: boolean;
};
type TurnHistoryItem = {
  seq: number;
  question: string;
  answer: string | null;
  score: number | null;
  category?: string | null;
  evaluation?: {
    feedback?: string;
    strengths?: string[];
    improvements?: string[];
    ideal_answer?: string;
  } | null;
  dialogue?: DialogueEntry[];
  turn_count?: number;
  last_intent?: string | null;
  hint_used?: boolean;
};
type QuestionSourceItem = {
  question: string;
  category: string;
  focus: string;
  source_url?: string;
};
type QuestionReview = {
  seq: number;
  question: string;
  answer: string;
  category: string;
  score: number;
  turns: number;
  strengths?: string[];
  improvements?: string[];
  ideal_answer?: string;
};
type ReportData = {
  summary?: string;
  average_score?: number;
  questions_answered?: number;
  technical?: number;
  communication?: number;
  confidence?: number;
  readiness?: string;
  facets?: Record<string, number>;
  question_reviews?: QuestionReview[];
  technical_gaps?: string[];
  topics_to_revise?: string[];
  learning_recommendations?: string[];
  how_to_prepare?: string;
  top_strengths?: string[];
  focus_areas?: string[];
  practice_questions?: string[];
  local_fallback?: boolean;
};

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence?: number;
}

interface SpeechRecognitionResultLike extends ArrayLike<SpeechRecognitionAlternativeLike> {
  isFinal?: boolean;
}

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives?: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  start: () => void;
  stop: () => void;
}

type StudioTab = "studio" | "analytics" | "templates";

const INTENT_LABELS: Record<string, string> = {
  probe_deeper: "Follow-up Probe",
  hint_and_nudge: "Coaching Hint",
  satisfied_transition: "Transitioning",
  welcome_greeting: "Welcome",
  welcome_to_question: "Opening Question",
};

async function callApi<T>(path: string, method: "GET" | "POST", body?: unknown) {
  const response = await fetch(`/api/user/proxy/${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (response.status === 401) {
    window.location.href = "/login";
    return { ok: false as const, data: null, message: undefined };
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    return {
      ok: false as const,
      data: null,
      message: (data as { error?: { message?: string } })?.error?.message || "Something went wrong.",
    };
  }
  return { ok: true as const, data: data as T, message: undefined };
}

export default function InterviewCoachStudio({
  portal = "student",
}: {
  portal?: "student" | "admin";
}) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<StudioTab>("studio");
  const [usage, setUsage] = useState<Usage | null>(null);
  const [resumes, setResumes] = useState<ResumeSummary[]>([]);
  const [activeSessions, setActiveSessions] = useState<SessionSummaryItem[]>([]);
  const [allSessions, setAllSessions] = useState<SessionSummaryItem[]>([]);
  const [templates, setTemplates] = useState<InterviewTemplateItem[]>([]);

  const [sessionId, setSessionId] = useState<number | null>(null);
  const [history, setHistory] = useState<TurnHistoryItem[]>([]);
  const [questionSources, setQuestionSources] = useState<QuestionSourceItem[]>([]);
  const [showTranscript, setShowTranscript] = useState(false);
  const [question, setQuestion] = useState<Question | null>(null);
  const [speakTrigger, setSpeakTrigger] = useState(0);
  const [answer, setAnswer] = useState("");
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<AvatarState>("idle");
  const [busy, setBusy] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);

  // Audio controls
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [pitch, setPitch] = useState(1);
  const [voiceName, setVoiceName] = useState<string>("");
  const [voiceOptions, setVoiceOptions] = useState<string[]>([]);
  const [showAudioSettings, setShowAudioSettings] = useState(false);

  const [report, setReport] = useState<ReportData | null>(null);
  const [listening, setListening] = useState(false);
  const [paused, setPaused] = useState(false);
  const [activeSeconds, setActiveSeconds] = useState(0);
  const [micNote, setMicNote] = useState<string | null>(null);
  const [avatarMode, setAvatarMode] = useState<"2d" | "3d">("2d");
  const [personaKey, setPersonaKey] = useState<PersonaKey>("alex");
  const [scratchpadOpen, setScratchpadOpen] = useState(false);
  const [scratchpadNotes, setScratchpadNotes] = useState("");
  const [setupStep, setSetupStep] = useState<"intro" | "resume" | "setup">("intro");
  const [resumeInsights, setResumeInsights] = useState<{
    name?: string;
    skills?: string[];
    projectsCount?: number;
    summary?: string;
  } | null>(null);
  const tabDetection = useTabDetection(Boolean(sessionId) && !report && !paused);

  // Conversational UI state
  const [conversationalMode, setConversationalMode] = useState(true);
  const [dialogue, setDialogue] = useState<DialogueEntry[]>([]);
  const [spokenText, setSpokenText] = useState("");
  const [turnProgress, setTurnProgress] = useState<{
    turnCount: number;
    maxTurns: number;
    lastIntent: string | null;
    praisedConcept: string | null;
  } | null>(null);
  const [hintModal, setHintModal] = useState<HintData | null>(null);
  const [hintBusy, setHintBusy] = useState(false);

  // Camera presence & display freeze proctor state
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [freezeGuardEnabled, setFreezeGuardEnabled] = useState(true);
  const [cameraPipMinimized, setCameraPipMinimized] = useState(false);
  const [cameraWidth, setCameraWidth] = useState(240);
  const [cameraPos, setCameraPos] = useState({ x: 20, y: 140 });
  const [isDraggingCamera, setIsDraggingCamera] = useState(false);
  const dragOffsetRef = useRef({ x: 0, y: 0 });
  const isDraggingRef = useRef(false);
  const shortcutStartRef = useRef({ x: 0, y: 0 });
  const shortcutDidDragRef = useRef(false);
  const resizeDirRef = useRef<
    "left" | "right" | "bottom" | "bottom-right" | "bottom-left" | "top-right" | "top-left" | null
  >(null);
  const resizeStartRef = useRef({ x: 0, y: 0, width: 240, posX: 20 });

  useEffect(() => {
    const defaultX = 20;
    const defaultY = Math.max(72, window.innerHeight - 84);
    setCameraPos({ x: defaultX, y: defaultY });
  }, []);

  useEffect(() => {
    const pipH = cameraWidth;

    const onMouseMove = (e: MouseEvent) => {
      if (resizeDirRef.current) {
        e.preventDefault();
        const dir = resizeDirRef.current;
        const dx = e.clientX - resizeStartRef.current.x;
        const dy = e.clientY - resizeStartRef.current.y;
        const minW = 180;
        const maxW = Math.min(520, window.innerWidth - 24, window.innerHeight - 80);

        if (dir === "left" || dir === "bottom-left" || dir === "top-left") {
          const rawW = resizeStartRef.current.width - dx;
          const nextW = Math.min(maxW, Math.max(minW, rawW));
          const deltaApplied = resizeStartRef.current.width - nextW;
          setCameraWidth(nextW);
          setCameraPos((p) => ({
            ...p,
            x: Math.max(10, resizeStartRef.current.posX + deltaApplied),
          }));
        } else if (dir === "bottom") {
          const nextW = Math.min(maxW, Math.max(minW, resizeStartRef.current.width + dy));
          setCameraWidth(nextW);
        } else {
          const delta = dir === "bottom-right" ? (Math.abs(dx) >= Math.abs(dy) ? dx : dy) : dx;
          const nextW = Math.min(maxW, Math.max(minW, resizeStartRef.current.width + delta));
          setCameraWidth(nextW);
        }
        return;
      }

      if (!isDraggingRef.current) return;
      e.preventDefault();
      if (
        Math.abs(e.clientX - shortcutStartRef.current.x) > 5 ||
        Math.abs(e.clientY - shortcutStartRef.current.y) > 5
      ) {
        shortcutDidDragRef.current = true;
      }
      const maxX = Math.max(10, window.innerWidth - (cameraPipMinimized ? 58 : cameraWidth + 10));
      const maxY = Math.max(60, window.innerHeight - (cameraPipMinimized ? 58 : pipH + 10));
      setCameraPos({
        x: Math.min(Math.max(10, e.clientX - dragOffsetRef.current.x), maxX),
        y: Math.min(Math.max(60, e.clientY - dragOffsetRef.current.y), maxY),
      });
    };

    const onMouseUp = () => {
      if (resizeDirRef.current) {
        resizeDirRef.current = null;
      }
      if (isDraggingRef.current) {
        isDraggingRef.current = false;
        setIsDraggingCamera(false);
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!isDraggingRef.current || e.touches.length !== 1) return;
      const t = e.touches[0];
      const maxX = Math.max(10, window.innerWidth - (cameraPipMinimized ? 58 : cameraWidth + 10));
      const maxY = Math.max(60, window.innerHeight - (cameraPipMinimized ? 58 : pipH + 10));
      setCameraPos({
        x: Math.min(Math.max(10, t.clientX - dragOffsetRef.current.x), maxX),
        y: Math.min(Math.max(60, t.clientY - dragOffsetRef.current.y), maxY),
      });
    };

    const onTouchEnd = () => {
      resizeDirRef.current = null;
      isDraggingRef.current = false;
      setIsDraggingCamera(false);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
    };
  }, [cameraWidth, cameraPipMinimized]);

  const startCameraResize = (
    dir: "left" | "right" | "bottom" | "bottom-right" | "bottom-left" | "top-right" | "top-left",
    e: React.MouseEvent,
  ) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    resizeDirRef.current = dir;
    resizeStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      width: cameraWidth,
      posX: cameraPos.x,
    };
  };

  const startCameraDragMouse = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    isDraggingRef.current = true;
    setIsDraggingCamera(true);
    dragOffsetRef.current = { x: e.clientX - cameraPos.x, y: e.clientY - cameraPos.y };
  };

  const startCameraDragTouch = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    isDraggingRef.current = true;
    setIsDraggingCamera(true);
    const t = e.touches[0];
    dragOffsetRef.current = { x: t.clientX - cameraPos.x, y: t.clientY - cameraPos.y };
  };
  const [proctorState, setProctorState] = useState<CameraProctorState>({
    presenceStatus: "off",
    faceCount: 0,
    multiPersonDetected: false,
    multiPersonWarnings: 0,
    positionScore: 0,
    movementLabel: "N/A",
    engineLabel: "MediaPipe AI",
    brightnessLabel: "N/A",
    isFrozen: false,
    errorMessage: null,
  });
  const autoPausedByFreezeRef = useRef(false);

  // Analytics & History filters
  const [historySearch, setHistorySearch] = useState("");
  const [historyStatus, setHistoryStatus] = useState<"all" | "completed" | "active">("all");

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const wantListeningRef = useRef(false);
  const baseAnswerRef = useRef("");
  const finalTranscriptRef = useRef("");
  const micTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  const [setup, setSetup] = useState({
    job_role: "Data Engineer",
    company: "",
    experience_level: "mid",
    difficulty: "medium",
    duration_minutes: 30,
    interview_mode: "full_length",
    resume_id: "",
    template_id: "",
    job_description: "",
    enable_camera_on_start: true,
  });

  const loadBootstrap = useCallback(async () => {
    const [usageRes, resumeRes, allRes, tplRes] = await Promise.all([
      callApi<Record<string, Usage>>("usage", "GET"),
      callApi<{ items: ResumeSummary[] }>("resumes", "GET"),
      callApi<{ items: SessionSummaryItem[] }>("interviews?limit=50", "GET"),
      callApi<{ items: InterviewTemplateItem[] }>("interviews/templates", "GET"),
    ]);
    if (usageRes.data) setUsage(usageRes.data.INTERVIEW_COACH ?? null);
    if (tplRes.data?.items) setTemplates(tplRes.data.items);
    if (resumeRes.data?.items) {
      setResumes(resumeRes.data.items);
      if (resumeRes.data.items.length > 0) {
        setSetup((prev) =>
          prev.resume_id ? prev : { ...prev, resume_id: String(resumeRes.data!.items[0].id) },
        );
      }
    }
    if (allRes.data?.items) {
      setActiveSessions(allRes.data.items.filter((s) => s.status === "active"));
      setAllSessions(allRes.data.items);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([
      callApi<Record<string, Usage>>("usage", "GET"),
      callApi<{ items: ResumeSummary[] }>("resumes", "GET"),
      callApi<{ items: SessionSummaryItem[] }>("interviews?limit=50", "GET"),
      callApi<{ items: InterviewTemplateItem[] }>("interviews/templates", "GET"),
    ]).then(([usageRes, resumeRes, allRes, tplRes]) => {
      if (!active) return;
      if (usageRes.data) setUsage(usageRes.data.INTERVIEW_COACH ?? null);
      if (tplRes.data?.items) setTemplates(tplRes.data.items);
      if (resumeRes.data?.items) {
        setResumes(resumeRes.data.items);
        if (resumeRes.data.items.length > 0) {
          setSetup((prev) =>
            prev.resume_id ? prev : { ...prev, resume_id: String(resumeRes.data!.items[0].id) },
          );
        }
      }
      if (allRes.data?.items) {
        setActiveSessions(allRes.data.items.filter((s) => s.status === "active"));
        setAllSessions(allRes.data.items);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Auto-scroll conversational stream on new turns
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [dialogue.length, state]);

  const stopMic = useCallback(() => {
    wantListeningRef.current = false;
    if (micTimeoutRef.current) {
      clearTimeout(micTimeoutRef.current);
      micTimeoutRef.current = null;
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore if already stopped
    }
    recognitionRef.current = null;
    setListening(false);
  }, []);

  useEffect(() => () => stopMic(), [stopMic]);

  // Pause/unpause interview cleanly if camera absence freezes the display
  const handleProctorStateChange = useCallback(
    (next: CameraProctorState) => {
      setProctorState(next);
      if (next.isFrozen) {
        stopMic();
        if (sessionId && !paused && !report && !autoPausedByFreezeRef.current) {
          autoPausedByFreezeRef.current = true;
          void callApi<{ session?: { paused?: boolean; active_seconds?: number } }>(
            `interviews/${sessionId}/pause`,
            "POST",
          ).then((res) => {
            if (res.ok && res.data?.session) {
              setPaused(Boolean(res.data.session.paused));
              if (typeof res.data.session.active_seconds === "number") {
                setActiveSeconds(res.data.session.active_seconds);
              }
              setState("idle");
            }
          });
        }
      } else if (autoPausedByFreezeRef.current && sessionId && paused && !report) {
        autoPausedByFreezeRef.current = false;
        void callApi<{ session?: { paused?: boolean; active_seconds?: number } }>(
          `interviews/${sessionId}/resume`,
          "POST",
        ).then((res) => {
          if (res.ok && res.data?.session) {
            setPaused(Boolean(res.data.session.paused));
            setState("waiting");
          }
        });
      }
    },
    [paused, report, sessionId, stopMic],
  );

  const disableCameraAndUnfreeze = useCallback(() => {
    setCameraEnabled(false);
    setProctorState({
      presenceStatus: "off",
      faceCount: 0,
      multiPersonDetected: false,
      multiPersonWarnings: 0,
      positionScore: 0,
      movementLabel: "N/A",
      engineLabel: "MediaPipe AI",
      brightnessLabel: "N/A",
      isFrozen: false,
      errorMessage: null,
    });
    if (autoPausedByFreezeRef.current && sessionId && !report) {
      autoPausedByFreezeRef.current = false;
      void callApi<{ session?: { paused?: boolean; active_seconds?: number } }>(
        `interviews/${sessionId}/resume`,
        "POST",
      ).then((res) => {
        if (res.ok && res.data?.session) {
          setPaused(Boolean(res.data.session.paused));
          setState("waiting");
        }
      });
    }
  }, [report, sessionId]);

  // Heartbeat while active and unfrozen
  useEffect(() => {
    if (!sessionId || paused || report || proctorState.isFrozen) return;
    const timer = setInterval(() => {
      void callApi<{ session?: { active_seconds?: number; paused?: boolean }; usage?: Usage }>(
        `interviews/${sessionId}/heartbeat`,
        "POST",
      ).then((res) => {
        if (res.ok && res.data) {
          if (typeof res.data.session?.active_seconds === "number") {
            setActiveSeconds(res.data.session.active_seconds);
          }
          if (res.data.usage) setUsage(res.data.usage);
        }
      });
    }, 45_000);
    return () => clearInterval(timer);
  }, [paused, proctorState.isFrozen, report, sessionId]);

  const uploadResumeInline = async (file: File) => {
    setUploadingResume(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("company", setup.company || "General");
      form.append("role", setup.job_role || "Software Engineer");
      const response = await fetch("/api/user/proxy/interviews/analyse-resume", {
        method: "POST",
        body: form,
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast({
          tone: "error",
          title: "Could not read resume",
          description:
            (body as { error?: { message?: string } })?.error?.message ?? "Use PDF or DOCX.",
        });
        return;
      }
      const parsed = body as {
        resume_id: number;
        filename: string;
        resume_data?: {
          name?: string;
          summary?: string;
          skills?: string[];
          projects?: unknown[];
        };
      };
      const created: ResumeSummary = {
        id: parsed.resume_id,
        title: parsed.filename || file.name.replace(/\.[^.]+$/, ""),
        target_role: setup.job_role || null,
      };
      setResumes((prev) => [created, ...prev]);
      setSetup((prev) => ({
        ...prev,
        resume_id: String(created.id),
      }));
      setResumeInsights({
        name: parsed.resume_data?.name,
        summary: parsed.resume_data?.summary,
        skills: parsed.resume_data?.skills,
        projectsCount: parsed.resume_data?.projects?.length ?? 0,
      });
      toast({
        tone: "success",
        title: "Resume analysed & ready",
        description: parsed.resume_data?.skills?.length
          ? `Detected ${parsed.resume_data.skills.slice(0, 4).join(", ")}`
          : undefined,
      });
    } finally {
      setUploadingResume(false);
    }
  };

  const recoverSession = async (id: number) => {
    setBusy(true);
    setError(null);
    setActiveTab("studio");
    const r = await callApi<{
      session: {
        id: number;
        status?: string;
        question_sources?: QuestionSourceItem[];
        active_seconds?: number;
        paused?: boolean;
      };
      turns: TurnHistoryItem[];
      report: ReportData | null;
    }>(`interviews/${id}`, "GET");
    setBusy(false);
    if (!r.ok || !r.data) {
      setError(r.message || "Could not recover session.");
      return;
    }
    setHistory(r.data.turns ?? []);
    setQuestionSources(r.data.session.question_sources ?? []);
    setPaused(Boolean(r.data.session.paused));
    setActiveSeconds(Number(r.data.session.active_seconds ?? 0));
    const openTurn = r.data.turns.find((t) => t.answer === null) ?? null;
    setSessionId(r.data.session.id);
    if (r.data.report) {
      setReport(r.data.report);
      setQuestion(null);
      setShowTranscript(true);
      setState("success");
      return;
    }
    if (openTurn) {
      setQuestion({
        seq: openTurn.seq,
        question: openTurn.question,
        category: openTurn.category || undefined,
      });
      const restored =
        openTurn.dialogue && openTurn.dialogue.length > 0
          ? openTurn.dialogue
          : [{ role: "interviewer", text: openTurn.question }];
      setDialogue(restored);
      setSpokenText(restored[restored.length - 1]?.text || openTurn.question);
      setTurnProgress({
        turnCount: openTurn.turn_count ?? 0,
        maxTurns: 4,
        lastIntent: openTurn.last_intent ?? null,
        praisedConcept: null,
      });
      setState("waiting");
    }
    toast({ tone: "success", title: "Session restored" });
  };

  const start = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setEvaluation(null);
    setReport(null);
    setHistory([]);
    setHintModal(null);
    if (setup.enable_camera_on_start) {
      setCameraEnabled(true);
    }

    const payload = {
      job_role: setup.job_role.trim(),
      company: setup.company.trim() || undefined,
      experience_level: setup.experience_level,
      difficulty: setup.difficulty,
      duration_minutes: setup.duration_minutes,
      interview_mode: setup.interview_mode,
      resume_id: setup.resume_id ? Number(setup.resume_id) : undefined,
      template_id: setup.template_id ? Number(setup.template_id) : undefined,
      job_description: setup.job_description.trim() || undefined,
      include_welcome: true,
    };
    const r = await callApi<{
      session: { id: number; question_sources?: QuestionSourceItem[] };
      greeting?: string;
      awaiting_welcome?: boolean;
      scraped_sources_count?: number;
      question: Question;
      usage: Usage;
    }>("interviews", "POST", payload);
    setBusy(false);
    if (!r.ok || !r.data) {
      setState("error");
      return setError(r.message || "Could not start the interview.");
    }
    setSessionId(r.data.session.id);
    setQuestionSources(r.data.session.question_sources ?? []);
    const qText = r.data.greeting || r.data.question.question;
    setHistory([
      {
        seq: r.data.question.seq,
        question: qText,
        answer: null,
        score: null,
        dialogue: [{ role: "interviewer", intent: "welcome_greeting", text: qText }],
        turn_count: 0,
      },
    ]);
    setQuestion(r.data.question);
    setDialogue([
      {
        role: "interviewer",
        intent: r.data.awaiting_welcome ? "welcome_greeting" : undefined,
        text: qText,
        at: new Date().toISOString(),
      },
    ]);
    setSpokenText(qText);
    setTurnProgress({ turnCount: 0, maxTurns: 4, lastIntent: null, praisedConcept: null });
    setUsage(r.data.usage);
    setPaused(false);
    setActiveSeconds(0);
    setState("speaking");
    setSpeakTrigger((n) => n + 1);
    void loadBootstrap();
  };

  const togglePause = async () => {
    if (!sessionId || busy) return;
    stopMic();
    autoPausedByFreezeRef.current = false;
    const action = paused ? "resume" : "pause";
    const r = await callApi<{ session?: { active_seconds?: number; paused?: boolean } }>(
      `interviews/${sessionId}/${action}`,
      "POST",
    );
    if (r.ok && r.data?.session) {
      setPaused(Boolean(r.data.session.paused));
      if (typeof r.data.session.active_seconds === "number") {
        setActiveSeconds(r.data.session.active_seconds);
      }
      setState(r.data.session.paused ? "idle" : "waiting");
    }
  };

  const requestHint = async () => {
    if (!sessionId || hintBusy || busy) return;
    setHintBusy(true);
    setError(null);
    const r = await callApi<HintData & { dialogue?: DialogueEntry[] }>(
      `interviews/${sessionId}/hint`,
      "POST",
    );
    setHintBusy(false);
    if (!r.ok || !r.data) {
      return setError(r.message || "Could not fetch a hint right now.");
    }
    setHintModal(r.data);
    if (r.data.dialogue?.length) {
      setDialogue(r.data.dialogue);
    }
  };

  const sendMessage = async (textOverride?: string) => {
    const outgoing = (textOverride ?? answer).trim();
    if (!sessionId || !outgoing || busy || paused || proctorState.isFrozen) return;
    stopMic();
    setBusy(true);
    setError(null);
    setHintModal(null);
    setState("thinking");

    if (conversationalMode) {
      const r = await callApi<{
        turn: {
          seq: number;
          turn_count: number;
          max_turns: number;
          interviewer_reply: string;
          intent: string;
          hint: string | null;
          praised_concept: string | null;
          should_advance: boolean;
          dialogue: DialogueEntry[];
        };
        evaluation: Evaluation | null;
        active_question?: Question | null;
        next_question: Question | null;
        usage: Usage;
      }>(`interviews/${sessionId}/converse`, "POST", { message: outgoing });
      setBusy(false);
      if (!r.ok || !r.data) {
        setState("error");
        return setError(r.message || "Could not process your response.");
      }

      const data = r.data;
      setUsage(data.usage);
      setPaused(false);
      if (!textOverride) setAnswer("");

      if (data.active_question) {
        setQuestion(data.active_question);
      }

      if (!data.turn.should_advance) {
        setDialogue(data.turn.dialogue);
        setTurnProgress({
          turnCount: data.turn.turn_count,
          maxTurns: data.turn.max_turns,
          lastIntent: data.turn.intent,
          praisedConcept: data.turn.praised_concept,
        });
        setHistory((prev) =>
          prev.map((item) =>
            item.seq === (data.active_question?.seq ?? question?.seq)
              ? {
                ...item,
                question: data.active_question?.question ?? item.question,
                category: data.active_question?.category ?? item.category,
                dialogue: data.turn.dialogue,
                turn_count: data.turn.turn_count,
              }
              : item,
          ),
        );
        setSpokenText(data.turn.interviewer_reply);
        setState("speaking");
        setSpeakTrigger((n) => n + 1);
        return;
      }

      if (data.evaluation) setEvaluation(data.evaluation);
      setHistory((prev) => {
        const updated = prev.map((item) =>
          item.seq === question?.seq
            ? {
              ...item,
              answer: outgoing,
              score: data.evaluation?.score ?? item.score,
              dialogue: data.turn.dialogue,
              turn_count: data.turn.turn_count,
            }
            : item,
        );
        if (data.next_question) {
          return [
            ...updated,
            {
              seq: data.next_question.seq,
              question: data.next_question.question,
              answer: null,
              score: null,
              dialogue: [{ role: "interviewer", text: data.next_question.question }],
              turn_count: 0,
            },
          ];
        }
        return updated;
      });
      setQuestion(data.next_question);
      if (data.next_question) {
        setDialogue([{ role: "interviewer", text: data.next_question.question }]);
        setSpokenText(`${data.turn.interviewer_reply} ${data.next_question.question}`);
        setTurnProgress({ turnCount: 0, maxTurns: 4, lastIntent: null, praisedConcept: null });
        setState("speaking");
        setSpeakTrigger((n) => n + 1);
      } else {
        setDialogue(data.turn.dialogue);
        setSpokenText(data.turn.interviewer_reply);
        setState("waiting");
      }
      return;
    }

    const r = await callApi<{
      evaluation: Evaluation;
      next_question: Question | null;
      usage: Usage;
    }>(`interviews/${sessionId}/answer`, "POST", { answer: outgoing });
    setBusy(false);
    if (!r.ok || !r.data) {
      setState("error");
      return setError(r.message || "Could not submit the answer.");
    }
    setEvaluation(r.data.evaluation);
    setUsage(r.data.usage);
    setPaused(false);
    setHistory((prev) => {
      const updated = prev.map((item) =>
        item.seq === question?.seq
          ? { ...item, answer: outgoing, score: r.data!.evaluation.score }
          : item,
      );
      if (r.data!.next_question) {
        return [
          ...updated,
          {
            seq: r.data!.next_question.seq,
            question: r.data!.next_question.question,
            answer: null,
            score: null,
          },
        ];
      }
      return updated;
    });
    if (!textOverride) setAnswer("");
    setQuestion(r.data.next_question);
    if (r.data.next_question) {
      setDialogue([{ role: "interviewer", text: r.data.next_question.question }]);
      setSpokenText(r.data.next_question.question);
    }
    setState(r.data.next_question ? "speaking" : "waiting");
    if (r.data.next_question) setSpeakTrigger((n) => n + 1);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    void sendMessage();
  };

  const finish = async () => {
    if (!sessionId || busy) return;
    stopMic();
    if (cameraEnabled) {
      disableCameraAndUnfreeze();
    }
    setBusy(true);
    setError(null);
    const r = await callApi<{ report: ReportData; usage: Usage }>(
      `interviews/${sessionId}/finish`,
      "POST",
    );
    setBusy(false);
    if (!r.ok || !r.data) return setError(r.message || "Could not finish the interview.");
    setReport(r.data.report);
    setUsage(r.data.usage);
    setQuestion(null);
    setState("success");
    void loadBootstrap();
  };

  const toggleMic = useCallback(async () => {
    if (proctorState.isFrozen) return;
    if (listening) {
      stopMic();
      setState("waiting");
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Recognition) {
      setMicNote("Voice recognition is not supported in this browser — type your response below.");
      return;
    }

    // Stop AI interviewer voice so speaker output does not bleed into the mic.
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        stream.getTracks().forEach((t) => t.stop());
      } catch {
        setMicNote("Microphone permission denied. Allow mic access or type your response.");
        return;
      }
    }

    setMicNote(null);
    baseAnswerRef.current = answer.trim();
    finalTranscriptRef.current = "";
    wantListeningRef.current = true;

    const startRecognition = () => {
      const recognition = new Recognition();
      recognition.lang = "en-IN";
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 3;

      recognition.onresult = (event) => {
        const startIdx = typeof event.resultIndex === "number" ? event.resultIndex : 0;
        let interimText = "";

        for (let i = startIdx; i < event.results.length; i += 1) {
          const result = event.results[i];
          if (!result || result.length === 0) continue;

          if (result.isFinal) {
            // Pick highest-confidence alternative when available
            let bestAlt = result[0];
            for (let a = 1; a < result.length; a += 1) {
              const alt = result[a];
              if (
                alt &&
                typeof alt.confidence === "number" &&
                alt.confidence > (bestAlt?.confidence ?? -1)
              ) {
                bestAlt = alt;
              }
            }
            const chunk = (bestAlt?.transcript || "").trim();
            if (chunk) {
              const prev = finalTranscriptRef.current;
              if (!prev.toLowerCase().endsWith(chunk.toLowerCase())) {
                finalTranscriptRef.current = prev ? `${prev} ${chunk}` : chunk;
              }
            }
          } else {
            const draft = (result[0]?.transcript || "").trim();
            if (draft) {
              interimText = interimText ? `${interimText} ${draft}` : draft;
            }
          }
        }

        const combined = [
          baseAnswerRef.current,
          finalTranscriptRef.current,
          interimText,
        ]
          .filter(Boolean)
          .join(" ")
          .replace(/\s+/g, " ")
          .trim();
        setAnswer(combined);
      };

      recognition.onend = () => {
        // Browsers often auto-stop SpeechRecognition on brief pauses; seamlessly
        // restart while the user still has the mic active so full sentences aren't lost.
        if (wantListeningRef.current) {
          try {
            startRecognition();
            return;
          } catch {
            // Fall through to clean stop if restart fails
          }
        }
        wantListeningRef.current = false;
        recognitionRef.current = null;
        setListening(false);
        if (micTimeoutRef.current) clearTimeout(micTimeoutRef.current);
      };

      recognition.onerror = (ev) => {
        const err = ev.error || "";
        // Ignore transient silence/abort notifications when auto-restarting
        if ((err === "no-speech" || err === "aborted") && wantListeningRef.current) {
          return;
        }
        wantListeningRef.current = false;
        recognitionRef.current = null;
        setListening(false);
        setMicNote(
          err === "not-allowed" || err === "service-not-allowed"
            ? "Microphone permission was blocked."
            : `Speech recognition stopped (${err || "error"}). Keep typing below.`,
        );
      };

      recognition.start();
      recognitionRef.current = recognition;
    };

    try {
      startRecognition();
      setListening(true);
      setState("listening");

      if (micTimeoutRef.current) clearTimeout(micTimeoutRef.current);
      micTimeoutRef.current = setTimeout(() => {
        wantListeningRef.current = false;
        try {
          recognitionRef.current?.stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
        setListening(false);
        setMicNote("Microphone paused after 2 minutes. Click mic again to continue speaking.");
      }, 120_000);
    } catch {
      wantListeningRef.current = false;
      setListening(false);
      setMicNote("Could not start microphone. Please check browser permissions.");
    }
  }, [answer, listening, proctorState.isFrozen, stopMic]);

  // Derived real analytics metrics from sessions list
  const completedSessions = useMemo(
    () => allSessions.filter((s) => s.status === "completed"),
    [allSessions],
  );
  const scoredSessions = useMemo(
    () => completedSessions.filter((s) => typeof s.overall_score === "number"),
    [completedSessions],
  );
  const avgScore = useMemo(() => {
    if (scoredSessions.length === 0) return null;
    const sum = scoredSessions.reduce((acc, s) => acc + Number(s.overall_score ?? 0), 0);
    return Math.round(sum / scoredSessions.length);
  }, [scoredSessions]);

  const filteredSessions = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return allSessions.filter((s) => {
      if (historyStatus !== "all" && s.status !== historyStatus) return false;
      if (!q) return true;
      return `${s.job_role} ${s.company ?? ""}`.toLowerCase().includes(q);
    });
  }, [allSessions, historySearch, historyStatus]);

  return (
    <div className="relative space-y-6">
      {/* Display Freeze Overlay whenever camera is active & user is absent */}
      {proctorState.isFrozen ? (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Interview display frozen"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
        >
          <div className="w-full max-w-md rounded-2xl border-2 border-red-500/70 bg-[var(--ui-surface)] p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-red-500/15 text-red-500">
              <Lock size={28} />
            </div>
            <Badge tone="danger">Proctor Display Freeze Active</Badge>
            <h2 className="mt-3 text-lg font-bold text-[var(--ui-text)]">
              Candidate Not Detected on Camera
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ui-text-muted)]">
              Your interview workspace is frozen because no person was detected in front of your webcam
              {proctorState.brightnessLabel === "Dark"
                ? " (camera feed is dark or covered)"
                : ""}
              . {sessionId ? "Your active billing timer has been automatically paused." : ""}
            </p>
            <div className="mt-4 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-3 text-left text-[11px] text-[var(--ui-text-muted)]">
              <p>• Step back in front of your camera to automatically unfreeze and continue.</p>
              <p className="mt-1">
                • Or turn off your camera below if you want to continue in camera-free mode.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="danger"
                onClick={disableCameraAndUnfreeze}
              >
                <CameraOff size={14} /> Turn Camera Off &amp; Unfreeze
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <AiStatusNotice />

      {portal === "admin" ? (
        <Alert tone="info" title="Admin Unlimited Interview Studio · Exact Student Experience">
          <span className="flex items-center gap-2 text-xs">
            <ShieldCheck size={14} />
            Running live AI Interview Coach with server-authoritative unlimited minutes, templates, and
            camera proctoring. Zero student quota is deducted.
          </span>
        </Alert>
      ) : null}

      {/* Studio Header & Navigation Bar */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            href={portal === "admin" ? "/admin" : "/dashboard"}
            className="text-xs font-medium text-[var(--ui-brand)] hover:underline"
          >
            ← {portal === "admin" ? "Admin Control Center" : "Student Dashboard"}
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
              AI Interview Coach Studio
            </h1>
            <Badge tone="brand">Conversational Mode</Badge>
            {cameraEnabled ? (
              <Badge tone={proctorState.isFrozen ? "danger" : "success"}>
                {proctorState.isFrozen ? "Frozen · No User" : "Camera Active"}
              </Badge>
            ) : (
              <Badge tone="neutral">Camera Off</Badge>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[var(--ui-text-muted)]">
            Interactive multi-turn technical interviewer with live 3D presence, voice dialogue, and
            optional webcam anti-absence proctoring.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={cameraEnabled ? "secondary" : "primary"}
            onClick={() => setCameraEnabled((v) => !v)}
          >
            {cameraEnabled ? <CameraOff size={14} /> : <Camera size={14} />}
            {cameraEnabled ? "Turn Camera Off" : "Enable Camera Proctor"}
          </Button>
          {usage ? (
            <Badge
              tone={
                usage.is_admin_unlimited || usage.is_free_mode
                  ? "success"
                  : usage.status === "inactive"
                    ? "neutral"
                    : "info"
              }
            >
              {usage.is_admin_unlimited
                ? "Admin Unlimited · 0 deductions"
                : usage.is_free_mode
                  ? "Free Access Active · ∞"
                  : `${usage.plan || usage.status} · ${usage.minutes_remaining ?? "∞"} min left`}
            </Badge>
          ) : null}
        </div>
      </header>

      {/* 4 KPI Dashboard Cards */}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Interview Balance"
          value={
            usage?.is_admin_unlimited || usage?.is_free_mode
              ? "Unlimited"
              : usage?.minutes_remaining === null || usage?.minutes_remaining === undefined
                ? "—"
                : `${usage.minutes_remaining} min`
          }
          hint={
            usage?.is_admin_unlimited
              ? "Platform admin unlimited access"
              : usage?.minutes_limit && usage.minutes_limit > 0
                ? `${usage?.plan ?? "No active plan"} · ${usage.minutes_limit} min limit`
                : `${usage?.plan ?? "No active plan"}`
          }
          icon={<Clock size={16} />}
        />
        <StatCard
          label="Completed Interviews"
          value={completedSessions.length}
          hint={`${activeSessions.length} unfinished · ${allSessions.length} total sessions`}
          icon={<CheckCircle2 size={16} />}
        />
        <StatCard
          label="Average Score"
          value={avgScore !== null ? `${avgScore}/100` : "—"}
          hint={
            scoredSessions.length > 0
              ? `Across ${scoredSessions.length} evaluated session(s)`
              : "Complete an interview to benchmark"
          }
          icon={<Award size={16} />}
        />
        <StatCard
          label="Camera &amp; Position Score"
          value={
            !cameraEnabled
              ? "Camera Off"
              : proctorState.isFrozen
                ? "Frozen"
                : proctorState.multiPersonDetected
                  ? `${proctorState.faceCount} Faces!`
                  : proctorState.presenceStatus === "present"
                    ? `${proctorState.positionScore}/100`
                    : "Scanning"
          }
          hint={
            cameraEnabled
              ? proctorState.multiPersonDetected
                ? `Warning: multiple people detected (${proctorState.multiPersonWarnings} alert)`
                : `${proctorState.movementLabel} · ${proctorState.engineLabel}`
              : "Click Enable Camera Proctor anytime"
          }
          icon={cameraEnabled ? <Camera size={16} /> : <CameraOff size={16} />}
        />
      </section>

      {/* Studio Workspace Tabs */}
      <nav className="flex flex-wrap items-center gap-1.5 border-b border-[var(--ui-border)] pb-2">
        {(
          [
            { key: "studio", label: sessionId ? "Live Interview Room" : "Interview Studio", icon: Bot },
            { key: "analytics", label: `Analytics & History (${allSessions.length})`, icon: BarChart3 },
            { key: "templates", label: `Templates & Tracks (${templates.length})`, icon: Layers },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`inline-flex items-center gap-1.5 rounded-[var(--ui-radius-sm)] px-3 py-1.5 text-xs font-medium transition ${activeTab === t.key
                ? "bg-[var(--ui-brand)] text-white"
                : "text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-muted)] hover:text-[var(--ui-text)]"
                }`}
            >
              <Icon size={13} />
              {t.label}
            </button>
          );
        })}
      </nav>

      {/* VIEW 1: LIVE INTERVIEW STUDIO */}
      {activeTab === "studio" ? (
        <div className="space-y-4">
          {!sessionId && activeSessions.length > 0 ? (
            <Alert tone="info" title="Unfinished interview session found">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  Resume your active session for <strong>{activeSessions[0].job_role}</strong> (
                  {activeSessions[0].question_count} Qs · {activeSessions[0].minutes_billed} min billed).
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void recoverSession(activeSessions[0].id)}
                >
                  <Play size={13} /> Resume session
                </Button>
              </div>
            </Alert>
          ) : null}

          {error ? (
            <Alert tone="danger" title="Interview notice">
              <span>{error}</span>
            </Alert>
          ) : null}

          {cameraEnabled && proctorState.multiPersonDetected ? (
            <Alert tone="danger" title={`Proctoring Warning: ${proctorState.faceCount} People Detected`}>
              <span>
                Only the candidate should appear on camera during an interview. Please ensure no one
                else is inside the camera frame ({proctorState.multiPersonWarnings} multi-person alert
                recorded).
              </span>
            </Alert>
          ) : null}

          {tabDetection.showWarning ? (
            <Alert tone="warning" title={`Tab switch detected (${tabDetection.tabSwitchCount})`}>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  Stay on this interview studio tab during your session
                  {tabDetection.lastSwitchTime ? ` (last switched at ${tabDetection.lastSwitchTime})` : ""}.
                </span>
                <button
                  type="button"
                  onClick={tabDetection.dismissWarning}
                  className="font-semibold underline"
                >
                  Dismiss
                </button>
              </div>
            </Alert>
          ) : null}

          {!sessionId && !report ? (
            <div className="mx-auto max-w-3xl">
              {setupStep === "intro" ? (
                <Card className="overflow-hidden border border-[var(--ui-border)] bg-[var(--ui-surface)] p-6 text-center sm:p-10">
                  <div className="mx-auto max-w-md">
                    <div className="mx-auto mb-6 overflow-hidden rounded-2xl bg-[#FFFFFF] p-4">
                      <img
                        src="/images/interview-welcome.jpg"
                        alt="AI Mock Interview conversation illustration"
                        className="mx-auto h-52 w-auto object-contain sm:h-60"
                      />
                    </div>
                    <h2 className="text-xl font-bold tracking-tight text-[var(--ui-text)] sm:text-2xl">
                      Ready for your AI Mock Interview?
                    </h2>
                    <p className="mt-2 text-sm text-[var(--ui-text-muted)]">
                      Upload your resume, choose your target role &amp; company, and practice an
                      adaptive conversation tailored to your answers.
                    </p>
                    <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
                      <button
                        type="button"
                        onClick={() => setSetupStep("resume")}
                        className="inline-flex min-w-[140px] cursor-pointer items-center justify-center rounded-full bg-[#4B8BA5] px-8 py-2.5 text-sm font-semibold text-[#FFFFFF] shadow-sm transition hover:bg-[#3A758D]"
                      >
                        Yes, let&apos;s start
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab("analytics")}
                        className="inline-flex min-w-[140px] cursor-pointer items-center justify-center rounded-full bg-[#E35A53] px-8 py-2.5 text-sm font-semibold text-[#FFFFFF] shadow-sm transition hover:bg-[#CA4841]"
                      >
                        No, view history
                      </button>
                    </div>
                  </div>
                </Card>
              ) : setupStep === "resume" ? (
                <Card className="space-y-5 p-6 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ui-border)] pb-4">
                    <div>
                      <Badge tone="brand">Step 1 of 2 · Gather Information</Badge>
                      <h2 className="mt-2 text-lg font-semibold text-[var(--ui-text)]">
                        Upload your resume
                      </h2>
                      <p className="text-xs text-[var(--ui-text-muted)]">
                        We extract your projects, skills, and background so the interviewer opens on
                        your real work.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSetupStep("intro")}
                      className="text-xs font-medium text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
                    >
                      ← Back
                    </button>
                  </div>

                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--ui-border-strong)] bg-[var(--ui-surface-muted)] px-6 py-8 text-center transition hover:border-[var(--ui-brand)]">
                    <Upload size={26} className="mb-2 text-[var(--ui-brand)]" />
                    <span className="text-sm font-semibold text-[var(--ui-text)]">
                      {uploadingResume
                        ? "Analysing resume..."
                        : "Click to upload PDF or DOCX resume"}
                    </span>
                    <span className="mt-1 text-xs text-[var(--ui-text-muted)]">
                      Max 10 MB · Parsed privately for this interview
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.docx"
                      className="sr-only"
                      disabled={uploadingResume}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void uploadResumeInline(f);
                      }}
                    />
                  </label>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[var(--ui-text-muted)]">
                      Or select a previously uploaded resume
                    </label>
                    <select
                      value={setup.resume_id}
                      onChange={(e) => setSetup({ ...setup, resume_id: e.target.value })}
                      className="h-10 w-full rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-sm text-[var(--ui-text)]"
                    >
                      <option value="">No resume attached (role-based questions)</option>
                      {resumes.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.title} {r.target_role ? `(${r.target_role})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  {resumeInsights ? (
                    <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          Resume information gathered
                          {resumeInsights.name ? ` · ${resumeInsights.name}` : ""}
                        </span>
                        {typeof resumeInsights.projectsCount === "number" ? (
                          <Badge tone="success">{resumeInsights.projectsCount} project(s)</Badge>
                        ) : null}
                      </div>
                      {resumeInsights.summary ? (
                        <p className="line-clamp-2 text-[var(--ui-text-muted)]">
                          {resumeInsights.summary}
                        </p>
                      ) : null}
                      {resumeInsights.skills && resumeInsights.skills.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {resumeInsights.skills.slice(0, 10).map((sk) => (
                            <span
                              key={sk}
                              className="rounded-md border border-[var(--ui-border)] bg-[var(--ui-surface)] px-2 py-0.5 text-[11px] text-[var(--ui-text)]"
                            >
                              {sk}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ui-border)] pt-4">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        setSetup((prev) => ({ ...prev, resume_id: "" }));
                        setSetupStep("setup");
                      }}
                    >
                      Skip without resume
                    </Button>
                    <Button type="button" onClick={() => setSetupStep("setup")}>
                      Continue to Role Setup →
                    </Button>
                  </div>
                </Card>
              ) : (
                <Card className="space-y-4 p-6 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ui-border)] pb-4">
                    <div>
                      <Badge tone="brand">Step 2 of 2 · Interview Details</Badge>
                      <h2 className="mt-2 text-lg font-semibold text-[var(--ui-text)]">
                        Configure Target Role &amp; Company
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSetupStep("resume")}
                      className="text-xs font-medium text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
                    >
                      ← Back to Resume
                    </button>
                  </div>

                  <form onSubmit={start} className="space-y-4">
                    {templates.length > 0 ? (
                      <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-3">
                        <label className="text-xs font-semibold text-[var(--ui-text)]">
                          Interview Template Pack (Optional)
                        </label>
                        <select
                          value={setup.template_id}
                          onChange={(e) => {
                            const tid = e.target.value;
                            const picked = templates.find((t) => String(t.id) === tid);
                            setSetup((prev) => ({
                              ...prev,
                              template_id: tid,
                              job_role: picked ? picked.role_title : prev.job_role,
                              difficulty: picked ? picked.difficulty : prev.difficulty,
                            }));
                          }}
                          className="mt-2 h-9 w-full rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-xs text-[var(--ui-text)]"
                        >
                          <option value="">Custom Role Interview</option>
                          {templates.map((t) => (
                            <option key={t.id} value={t.id} disabled={!t.allowed}>
                              {t.title} ({t.difficulty}) —{" "}
                              {t.allowed ? `Unlocked (${t.grant_source})` : "Locked (needs grant)"}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : null}

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[var(--ui-text-muted)]">
                          Target Role
                        </label>
                        <Input
                          value={setup.job_role}
                          onChange={(e) => setSetup({ ...setup, job_role: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[var(--ui-text-muted)]">
                          Target Company (Optional)
                        </label>
                        <Input
                          placeholder="e.g. Microsoft, Databricks, Google"
                          value={setup.company}
                          onChange={(e) => setSetup({ ...setup, company: e.target.value })}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[var(--ui-text-muted)]">
                          Mock Interview Mode
                        </label>
                        <select
                          aria-label="Mock Interview Mode"
                          value={setup.interview_mode}
                          onChange={(e) =>
                            setSetup({ ...setup, interview_mode: e.target.value })
                          }
                          className="h-10 w-full rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-sm text-[var(--ui-text)]"
                        >
                          <option value="full_length">Full-Length Realistic</option>
                          <option value="hr_behavioral">HR &amp; Behavioural</option>
                          <option value="technical">Technical Interview</option>
                          <option value="project_deep_dive">Resume &amp; Project Deep-Dive</option>
                          <option value="company_job">Company &amp; Job-Specific</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[var(--ui-text-muted)]">
                          Experience Level
                        </label>
                        <select
                          aria-label="Experience Level"
                          value={setup.experience_level}
                          onChange={(e) =>
                            setSetup({ ...setup, experience_level: e.target.value })
                          }
                          className="h-10 w-full rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-sm text-[var(--ui-text)]"
                        >
                          {[
                            { value: "student", label: "Student" },
                            { value: "fresher", label: "Fresher" },
                            { value: "junior", label: "Junior" },
                            { value: "mid", label: "Mid-Level" },
                            { value: "senior", label: "Senior" },
                            { value: "lead", label: "Lead" },
                          ].map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[var(--ui-text-muted)]">
                          Difficulty &amp; Target Minutes
                        </label>
                        <div className="flex items-center gap-2">
                          <select
                            aria-label="Difficulty"
                            value={setup.difficulty}
                            onChange={(e) => setSetup({ ...setup, difficulty: e.target.value })}
                            className="h-10 flex-1 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-sm text-[var(--ui-text)]"
                          >
                            {[
                              { value: "easy", label: "Easy" },
                              { value: "medium", label: "Medium" },
                              { value: "hard", label: "Hard" },
                            ].map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <div className="flex items-center gap-1.5">
                            <Input
                              type="number"
                              aria-label="Target Duration in Minutes"
                              min={5}
                              max={120}
                              value={setup.duration_minutes}
                              onChange={(e) =>
                                setSetup({ ...setup, duration_minutes: Number(e.target.value) })
                              }
                              className="w-20"
                            />
                            <span className="text-xs text-[var(--ui-text-muted)]">min</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-[var(--ui-text-muted)]">
                        Job Description / Key Topics (Optional)
                      </label>
                      <Textarea
                        rows={3}
                        placeholder="Paste core requirements or stack (e.g. Microsoft Fabric Lakehouse, PySpark, SQL optimization)…"
                        value={setup.job_description}
                        onChange={(e) => setSetup({ ...setup, job_description: e.target.value })}
                      />
                    </div>

                    <label className="flex items-center gap-2 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-3 py-2 text-xs text-[var(--ui-text)]">
                      <input
                        type="checkbox"
                        checked={setup.enable_camera_on_start}
                        onChange={(e) =>
                          setSetup({ ...setup, enable_camera_on_start: e.target.checked })
                        }
                      />
                      <span>
                        Turn on Candidate Camera Presence Detection on start (freezes screen if
                        absent; you can turn camera off anytime)
                      </span>
                    </label>

                    <Button type="submit" loading={busy} block>
                      <Play size={14} /> Launch Conversational Interview
                    </Button>
                  </form>
                </Card>
              )}
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              {/* LEFT 5 COLS: 3D Interviewer Stage + Candidate Camera Proctor (hidden when viewing Final Report) */}
              {!report ? (
              <div className="space-y-4 lg:col-span-5">
                <Card className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2 w-2 rounded-full ${state === "speaking"
                          ? "bg-emerald-400 animate-ping"
                          : state === "listening"
                            ? "bg-red-500 animate-pulse"
                            : state === "thinking"
                              ? "bg-amber-400 animate-pulse"
                              : "bg-slate-400"
                          }`}
                      />
                      <span className="text-xs font-semibold capitalize text-[var(--ui-text)]">
                        Interviewer · {paused ? "Paused" : state}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setAvatarMode((m) => (m === "2d" ? "3d" : "2d"))}
                        className="inline-flex items-center gap-1 rounded border border-[var(--ui-border)] px-2 py-1 text-[11px] font-medium text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
                      >
                        {avatarMode === "2d" ? "3D Stage" : "2D Studio"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAudioSettings((v) => !v)}
                        className="inline-flex items-center gap-1 rounded border border-[var(--ui-border)] px-2 py-1 text-[11px] text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
                      >
                        <SlidersHorizontal size={11} /> Voice Settings
                      </button>
                    </div>
                  </div>

                  {avatarMode === "2d" ? (
                    <AIAvatar1O
                      isSpeaking={state === "speaking"}
                      isListening={listening || state === "listening"}
                      isAnalyzing={busy || state === "thinking"}
                      company={setup.company || "Nitya CloudTech"}
                      currentQuestionText={question?.question || ""}
                      spokenPrompt={spokenText}
                      partTitle={question?.category || ""}
                      partProgress={question ? `Q${question.seq}` : ""}
                      personaKey={personaKey}
                      onPersonaChange={(next) => {
                        setPersonaKey(next);
                        setVoiceName("");
                        if (!muted && (spokenText || question?.question)) {
                          setState("speaking");
                          setSpeakTrigger((n) => n + 1);
                        }
                      }}
                      onReplay={() => {
                        if (question) setSpokenText(question.question);
                        setState("speaking");
                        setSpeakTrigger((n) => n + 1);
                      }}
                      speakTrigger={speakTrigger}
                      muted={muted}
                      rate={rate}
                      pitch={pitch}
                      voiceName={voiceName || null}
                      onSpeakEnd={() => setState(sessionId ? "waiting" : "idle")}
                      onVoicesLoaded={setVoiceOptions}
                    />
                  ) : (
                    <Interviewer3D
                      text={spokenText || question?.question || ""}
                      speakTrigger={speakTrigger}
                      state={state}
                      muted={muted}
                      rate={rate}
                      pitch={pitch}
                      voiceName={voiceName || null}
                      gender="male"
                      onSpeakEnd={() => setState(sessionId ? "waiting" : "idle")}
                      onVoicesLoaded={setVoiceOptions}
                    />
                  )}

                  {spokenText ? (
                    <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-3 py-2 text-xs leading-relaxed text-[var(--ui-text)]">
                      <span className="mr-1.5 font-semibold text-[var(--ui-brand)]">Interviewer:</span>
                      {spokenText}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => setMuted((v) => !v)}
                    >
                      {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                      {muted ? "Unmute" : "Mute"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={!question || muted}
                      onClick={() => {
                        if (question) setSpokenText(question.question);
                        setState("speaking");
                        setSpeakTrigger((n) => n + 1);
                      }}
                    >
                      <RotateCcw size={14} /> Replay
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => setScratchpadOpen((v) => !v)}
                    >
                      <FileText size={14} /> {scratchpadOpen ? "Hide Scratchpad" : "Scratchpad"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => (cameraEnabled ? disableCameraAndUnfreeze() : setCameraEnabled(true))}
                    >
                      {cameraEnabled ? <CameraOff size={14} /> : <Camera size={14} />}
                      {cameraEnabled ? "Camera Off" : "Enable Camera"}
                    </Button>
                    {sessionId ? (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={busy || proctorState.isFrozen}
                          onClick={() => void togglePause()}
                        >
                          {paused ? <Play size={14} /> : <Pause size={14} />}
                          {paused ? "Resume" : "Pause"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          disabled={busy}
                          onClick={() => void finish()}
                        >
                          End &amp; Report
                        </Button>
                      </>
                    ) : null}
                  </div>

                  {scratchpadOpen ? (
                    <div className="space-y-1.5 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ui-text-subtle)]">
                          Candidate Scratchpad (Private Notes)
                        </span>
                        <button
                          type="button"
                          onClick={() => setScratchpadNotes("")}
                          className="text-[11px] text-[var(--ui-text-muted)] hover:underline"
                        >
                          Clear
                        </button>
                      </div>
                      <Textarea
                        rows={4}
                        placeholder="Jot down pseudocode, complexity notes, or STAR points while answering..."
                        value={scratchpadNotes}
                        onChange={(e) => setScratchpadNotes(e.target.value)}
                        className="font-mono text-xs"
                      />
                    </div>
                  ) : null}

                  {showAudioSettings ? (
                    <div className="grid gap-3 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-[var(--ui-text-muted)]">
                          Voice
                        </label>
                        <select
                          value={voiceName}
                          onChange={(e) => setVoiceName(e.target.value)}
                          className="h-8 w-full rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface)] px-2 text-xs text-[var(--ui-text)]"
                        >
                          <option value="">Auto (Default)</option>
                          {voiceOptions.map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-[var(--ui-text-muted)]">
                          Speed ({rate.toFixed(2)}x)
                        </label>
                        <input
                          type="range"
                          min="0.75"
                          max="1.35"
                          step="0.05"
                          value={rate}
                          onChange={(e) => setRate(Number(e.target.value))}
                          className="w-full"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-[var(--ui-text-muted)]">
                          Pitch ({pitch.toFixed(2)})
                        </label>
                        <input
                          type="range"
                          min="0.8"
                          max="1.2"
                          step="0.05"
                          value={pitch}
                          onChange={(e) => setPitch(Number(e.target.value))}
                          className="w-full"
                        />
                      </div>
                    </div>
                  ) : null}
                </Card>
              </div>
              ) : null}

              {/* Circular Camera Shortcut + Expandable Square Proctoring Card */}
              {cameraEnabled ? (
                <>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      shortcutDidDragRef.current = false;
                      shortcutStartRef.current = { x: e.clientX, y: e.clientY };
                      startCameraDragMouse(e);
                    }}
                    onTouchStart={startCameraDragTouch}
                    onClick={() => {
                      if (shortcutDidDragRef.current) return;
                      setCameraPipMinimized((prev) => !prev);
                    }}
                    style={{ left: `${cameraPos.x}px`, top: `${cameraPos.y}px` }}
                    className={`fixed z-50 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-[#FFFFFF]/15 bg-[#1B1C22] text-[#FFFFFF] shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition hover:scale-105 hover:border-emerald-400/60 ${!cameraPipMinimized ? "ring-2 ring-emerald-400/50" : ""
                      }`}
                    title={
                      cameraPipMinimized
                        ? "Click to show camera (or drag to move)"
                        : "Click to hide camera (or drag to move)"
                    }
                  >
                    <Camera size={20} className="text-[#F8FAFC]" />
                    <span
                      className={`absolute right-1 top-1 h-2.5 w-2.5 rounded-full border-2 border-[#1B1C22] ${proctorState.multiPersonDetected || proctorState.isFrozen
                        ? "bg-red-500"
                        : "bg-emerald-400"
                        }`}
                    />
                  </button>
                  <div
                    style={
                      cameraPipMinimized
                        ? undefined
                        : {
                          left: `${typeof window !== "undefined" &&
                            cameraPos.x + 60 + cameraWidth <= window.innerWidth - 12
                            ? cameraPos.x + 60
                            : Math.max(12, cameraPos.x - cameraWidth - 12)
                            }px`,
                          top: `${typeof window !== "undefined"
                            ? Math.min(
                              Math.max(64, cameraPos.y - cameraWidth / 2 + 24),
                              Math.max(64, window.innerHeight - cameraWidth - 12)
                            )
                            : cameraPos.y
                            }px`,
                          width: `${cameraWidth}px`,
                          height: `${cameraWidth}px`,
                        }
                    }
                    className={
                      cameraPipMinimized
                        ? "pointer-events-none fixed bottom-4 right-4 z-30 h-14 w-14 overflow-hidden rounded-full opacity-95 shadow-lg"
                        : `fixed z-40 flex max-w-[calc(100vw-24px)] max-h-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border border-[#FFFFFF]/15 bg-[#14151B] shadow-[0_18px_40px_rgba(0,0,0,0.5)] ${isDraggingCamera ? "ring-2 ring-[var(--ui-brand)] shadow-indigo-500/25" : ""
                        }`
                    }
                  >
                    {/* Edge & Corner Resize Handles (native resize arrows on hover) */}
                    <div
                      onMouseDown={(e) => startCameraResize("left", e)}
                      className="absolute bottom-3 left-0 top-3 z-20 w-2 cursor-ew-resize"
                      title="Drag left edge to resize"
                    />
                    <div
                      onMouseDown={(e) => startCameraResize("right", e)}
                      className="absolute bottom-3 right-0 top-3 z-20 w-2 cursor-ew-resize"
                      title="Drag right edge to resize"
                    />
                    <div
                      onMouseDown={(e) => startCameraResize("bottom", e)}
                      className="absolute bottom-0 left-3 right-3 z-20 h-2 cursor-ns-resize"
                      title="Drag bottom edge to resize"
                    />
                    <div
                      onMouseDown={(e) => startCameraResize("top-left", e)}
                      className="absolute left-0 top-0 z-30 h-3 w-3 cursor-nwse-resize"
                      title="Drag corner to resize"
                    />
                    <div
                      onMouseDown={(e) => startCameraResize("top-right", e)}
                      className="absolute right-0 top-0 z-30 h-3 w-3 cursor-nesw-resize"
                      title="Drag corner to resize"
                    />
                    <div
                      onMouseDown={(e) => startCameraResize("bottom-left", e)}
                      className="absolute bottom-0 left-0 z-30 h-4 w-4 cursor-nesw-resize"
                      title="Drag corner to resize"
                    />
                    <div
                      onMouseDown={(e) => startCameraResize("bottom-right", e)}
                      className="absolute bottom-0 right-0 z-30 flex h-4 w-4 cursor-nwse-resize items-end justify-end p-0.5 text-[var(--ui-text-subtle)]"
                      title="Drag corner to resize"
                    >
                      <span className="h-2 w-2 border-b-2 border-r-2 border-current opacity-70" />
                    </div>

                    <div
                      onMouseDown={startCameraDragMouse}
                      onTouchStart={startCameraDragTouch}
                      className={`flex select-none items-center justify-between border-b border-[var(--ui-border)] bg-[#1B1B1E] px-3 py-1.5 text-[11px] font-semibold text-[#FFFFFF] ${isDraggingCamera ? "cursor-grabbing" : "cursor-grab"
                        }`}
                      title="Drag anywhere to move camera panel · Drag edges/corners to resize"
                    >
                      <span className="flex items-center gap-1.5">
                        <GripHorizontal size={13} className="text-cyan-400" />
                        Camera ({cameraWidth}px)
                      </span>
                      <div className="flex items-center gap-1" onMouseDown={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => setCameraPipMinimized(true)}
                          className="rounded p-1 text-[#CBD5E1] hover:bg-[#FFFFFF]/15 hover:text-[#FFFFFF]"
                          title="Minimize Camera Panel"
                        >
                          <Minimize2 size={12} />
                        </button>
                      </div>
                    </div>
                    <div className="min-h-0 flex-1">
                      <CameraProctorMonitor
                        pipSquare
                        cameraEnabled={cameraEnabled}
                        onToggleCamera={(next) =>
                          next ? setCameraEnabled(true) : disableCameraAndUnfreeze()
                        }
                        freezeGuardEnabled={freezeGuardEnabled}
                        onToggleFreezeGuard={setFreezeGuardEnabled}
                        onStateChange={handleProctorStateChange}
                      />
                    </div>
                  </div>
                </>
              ) : null}

              {/* RIGHT COLS: Conversational Chat Room / Final Report */}
              <div className={report ? "space-y-4 lg:col-span-12" : "space-y-4 lg:col-span-7"}>
                {/* Conversational Chat Studio when a question is active */}
                {question && !report ? (
                  <Card padded={false} className="overflow-hidden">
                    {/* Sticky Question Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="brand">
                          Q{question.seq} · {question.category || "technical"}
                        </Badge>
                        {conversationalMode && turnProgress ? (
                          <div className="flex items-center gap-1" title="Conversational follow-up turns">
                            {Array.from({ length: turnProgress.maxTurns }).map((_, i) => (
                              <span
                                key={i}
                                className={`h-1.5 w-4 rounded-full ${i < turnProgress.turnCount
                                  ? "bg-[var(--ui-brand)]"
                                  : "bg-[var(--ui-border-strong)]"
                                  }`}
                              />
                            ))}
                            <span className="ml-1 text-[11px] text-[var(--ui-text-muted)]">
                              Turn {turnProgress.turnCount}/{turnProgress.maxTurns}
                            </span>
                          </div>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2">
                        {activeSeconds > 0 ? (
                          <Badge tone={paused ? "warning" : "neutral"}>
                            {Math.floor(activeSeconds / 60)}m {activeSeconds % 60}s
                            {paused ? " · Paused" : ""}
                          </Badge>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => setConversationalMode((v) => !v)}
                          className="rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 py-1 text-[11px] font-medium text-[var(--ui-text)]"
                        >
                          {conversationalMode ? "Multi-Turn Chat" : "Direct Eval"}
                        </button>
                      </div>
                    </div>

                    {/* Scrollable Two-Way Conversation Stream */}
                    <div
                      ref={chatScrollRef}
                      className="max-h-[400px] min-h-[240px] space-y-3 overflow-y-auto bg-[var(--ui-bg)] p-4"
                    >
                      {dialogue.map((entry, idx) => {
                        const isInterviewer = entry.role === "interviewer";
                        return (
                          <div
                            key={idx}
                            className={`flex items-start gap-2.5 ${isInterviewer ? "justify-start" : "justify-end"
                              }`}
                          >
                            {isInterviewer ? (
                              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--ui-brand)] text-white shadow-sm">
                                <Bot size={14} />
                              </div>
                            ) : null}

                            <div
                              className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${isInterviewer
                                ? "rounded-tl-sm border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                                : "rounded-tr-sm bg-[var(--ui-brand)] text-white"
                                }`}
                            >
                              <div className="mb-1 flex flex-wrap items-center gap-2 text-[10px] opacity-80">
                                <span className="font-semibold uppercase tracking-wider">
                                  {isInterviewer ? "AI Interviewer" : "You"}
                                </span>
                                {isInterviewer && entry.intent ? (
                                  <span className="rounded bg-[var(--ui-surface-muted)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ui-text-muted)]">
                                    {INTENT_LABELS[entry.intent] ?? entry.intent}
                                  </span>
                                ) : null}
                              </div>
                              <p className="whitespace-pre-wrap">{entry.text}</p>
                            </div>

                            {!isInterviewer ? (
                              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] text-[var(--ui-text)]">
                                <UserIcon size={14} />
                              </div>
                            ) : null}
                          </div>
                        );
                      })}

                      {state === "thinking" ? (
                        <div className="flex items-start gap-2.5">
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--ui-brand)] text-white">
                            <Bot size={14} />
                          </div>
                          <div className="rounded-2xl rounded-tl-sm border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3.5 py-2 text-xs text-[var(--ui-text-muted)]">
                            Thinking and preparing follow-up…
                          </div>
                        </div>
                      ) : null}

                      {turnProgress?.praisedConcept ? (
                        <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-300">
                          <Sparkles size={12} /> Strong point recognized: {turnProgress.praisedConcept}
                        </div>
                      ) : null}
                    </div>

                    {/* Hint Drawer */}
                    {hintModal ? (
                      <div className="mx-4 mt-3 rounded-[var(--ui-radius-sm)] border border-[var(--ui-warning)] bg-[var(--ui-surface-muted)] p-3 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="flex items-center gap-1.5 font-semibold text-[var(--ui-text)]">
                              <Lightbulb size={13} className="text-[var(--ui-warning)]" />
                              {hintModal.hint_title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[var(--ui-text-subtle)]">
                              Mental model: <strong>{hintModal.mental_model}</strong> · No score penalty
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setHintModal(null)}
                            aria-label="Close hint"
                            className="text-[var(--ui-text-subtle)] hover:text-[var(--ui-text)]"
                          >
                            <X size={14} />
                          </button>
                        </div>
                        <p className="mt-1.5 text-[var(--ui-text-muted)]">{hintModal.hint_text}</p>
                        {hintModal.guiding_questions?.length ? (
                          <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[11px] text-[var(--ui-text-muted)]">
                            {hintModal.guiding_questions.map((gq, idx) => (
                              <li key={idx}>{gq}</li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    ) : null}

                    {/* Conversational Composer */}
                    <form
                      onSubmit={submit}
                      className="space-y-2.5 border-t border-[var(--ui-border)] bg-[var(--ui-surface)] p-4"
                    >
                      {conversationalMode ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-medium text-[var(--ui-text-subtle)]">
                            Quick replies:
                          </span>
                          <button
                            type="button"
                            disabled={paused || busy}
                            onClick={() => void requestHint()}
                            className="rounded-full border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-2.5 py-0.5 text-[11px] text-[var(--ui-text)] hover:border-[var(--ui-brand)]"
                          >
                            Need a hint
                          </button>
                          <button
                            type="button"
                            disabled={paused || busy}
                            onClick={() =>
                              void sendMessage("Could you clarify which part I should dive deeper into?")
                            }
                            className="rounded-full border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-2.5 py-0.5 text-[11px] text-[var(--ui-text)] hover:border-[var(--ui-brand)]"
                          >
                            Ask for clarification
                          </button>
                          <button
                            type="button"
                            disabled={paused || busy}
                            onClick={() =>
                              void sendMessage("Let's move to the next question please.")
                            }
                            className="rounded-full border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-2.5 py-0.5 text-[11px] text-[var(--ui-text)] hover:border-[var(--ui-brand)]"
                          >
                            Next topic →
                          </button>
                        </div>
                      ) : null}

                      <Textarea
                        rows={3}
                        value={answer}
                        disabled={paused || proctorState.isFrozen}
                        placeholder={
                          paused
                            ? "Session is paused — click Resume to continue."
                            : "Speak with the microphone or type your response (Ctrl/Cmd + Enter to send)…"
                        }
                        onKeyDown={(e) => {
                          if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                            e.preventDefault();
                            void sendMessage();
                          }
                        }}
                        onChange={(e) => setAnswer(e.target.value)}
                      />
                      {micNote ? <p className="text-xs text-[var(--ui-warning)]">{micNote}</p> : null}

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant={listening ? "danger" : "secondary"}
                            disabled={paused || proctorState.isFrozen}
                            onClick={() => void toggleMic()}
                          >
                            {listening ? <MicOff size={14} /> : <Mic size={14} />}
                            {listening ? "Stop Mic" : "Speak Answer"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            loading={hintBusy}
                            disabled={paused || busy}
                            onClick={() => void requestHint()}
                          >
                            <Lightbulb size={14} /> Hint
                          </Button>
                        </div>

                        <Button
                          type="submit"
                          size="sm"
                          loading={busy}
                          disabled={paused || proctorState.isFrozen || !answer.trim()}
                        >
                          <Send size={13} />{" "}
                          {paused ? "Paused" : conversationalMode ? "Send Reply" : "Submit Answer"}
                        </Button>
                      </div>
                    </form>
                  </Card>
                ) : null}

                {/* Last Answer Evaluation Card */}
                {evaluation ? (
                  <Card>
                    <CardHeader
                      title={`Last Completed Question Score: ${evaluation.score}/100`}
                      actions={
                        evaluation.local_fallback ? (
                          <Badge tone="warning">Demo / Local Mode</Badge>
                        ) : null
                      }
                    />
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-2">
                        <p className="text-[11px] text-[var(--ui-text-subtle)]">Technical</p>
                        <p className="text-sm font-semibold text-[var(--ui-text)]">
                          {evaluation.technical}
                        </p>
                      </div>
                      <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-2">
                        <p className="text-[11px] text-[var(--ui-text-subtle)]">Communication</p>
                        <p className="text-sm font-semibold text-[var(--ui-text)]">
                          {evaluation.communication}
                        </p>
                      </div>
                      <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-2">
                        <p className="text-[11px] text-[var(--ui-text-subtle)]">Clarity</p>
                        <p className="text-sm font-semibold text-[var(--ui-text)]">
                          {evaluation.clarity}
                        </p>
                      </div>
                    </div>
                    {evaluation.strengths?.length ? (
                      <p className="mt-3 text-xs text-[var(--ui-success)]">
                        <CheckCircle2 size={12} className="mr-1 inline" />
                        {evaluation.strengths.join(" · ")}
                      </p>
                    ) : null}
                    {evaluation.improvements?.length ? (
                      <p className="mt-1.5 text-xs text-[var(--ui-warning)]">
                        <AlertCircle size={12} className="mr-1 inline" />
                        {evaluation.improvements.join(" · ")}
                      </p>
                    ) : null}
                    {evaluation.ideal_answer ? (
                      <p className="mt-2 rounded-[var(--ui-radius-sm)] bg-[var(--ui-surface-muted)] p-2.5 text-xs text-[var(--ui-text-muted)]">
                        <strong>Strong answer guide:</strong> {evaluation.ideal_answer}
                      </p>
                    ) : null}
                  </Card>
                ) : null}

                {/* Final Interview Feedback Report */}
                {report ? (
                  <div id="interview-report-sheet">
                    <Card>
                      <CardHeader
                        title="Final Interview Feedback Report"
                        description={`Average ${report.average_score ?? "—"} / 100 across ${report.questions_answered ?? "—"} question(s)`}
                        actions={
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => window.print()}
                          >
                            <Printer size={13} /> Print / Save PDF
                          </Button>
                        }
                      />
                      {report.readiness ? (
                        <div className="mb-3 flex flex-wrap items-center gap-2">
                          <Badge tone="brand">{report.readiness}</Badge>
                          {report.local_fallback ? (
                            <Badge tone="warning">Demo / Local Mode</Badge>
                          ) : null}
                        </div>
                      ) : null}
                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--ui-text)]">
                        {report.summary ?? ""}
                      </p>

                      {report.facets && Object.keys(report.facets).length > 0 ? (
                        <div className="mt-4 grid gap-2 sm:grid-cols-2">
                          {Object.entries(report.facets).map(([k, v]) => (
                            <div
                              key={k}
                              className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-2.5 text-xs"
                            >
                              <div className="flex items-center justify-between">
                                <span className="capitalize text-[var(--ui-text-muted)]">
                                  {k.replace(/_/g, " ")}
                                </span>
                                <span className="font-semibold text-[var(--ui-text)]">
                                  {Math.round(v)}%
                                </span>
                              </div>
                              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--ui-surface-muted)]">
                                <div
                                  className="h-full rounded-full bg-[var(--ui-brand)]"
                                  style={{ width: `${Math.min(100, Math.max(0, v))}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : null}

                      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-2.5">
                          <p className="text-[11px] text-[var(--ui-text-subtle)]">Technical</p>
                          <p className="text-base font-bold text-[var(--ui-text)]">
                            {report.technical ?? "—"}
                          </p>
                        </div>
                        <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-2.5">
                          <p className="text-[11px] text-[var(--ui-text-subtle)]">Communication</p>
                          <p className="text-base font-bold text-[var(--ui-text)]">
                            {report.communication ?? "—"}
                          </p>
                        </div>
                        <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-2.5">
                          <p className="text-[11px] text-[var(--ui-text-subtle)]">Confidence</p>
                          <p className="text-base font-bold text-[var(--ui-text)]">
                            {report.confidence ?? "—"}
                          </p>
                        </div>
                      </div>

                      {report.top_strengths?.length ? (
                        <div className="mt-4">
                          <p className="text-xs font-semibold text-[var(--ui-success)]">Top strengths</p>
                          <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-[var(--ui-text-muted)]">
                            {report.top_strengths.map((s, i) => (
                              <li key={i}>{s}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      {report.focus_areas?.length ? (
                        <div className="mt-3">
                          <p className="text-xs font-semibold text-[var(--ui-warning)]">Focus areas</p>
                          <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-[var(--ui-text-muted)]">
                            {report.focus_areas.map((s, i) => (
                              <li key={i}>{s}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      {report.topics_to_revise?.length ? (
                        <div className="mt-3">
                          <p className="text-xs font-semibold text-[var(--ui-text)]">
                            Topics to revise
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {report.topics_to_revise.map((topic, i) => (
                              <Badge key={i} tone="neutral">
                                {topic}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {report.question_reviews?.length ? (
                        <div className="mt-4 space-y-2 border-t border-[var(--ui-border)] pt-3">
                          <p className="text-xs font-semibold text-[var(--ui-text)]">
                            Per-question evidence review
                          </p>
                          {report.question_reviews.map((qr) => (
                            <div
                              key={qr.seq}
                              className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-2.5 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-medium text-[var(--ui-text)]">
                                  Q{qr.seq} ({qr.category})
                                </span>
                                <Badge tone="info">
                                  {qr.score}/100{qr.turns ? ` · ${qr.turns} turns` : ""}
                                </Badge>
                              </div>
                              <p className="mt-1 text-[var(--ui-text-muted)]">{qr.question}</p>
                            </div>
                          ))}
                        </div>
                      ) : null}

                      <Button
                        type="button"
                        size="sm"
                        className="mt-4"
                        onClick={() => {
                          setReport(null);
                          setEvaluation(null);
                          setSessionId(null);
                          setHistory([]);
                          setDialogue([]);
                          setState("idle");
                        }}
                      >
                        Start Another Interview
                      </Button>
                    </Card>
                  </div>
                ) : null}

                {/* Expandable Session Transcript */}
                {history.length > 0 || questionSources.length > 0 ? (
                  <Card>
                    <CardHeader
                      title={`Session Transcript (${history.length} question${history.length === 1 ? "" : "s"})`}
                      actions={
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setShowTranscript((v) => !v)}
                        >
                          <FileText size={13} /> {showTranscript ? "Hide" : "View"}
                        </Button>
                      }
                    />
                    {showTranscript ? (
                      <div className="space-y-3">
                        {history.map((t) => (
                          <div
                            key={t.seq}
                            className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-3 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2 font-semibold text-[var(--ui-text)]">
                              <span>
                                Q{t.seq}: {t.question}
                              </span>
                              {t.score !== null ? <Badge tone="info">{t.score}/100</Badge> : null}
                            </div>
                            {t.answer ? (
                              <p className="mt-1.5 text-[var(--ui-text-muted)]">
                                <strong>Your Answer:</strong> {t.answer}
                              </p>
                            ) : null}
                            {t.evaluation?.feedback ? (
                              <p className="mt-1.5 text-[var(--ui-text)]">
                                <strong>AI Feedback:</strong> {t.evaluation.feedback}
                              </p>
                            ) : null}
                            {t.evaluation?.strengths?.length ? (
                              <p className="mt-1 text-emerald-500">
                                <strong>Strengths:</strong> {t.evaluation.strengths.join(" · ")}
                              </p>
                            ) : null}
                            {t.evaluation?.improvements?.length ? (
                              <p className="mt-1 text-amber-500">
                                <strong>Improvements:</strong> {t.evaluation.improvements.join(" · ")}
                              </p>
                            ) : null}
                            {t.evaluation?.ideal_answer ? (
                              <p className="mt-1 text-[var(--ui-text-muted)]">
                                <strong>Ideal Approach:</strong> {t.evaluation.ideal_answer}
                              </p>
                            ) : null}
                          </div>
                        ))}
                        {questionSources.length > 0 ? (
                          <div className="border-t border-[var(--ui-border)] pt-2 text-[11px] text-[var(--ui-text-muted)]">
                            <p className="font-semibold uppercase tracking-wide text-[var(--ui-text-subtle)]">
                              Curated References
                            </p>
                            <ul className="mt-1 space-y-1">
                              {questionSources.map((src, i) => (
                                <li key={i}>
                                  • {src.focus || src.question}
                                  {src.source_url && src.source_url.startsWith("https://") ? (
                                    <>
                                      {" "}
                                      (
                                      <a
                                        href={src.source_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-[var(--ui-brand)] hover:underline"
                                      >
                                        reference
                                      </a>
                                      )
                                    </>
                                  ) : null}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </Card>
                ) : null}
              </div>
            </div>
          )}
        </div>
      ) : null}

      {/* VIEW 2: ANALYTICS & SESSION HISTORY DASHBOARD */}
      {activeTab === "analytics" ? (
        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Performance Progression"
              description="Recent evaluated mock interview scores out of 100"
            />
            {scoredSessions.length === 0 ? (
              <EmptyState
                title="No evaluated interviews yet"
                description="Complete an interview session in the Studio tab to view score progression."
              />
            ) : (
              <div className="flex h-40 items-end gap-2 pt-3">
                {scoredSessions
                  .slice(0, 12)
                  .reverse()
                  .map((s) => {
                    const score = Math.round(Number(s.overall_score ?? 0));
                    return (
                      <div key={s.id} className="flex flex-1 flex-col items-center gap-1 min-w-0">
                        <span className="text-[10px] font-semibold text-[var(--ui-text)]">
                          {score}%
                        </span>
                        <div
                          className="w-full rounded-t-md bg-[var(--ui-brand)] transition-all"
                          style={{ height: `${Math.max(8, score)}%` }}
                          title={`${s.job_role}: ${score}/100`}
                        />
                        <span className="w-full truncate text-center text-[10px] text-[var(--ui-text-muted)]">
                          {s.job_role}
                        </span>
                      </div>
                    );
                  })}
              </div>
            )}
          </Card>

          <Card padded={false}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ui-border)] px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ui-text)]">
                <MessageSquare size={15} className="text-[var(--ui-brand)]" /> All Interview Sessions (
                {filteredSessions.length})
              </div>
              <div className="flex flex-wrap gap-2">
                <Input
                  placeholder="Filter by role or company…"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  className="max-w-[220px]"
                />
                <select
                  value={historyStatus}
                  onChange={(e) =>
                    setHistoryStatus(e.target.value as "all" | "completed" | "active")
                  }
                  className="h-9 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2.5 text-xs text-[var(--ui-text)]"
                >
                  <option value="all">All statuses</option>
                  <option value="completed">Completed</option>
                  <option value="active">Active</option>
                </select>
              </div>
            </div>

            {filteredSessions.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No matching interview sessions"
                  description="Start a new conversational interview or clear search filters."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-xs">
                  <thead className="border-b border-[var(--ui-border)] bg-[var(--ui-surface-muted)] text-left uppercase text-[var(--ui-text-subtle)]">
                    <tr>
                      <th className="px-4 py-3">Role &amp; Company</th>
                      <th className="px-4 py-3">Questions</th>
                      <th className="px-4 py-3">Minutes Billed</th>
                      <th className="px-4 py-3">Score</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ui-border)]">
                    {filteredSessions.map((s) => (
                      <tr key={s.id} className="hover:bg-[var(--ui-surface-muted)]">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[var(--ui-text)]">{s.job_role}</p>
                          <p className="text-[11px] text-[var(--ui-text-muted)]">
                            {s.company || "General Interview"}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[var(--ui-text)]">{s.question_count}</td>
                        <td className="px-4 py-3 text-[var(--ui-text-muted)]">
                          {s.minutes_billed} min
                        </td>
                        <td className="px-4 py-3 font-semibold text-[var(--ui-text)]">
                          {s.overall_score !== null ? `${Math.round(s.overall_score)}/100` : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={s.status === "completed" ? "success" : "warning"}>
                            {s.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-[var(--ui-text-subtle)] whitespace-nowrap">
                          {new Date(s.started_at).toLocaleString("en-IN")}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => void recoverSession(s.id)}
                          >
                            {s.status === "completed" ? "View Feedback & Report" : "Resume"}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      ) : null}

      {/* VIEW 3: INTERVIEW TEMPLATES & TRACKS */}
      {activeTab === "templates" ? (
        <Card>
          <CardHeader
            title="Role-Specific Interview Template Packs"
            description="Select any unlocked track to pre-configure the AI Interviewer with curated domain questions."
          />
          {templates.length === 0 ? (
            <EmptyState
              title="No template packs configured yet"
              description="Admins can create interview template tracks from Interview Templates."
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {templates.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-col justify-between rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-4 text-xs"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone={t.allowed ? "success" : "neutral"}>
                        {t.allowed ? `Unlocked (${t.grant_source ?? "active"})` : "Locked"}
                      </Badge>
                      <Badge tone="brand">{t.difficulty}</Badge>
                    </div>
                    <h3 className="mt-2.5 text-sm font-semibold text-[var(--ui-text)]">{t.title}</h3>
                    <p className="mt-1 text-[var(--ui-text-muted)]">Target Role: {t.role_title}</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    className="mt-4"
                    disabled={!t.allowed}
                    onClick={() => {
                      setSetup((prev) => ({
                        ...prev,
                        template_id: String(t.id),
                        job_role: t.role_title,
                        difficulty: t.difficulty,
                      }));
                      setSessionId(null);
                      setReport(null);
                      setActiveTab("studio");
                    }}
                  >
                    {t.allowed ? "Launch in Studio →" : "Requires Admin Grant"}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : null}
    </div>
  );
}
