"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Lightbulb,
  MessageSquare,
  Mic,
  MicOff,
  Pause,
  Play,
  Printer,
  RotateCcw,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

import { AiStatusNotice } from "@/Components/ai/ai-status-notice";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  Input,
  Textarea,
  useToast,
} from "@/Components/ui";
import type { AvatarState } from "@/lib/interviewerVoice";

const Interviewer3D = dynamic(() => import("@/Components/interviewer/Interviewer3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[340px] items-center justify-center rounded-[var(--ui-radius)] bg-slate-900 text-sm text-slate-400 sm:h-[400px]">
      Preparing your interviewer…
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
type ActiveSessionSummary = SessionSummaryItem;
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

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  start: () => void;
  stop: () => void;
}

async function call<T>(path: string, method: "GET" | "POST", body?: unknown) {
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

export default function InterviewCoachPage() {
  const { toast } = useToast();
  const [usage, setUsage] = useState<Usage | null>(null);
  const [resumes, setResumes] = useState<ResumeSummary[]>([]);
  const [activeSessions, setActiveSessions] = useState<ActiveSessionSummary[]>([]);
  const [recentSessions, setRecentSessions] = useState<SessionSummaryItem[]>([]);
  const [history, setHistory] = useState<TurnHistoryItem[]>([]);
  const [questionSources, setQuestionSources] = useState<QuestionSourceItem[]>([]);
  const [showTranscript, setShowTranscript] = useState(false);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [speakTrigger, setSpeakTrigger] = useState(0);
  const [answer, setAnswer] = useState("");
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<AvatarState>("idle");
  const [busy, setBusy] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [pitch, setPitch] = useState(1);
  const [voiceName, setVoiceName] = useState<string>("");
  const [voiceOptions, setVoiceOptions] = useState<string[]>([]);
  const [report, setReport] = useState<ReportData | null>(null);
  const [listening, setListening] = useState(false);
  const [paused, setPaused] = useState(false);
  const [activeSeconds, setActiveSeconds] = useState(0);
  const [micNote, setMicNote] = useState<string | null>(null);
  const [templates, setTemplates] = useState<InterviewTemplateItem[]>([]);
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
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const micTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [setup, setSetup] = useState({
    job_role: "Data Engineer",
    company: "",
    experience_level: "mid",
    difficulty: "medium",
    duration_minutes: 30,
    resume_id: "",
    template_id: "",
    job_description: "",
  });

  const loadBootstrap = useCallback(async () => {
    const [usageRes, resumeRes, allRes, tplRes] = await Promise.all([
      call<Record<string, Usage>>("usage", "GET"),
      call<{ items: ResumeSummary[] }>("resumes", "GET"),
      call<{ items: SessionSummaryItem[] }>("interviews", "GET"),
      call<{ items: InterviewTemplateItem[] }>("interviews/templates", "GET"),
    ]);
    if (usageRes.data) setUsage(usageRes.data.INTERVIEW_COACH ?? null);
    if (tplRes.data?.items) setTemplates(tplRes.data.items);
    if (resumeRes.data?.items) {
      setResumes(resumeRes.data.items);
      if (resumeRes.data.items.length > 0 && !setup.resume_id) {
        setSetup((prev) => ({ ...prev, resume_id: String(resumeRes.data!.items[0].id) }));
      }
    }
    if (allRes.data?.items) {
      setActiveSessions(allRes.data.items.filter((s) => s.status === "active"));
      setRecentSessions(allRes.data.items.slice(0, 8));
    }
  }, [setup.resume_id]);

  useEffect(() => {
    void loadBootstrap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopMic = useCallback(() => {
    if (micTimeoutRef.current) {
      clearTimeout(micTimeoutRef.current);
      micTimeoutRef.current = null;
    }
    recognitionRef.current?.stop();
    setListening(false);
  }, []);

  useEffect(() => () => stopMic(), [stopMic]);

  const uploadResumeInline = async (file: File) => {
    setUploadingResume(true);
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
          title: "Could not read resume",
          description: (body as { error?: { message?: string } })?.error?.message ?? "Use PDF or DOCX.",
        });
        return;
      }
      const created = (body as { resume: ResumeSummary }).resume;
      setResumes((prev) => [created, ...prev]);
      setSetup((prev) => ({
        ...prev,
        resume_id: String(created.id),
        job_role: created.target_role || prev.job_role,
      }));
      toast({ tone: "success", title: "Resume ready for interview" });
    } finally {
      setUploadingResume(false);
    }
  };

  const recoverSession = async (id: number) => {
    setBusy(true);
    setError(null);
    const r = await call<{
      session: { id: number; status?: string; question_sources?: QuestionSourceItem[]; active_seconds?: number; paused?: boolean };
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
    const payload = {
      job_role: setup.job_role.trim(),
      company: setup.company.trim() || undefined,
      experience_level: setup.experience_level,
      difficulty: setup.difficulty,
      duration_minutes: setup.duration_minutes,
      resume_id: setup.resume_id ? Number(setup.resume_id) : undefined,
      template_id: setup.template_id ? Number(setup.template_id) : undefined,
      job_description: setup.job_description.trim() || undefined,
    };
    const r = await call<{
      session: { id: number; question_sources?: QuestionSourceItem[] };
      question: Question;
      local_fallback?: boolean;
      usage: Usage;
    }>("interviews", "POST", payload);
    setBusy(false);
    if (!r.ok || !r.data) {
      setState("error");
      return setError(r.message || "Could not start the interview.");
    }
    setSessionId(r.data.session.id);
    setQuestionSources(r.data.session.question_sources ?? []);
    const qText = r.data.question.question;
    setHistory([
      {
        seq: r.data.question.seq,
        question: qText,
        answer: null,
        score: null,
        dialogue: [{ role: "interviewer", text: qText }],
        turn_count: 0,
      },
    ]);
    setQuestion(r.data.question);
    setDialogue([{ role: "interviewer", text: qText }]);
    setSpokenText(qText);
    setTurnProgress({ turnCount: 0, maxTurns: 4, lastIntent: null, praisedConcept: null });
    setUsage(r.data.usage);
    setPaused(false);
    setActiveSeconds(0);
    setState("speaking");
    setSpeakTrigger((n) => n + 1);
  };

  useEffect(() => {
    if (!sessionId || paused || report) return;
    const timer = setInterval(() => {
      void call<{ session?: { active_seconds?: number; paused?: boolean }; usage?: Usage }>(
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
  }, [paused, report, sessionId]);

  const togglePause = async () => {
    if (!sessionId || busy) return;
    stopMic();
    const action = paused ? "resume" : "pause";
    const r = await call<{ session?: { active_seconds?: number; paused?: boolean } }>(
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
    const r = await call<HintData & { dialogue?: DialogueEntry[] }>(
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

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!sessionId || !answer.trim() || busy) return;
    stopMic();
    setBusy(true);
    setError(null);
    setHintModal(null);
    setState("thinking");

    if (conversationalMode) {
      const r = await call<{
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
          local_fallback?: boolean;
        };
        evaluation: Evaluation | null;
        next_question: Question | null;
        usage: Usage;
      }>(`interviews/${sessionId}/converse`, "POST", { message: answer });
      setBusy(false);
      if (!r.ok || !r.data) {
        setState("error");
        return setError(r.message || "Could not process your response.");
      }

      const data = r.data;
      setUsage(data.usage);
      setPaused(false);
      setAnswer("");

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
            item.seq === question?.seq
              ? { ...item, dialogue: data.turn.dialogue, turn_count: data.turn.turn_count }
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
                answer: answer.trim(),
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

    const r = await call<{
      evaluation: Evaluation;
      next_question: Question | null;
      usage: Usage;
    }>(`interviews/${sessionId}/answer`, "POST", { answer });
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
          ? { ...item, answer: answer.trim(), score: r.data!.evaluation.score }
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
    setAnswer("");
    setQuestion(r.data.next_question);
    if (r.data.next_question) {
      setDialogue([{ role: "interviewer", text: r.data.next_question.question }]);
      setSpokenText(r.data.next_question.question);
    }
    setState(r.data.next_question ? "speaking" : "waiting");
    if (r.data.next_question) setSpeakTrigger((n) => n + 1);
  };

  const finish = async () => {
    if (!sessionId || busy) return;
    stopMic();
    setBusy(true);
    setError(null);
    const r = await call<{ report: ReportData; usage: Usage }>(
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
      setMicNote("Voice recognition is not supported in this browser — type your answer below.");
      return;
    }

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
      } catch {
        setMicNote("Microphone permission denied. Allow mic access or type your answer.");
        return;
      }
    }

    setMicNote(null);
    const recognition = new Recognition();
    recognition.lang = "en-IN";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let text = "";
      for (let i = 0; i < event.results.length; i += 1) {
        text += event.results[i][0].transcript + " ";
      }
      setAnswer(text.trim());
    };
    recognition.onend = () => {
      setListening(false);
      if (micTimeoutRef.current) clearTimeout(micTimeoutRef.current);
    };
    recognition.onerror = (ev) => {
      setListening(false);
      setMicNote(
        ev.error === "not-allowed"
          ? "Microphone permission was blocked."
          : `Speech recognition stopped (${ev.error || "error"}). You can keep typing.`,
      );
    };
    recognition.start();
    recognitionRef.current = recognition;
    setListening(true);
    setState("listening");

    // 45-second recognition timeout to prevent hung browser mic streams.
    micTimeoutRef.current = setTimeout(() => {
      recognition.stop();
      setListening(false);
      setMicNote("Microphone paused after 45 seconds. Click mic again to continue speaking.");
    }, 45_000);
  }, [listening, stopMic]);

  return (
    <div className="space-y-6">
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #interview-report-sheet,
          #interview-report-sheet * {
            visibility: visible;
          }
          #interview-report-sheet {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }
        }
      `}</style>
      <AiStatusNotice />

      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/dashboard" className="text-xs text-[var(--ui-brand)] hover:underline">
            ← Dashboard
          </Link>
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-[var(--ui-text)]">
            AI Interview Coach
          </h1>
          <p className="mt-0.5 text-xs text-[var(--ui-text-muted)]">
            Resume-aware mock interviews with browser speech &amp; structured coaching feedback.
          </p>
        </div>
        {usage ? (
          <Badge tone={usage.is_admin_unlimited ? "info" : usage.is_free_mode ? "success" : usage.status === "inactive" ? "neutral" : "info"}>
            {usage.is_admin_unlimited
              ? "Admin Unlimited · 0 deductions"
              : usage.is_free_mode
                ? "Free Mode Active · Unlimited"
                : `${usage.plan || usage.status} · ${usage.minutes_remaining ?? "∞"} / ${usage.minutes_limit ?? "∞"} min left`}
          </Badge>
        ) : null}
      </header>

      {!sessionId && activeSessions.length > 0 ? (
        <Alert tone="info" title="Unfinished interview found">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              You have an active session for <strong>{activeSessions[0].job_role}</strong> (
              {activeSessions[0].question_count} question(s)).
            </span>
            <Button size="sm" variant="secondary" onClick={() => void recoverSession(activeSessions[0].id)}>
              <Play size={13} /> Resume session
            </Button>
          </div>
        </Alert>
      ) : null}

      {error ? (
        <Alert tone="danger" title="Interview notice">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{error}</span>
          </div>
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left: Avatar & Voice Controls */}
        <Card className="h-fit space-y-4">
          <Interviewer3D
            text={spokenText || question?.question || ""}
            speakTrigger={speakTrigger}
            state={state}
            muted={muted}
            rate={rate}
            pitch={pitch}
            voiceName={voiceName || null}
            onSpeakEnd={() => setState(sessionId ? "waiting" : "idle")}
            onVoicesLoaded={setVoiceOptions}
          />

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
              <RotateCcw size={14} /> Replay question
            </Button>
            {sessionId ? (
              <>
                <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => void togglePause()}>
                  {paused ? <Play size={14} /> : <Pause size={14} />}
                  {paused ? "Resume timer" : "Pause"}
                </Button>
                <Button type="button" size="sm" variant="danger" disabled={busy} onClick={finish}>
                  End &amp; get report
                </Button>
              </>
            ) : null}
          </div>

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
                <option value="">Auto (Browser default)</option>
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
          <p className="text-[11px] text-[var(--ui-text-subtle)]">
            Uses your browser&apos;s built-in speech engine (voice availability varies by OS/browser;
            approximate speech animation). Text mode is always available.
          </p>
        </Card>

        {/* Right: Setup / Active Q&A / Report */}
        <div className="space-y-4">
          {!sessionId ? (
            <Card>
              <CardHeader
                title="Set up your mock interview"
                description="Attach a resume so questions adapt to your actual projects and skills."
              />
              <form onSubmit={start} className="space-y-4">
                <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-[var(--ui-text)]">
                      Resume context (recommended)
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[var(--ui-brand)] hover:underline">
                      <Upload size={12} /> {uploadingResume ? "Uploading…" : "Upload PDF/DOCX"}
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
                  </div>
                  <select
                    value={setup.resume_id}
                    onChange={(e) => setSetup({ ...setup, resume_id: e.target.value })}
                    className="mt-2 h-9 w-full rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-xs text-[var(--ui-text)]"
                  >
                    <option value="">No resume attached (role-based only)</option>
                    {resumes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title} {r.target_role ? `(${r.target_role})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {templates.length > 0 ? (
                  <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-3">
                    <label className="text-xs font-semibold text-[var(--ui-text)]">
                      Interview template pack (optional)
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
                      <option value="">Custom role interview</option>
                      {templates.map((t) => (
                        <option key={t.id} value={t.id} disabled={!t.allowed}>
                          {t.title} ({t.difficulty}) —{" "}
                          {t.allowed ? `Unlocked (${t.grant_source})` : "Locked (needs grant)"}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--ui-text-muted)]">
                      Target role
                    </label>
                    <Input
                      value={setup.job_role}
                      onChange={(e) => setSetup({ ...setup, job_role: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--ui-text-muted)]">
                      Company (optional)
                    </label>
                    <Input
                      placeholder="e.g. Microsoft, TCS, Startup"
                      value={setup.company}
                      onChange={(e) => setSetup({ ...setup, company: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--ui-text-muted)]">
                      Experience level
                    </label>
                    <select
                      value={setup.experience_level}
                      onChange={(e) => setSetup({ ...setup, experience_level: e.target.value })}
                      className="h-10 w-full rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-sm text-[var(--ui-text)]"
                    >
                      {["student", "fresher", "junior", "mid", "senior", "lead"].map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--ui-text-muted)]">
                      Difficulty &amp; duration (min)
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={setup.difficulty}
                        onChange={(e) => setSetup({ ...setup, difficulty: e.target.value })}
                        className="h-10 flex-1 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-sm text-[var(--ui-text)]"
                      >
                        {["easy", "medium", "hard"].map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                      <Input
                        type="number"
                        min={5}
                        max={120}
                        value={setup.duration_minutes}
                        onChange={(e) =>
                          setSetup({ ...setup, duration_minutes: Number(e.target.value) })
                        }
                        className="w-20"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--ui-text-muted)]">
                    Job description (optional)
                  </label>
                  <Textarea
                    rows={3}
                    placeholder="Paste key responsibilities or tech stack from the JD…"
                    value={setup.job_description}
                    onChange={(e) => setSetup({ ...setup, job_description: e.target.value })}
                  />
                </div>

                <Button type="submit" loading={busy} block>
                  Start interview
                </Button>
              </form>
            </Card>
          ) : null}

          {question ? (
            <Card>
              <form onSubmit={submit} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="brand">
                      Question {question.seq} · {question.category || "technical"}
                    </Badge>
                    {conversationalMode && turnProgress ? (
                      <Badge tone="neutral">
                        Turn {turnProgress.turnCount}/{turnProgress.maxTurns}
                      </Badge>
                    ) : null}
                    {turnProgress?.lastIntent === "hint_and_nudge" ? (
                      <Badge tone="warning">Hint offered</Badge>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    {listening ? <Badge tone="danger">Recording voice…</Badge> : null}
                    <button
                      type="button"
                      onClick={() => setConversationalMode((v) => !v)}
                      className="rounded border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-2 py-1 text-[11px] font-medium text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
                      title="Toggle between multi-turn follow-up probing and direct one-shot answer evaluation"
                    >
                      {conversationalMode ? "Mode: Multi-turn probe" : "Mode: Direct submit"}
                    </button>
                  </div>
                </div>
                <p className="text-base font-medium leading-relaxed text-[var(--ui-text)]">
                  {question.question}
                </p>
                {question.focus ? (
                  <p className="text-xs text-[var(--ui-text-subtle)]">Focus: {question.focus}</p>
                ) : null}

                {conversationalMode && dialogue.length > 1 ? (
                  <div className="max-h-56 space-y-2 overflow-y-auto rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-3 text-xs">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--ui-text-subtle)]">
                      <MessageSquare size={12} /> Live question dialogue
                    </p>
                    {dialogue.slice(1).map((entry, idx) => (
                      <div
                        key={idx}
                        className={`rounded-[var(--ui-radius-sm)] p-2 ${
                          entry.role === "interviewer"
                            ? "border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                            : "ml-4 bg-[var(--ui-brand-soft)] text-[var(--ui-text)]"
                        }`}
                      >
                        <span className="mr-1.5 font-semibold uppercase tracking-wide text-[10px] text-[var(--ui-text-subtle)]">
                          {entry.role === "interviewer" ? "Interviewer" : "You"}:
                        </span>
                        <span>{entry.text}</span>
                      </div>
                    ))}
                    {turnProgress?.praisedConcept ? (
                      <p className="flex items-center gap-1 text-[11px] text-[var(--ui-success)]">
                        <Sparkles size={12} /> Strong point noted: {turnProgress.praisedConcept}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {hintModal ? (
                  <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-warning)] bg-[var(--ui-surface-muted)] p-3 text-xs">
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
                    <p className="mt-2 leading-relaxed text-[var(--ui-text-muted)]">
                      {hintModal.hint_text}
                    </p>
                    {hintModal.guiding_questions?.length ? (
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] text-[var(--ui-text-muted)]">
                        {hintModal.guiding_questions.map((gq, idx) => (
                          <li key={idx}>{gq}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ) : null}

                <Textarea
                  rows={5}
                  value={answer}
                  placeholder={
                    conversationalMode
                      ? "Reply to the interviewer, ask to move on, or click Hint if stuck…"
                      : "Speak using the microphone or type your answer here…"
                  }
                  onChange={(e) => setAnswer(e.target.value)}
                />
                {micNote ? <p className="text-xs text-[var(--ui-warning)]">{micNote}</p> : null}

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={listening ? "danger" : "secondary"}
                    onClick={() => void toggleMic()}
                  >
                    {listening ? <MicOff size={14} /> : <Mic size={14} />}
                    {listening ? "Stop mic" : "Answer by voice"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    loading={hintBusy}
                    disabled={paused || busy}
                    onClick={() => void requestHint()}
                  >
                    <Lightbulb size={14} /> Get hint
                  </Button>
                  <Button type="submit" size="sm" loading={busy} disabled={paused || !answer.trim()}>
                    {paused ? "Paused" : conversationalMode ? "Send response" : "Submit answer"}
                  </Button>
                  {activeSeconds > 0 ? (
                    <span className="ml-auto text-[11px] text-[var(--ui-text-subtle)]">
                      Active: {Math.floor(activeSeconds / 60)}m {activeSeconds % 60}s{paused ? " (paused)" : ""}
                    </span>
                  ) : null}
                </div>
              </form>
            </Card>
          ) : null}

          {evaluation ? (
            <Card>
              <CardHeader
                title={`Last answer score: ${evaluation.score}/100`}
                actions={
                  evaluation.local_fallback ? (
                    <Badge tone="warning">Demo / Local Mode (Not real AI)</Badge>
                  ) : null
                }
              />
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-2">
                  <p className="text-[11px] text-[var(--ui-text-subtle)]">Technical</p>
                  <p className="text-sm font-semibold text-[var(--ui-text)]">{evaluation.technical}</p>
                </div>
                <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-2">
                  <p className="text-[11px] text-[var(--ui-text-subtle)]">Communication</p>
                  <p className="text-sm font-semibold text-[var(--ui-text)]">
                    {evaluation.communication}
                  </p>
                </div>
                <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-2">
                  <p className="text-[11px] text-[var(--ui-text-subtle)]">Clarity</p>
                  <p className="text-sm font-semibold text-[var(--ui-text)]">{evaluation.clarity}</p>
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

          {report ? (
            <div id="interview-report-sheet">
            <Card>
              <CardHeader
                title="Final Interview Feedback Report"
                description={`Average ${report.average_score ?? "—"} / 100 across ${report.questions_answered ?? "—"} question(s)`}
                actions={
                  <Button type="button" size="sm" variant="secondary" onClick={() => window.print()}>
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
                        <span className="font-semibold text-[var(--ui-text)]">{Math.round(v)}%</span>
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
                  <p className="text-base font-bold text-[var(--ui-text)]">{report.technical ?? "—"}</p>
                </div>
                <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-2.5">
                  <p className="text-[11px] text-[var(--ui-text-subtle)]">Communication</p>
                  <p className="text-base font-bold text-[var(--ui-text)]">
                    {report.communication ?? "—"}
                  </p>
                </div>
                <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-2.5">
                  <p className="text-[11px] text-[var(--ui-text-subtle)]">Confidence</p>
                  <p className="text-base font-bold text-[var(--ui-text)]">{report.confidence ?? "—"}</p>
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
                  <p className="text-xs font-semibold text-[var(--ui-text)]">Topics to revise</p>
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

              {report.practice_questions?.length ? (
                <div className="mt-3">
                  <p className="text-xs font-semibold text-[var(--ui-text)]">Recommended practice</p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-[var(--ui-text-muted)]">
                    {report.practice_questions.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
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
                  setState("idle");
                }}
              >
                Start another interview
              </Button>
            </Card>
            </div>
          ) : null}

          {history.length > 0 || questionSources.length > 0 ? (
            <Card>
              <CardHeader
                title={`Session transcript (${history.length} turn${history.length === 1 ? "" : "s"})`}
                actions={
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowTranscript((v) => !v)}
                  >
                    {showTranscript ? "Hide" : "View"}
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
                        <span>Q{t.seq}: {t.question}</span>
                        {t.score !== null ? <Badge tone="info">{t.score}/100</Badge> : null}
                      </div>
                      {t.answer ? (
                        <p className="mt-1.5 text-[var(--ui-text-muted)]">
                          <strong>Your answer:</strong> {t.answer}
                        </p>
                      ) : null}
                    </div>
                  ))}
                  {questionSources.length > 0 ? (
                    <div className="border-t border-[var(--ui-border)] pt-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ui-text-subtle)]">
                        Curated question bank references
                      </p>
                      <ul className="mt-1 space-y-1 text-[11px] text-[var(--ui-text-muted)]">
                        {questionSources.map((src, i) => (
                          <li key={i}>
                            • {src.focus || src.question}
                            {src.source_url && src.source_url.startsWith("https://") ? (
                              <>
                                {" "}
                                (<a href={src.source_url} target="_blank" rel="noopener noreferrer" className="text-[var(--ui-brand)] hover:underline">reference</a>)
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

          {!sessionId && recentSessions.length > 0 ? (
            <Card>
              <CardHeader title="Recent mock interviews" description="Resume an active interview or reopen a completed report." />
              <ul className="divide-y divide-[var(--ui-border)] text-xs">
                {recentSessions.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="font-semibold text-[var(--ui-text)]">
                        {s.job_role} {s.company ? `· ${s.company}` : ""}
                      </p>
                      <p className="text-[11px] text-[var(--ui-text-subtle)]">
                        {new Date(s.started_at).toLocaleDateString("en-IN")} · {s.question_count} Qs ·{" "}
                        {s.minutes_billed} min billed
                        {s.overall_score !== null ? ` · Score ${Math.round(s.overall_score)}/100` : ""}
                      </p>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => void recoverSession(s.id)}>
                      {s.status === "completed" ? "View report" : "Resume"}
                    </Button>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
