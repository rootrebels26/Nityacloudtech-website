"use client";

import { useState } from "react";
import {
  CheckCircle2,
  FlaskConical,
  Mic,
  Play,
  Upload,
  Volume2,
  XCircle,
} from "lucide-react";

import { ResumePreview, type ResumeData, type ResumeTemplateId } from "@/Components/resume/ResumePreview";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  Input,
  SkeletonTable,
  Textarea,
  useToast,
} from "@/Components/ui";
import { adminRequest, useAdminApi } from "@/lib/adminApi";

type Fixture = {
  key: string;
  title: string;
  target_role: string;
  data: ResumeData;
  job_description: string;
};

type FixturesResp = {
  fixtures: Fixture[];
  ai_status: { provider: string; configured: boolean; local_fallback: boolean };
};

type ResumeRunResult = {
  isolated: boolean;
  student_credits_touched: boolean;
  diagnostics: {
    checks: Record<string, { ok: boolean; bytes?: number; model?: string; error?: string }>;
    timings_ms: Record<string, number>;
  };
  local_ats: { score: number; suggestions?: string[] };
  ai_ats?: { score: number; matched_keywords?: string[]; missing_keywords?: string[] } | null;
  generated_preview?: { summary?: string; skills?: string[] } | null;
};

export default function AdminTestingCenterPage() {
  const { toast } = useToast();
  const { data, loading } = useAdminApi<FixturesResp>("testing/fixtures");

  const [tab, setTab] = useState<"resume" | "interview">("resume");
  const [fixtureKey, setFixtureKey] = useState("data_engineer");
  const [templateId, setTemplateId] = useState<ResumeTemplateId>("classic");
  const [customJd, setCustomJd] = useState("");
  const [runAi, setRunAi] = useState(true);
  const [runningResume, setRunningResume] = useState(false);
  const [resumeRes, setResumeRes] = useState<ResumeRunResult | null>(null);
  const [parseRes, setParseRes] = useState<Record<string, unknown> | null>(null);

  // Interview testing state
  const [intSessionId, setIntSessionId] = useState<number | null>(null);
  const [intQuestion, setIntQuestion] = useState<string | null>(null);
  const [intAnswer, setIntAnswer] = useState("I partitioned Delta tables by event_date and enabled AQE to reduce shuffle.");
  const [intEval, setIntEval] = useState<Record<string, unknown> | null>(null);
  const [intReport, setIntReport] = useState<Record<string, unknown> | null>(null);
  const [intRecovery, setIntRecovery] = useState<Record<string, unknown> | null>(null);
  const [intBusy, setIntBusy] = useState(false);
  const [micCheck, setMicCheck] = useState<string | null>(null);
  const [ttsCheck, setTtsCheck] = useState<string | null>(null);

  const selectedFixture =
    data?.fixtures.find((f) => f.key === fixtureKey) ?? data?.fixtures[0] ?? null;

  const runResumeSuite = async () => {
    setRunningResume(true);
    setResumeRes(null);
    const res = await adminRequest("testing/resume/run", "POST", {
      fixture_key: fixtureKey,
      job_description: customJd.trim() || undefined,
      template_id: templateId,
      run_ai_generation: runAi,
    });
    setRunningResume(false);
    if (!res.ok) {
      toast({ tone: "error", title: "Resume test failed", description: res.message });
      return;
    }
    setResumeRes(res.data as ResumeRunResult);
    toast({ tone: "success", title: "Resume diagnostic suite finished" });
  };

  const testParseUpload = async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    const res = await adminRequest("testing/resume/parse", "POST", form);
    if (!res.ok) {
      toast({ tone: "error", title: "Parse test failed", description: res.message });
      return;
    }
    setParseRes(res.data as Record<string, unknown>);
    toast({ tone: "success", title: "Stateless parse test passed" });
  };

  const checkSpeechAndMic = async () => {
    // Check TTS
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const voices = window.speechSynthesis.getVoices();
      const u = new SpeechSynthesisUtterance("Nitya CloudTech audio diagnostic check.");
      u.rate = 1;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
      setTtsCheck(`TTS supported (${voices.length} browser voice(s) detected).`);
    } else {
      setTtsCheck("SpeechSynthesis unavailable in this browser.");
    }

    // Check Mic & SpeechRecognition
    const win = window as unknown as {
      SpeechRecognition?: unknown;
      webkitSpeechRecognition?: unknown;
    };
    const sttOk = Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true });
        s.getTracks().forEach((t) => t.stop());
        setMicCheck(
          `Microphone granted. SpeechRecognition: ${sttOk ? "supported" : "unsupported (text fallback active)"}.`,
        );
      } catch {
        setMicCheck(`Microphone denied/unavailable. SpeechRecognition: ${sttOk ? "present" : "unavailable"}.`);
      }
    } else {
      setMicCheck(`navigator.mediaDevices unavailable. SpeechRecognition: ${sttOk ? "present" : "unavailable"}.`);
    }
  };

  const startTestInterview = async () => {
    setIntBusy(true);
    setIntEval(null);
    setIntReport(null);
    setIntRecovery(null);
    const res = await adminRequest("testing/interview/start", "POST", {
      job_role: selectedFixture?.target_role || "Data Engineer",
      fixture_key: fixtureKey,
      difficulty: "medium",
    });
    setIntBusy(false);
    if (!res.ok) {
      toast({ tone: "error", title: "Could not start test interview", description: res.message });
      return;
    }
    const body = res.data as { session: { id: number }; question: { question: string } };
    setIntSessionId(body.session.id);
    setIntQuestion(body.question.question);
    toast({ tone: "success", title: "Isolated test interview started" });
  };

  const submitTestAnswer = async () => {
    if (!intSessionId || !intAnswer.trim()) return;
    setIntBusy(true);
    const res = await adminRequest(`testing/interview/${intSessionId}/answer`, "POST", {
      answer: intAnswer,
    });
    setIntBusy(false);
    if (!res.ok) {
      toast({ tone: "error", title: "Answer evaluation failed", description: res.message });
      return;
    }
    const body = res.data as {
      evaluation: Record<string, unknown>;
      next_question: { question: string } | null;
    };
    setIntEval(body.evaluation);
    if (body.next_question) setIntQuestion(body.next_question.question);
    toast({ tone: "success", title: "Answer evaluated & follow-up generated" });
  };

  const finishTestInterview = async () => {
    if (!intSessionId) return;
    setIntBusy(true);
    const res = await adminRequest(`testing/interview/${intSessionId}/finish`, "POST");
    setIntBusy(false);
    if (!res.ok) {
      toast({ tone: "error", title: "Finish failed", description: res.message });
      return;
    }
    setIntReport((res.data as { report: Record<string, unknown> }).report);
    toast({ tone: "success", title: "Feedback report generated" });
  };

  const verifyRecovery = async () => {
    if (!intSessionId) return;
    const res = await fetch(`/api/admin/proxy/testing/interview/${intSessionId}`, {
      cache: "no-store",
    });
    if (res.ok) {
      setIntRecovery((await res.json()) as Record<string, unknown>);
      toast({ tone: "success", title: "Session recovery verified" });
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
            Admin Product Testing Center
          </h1>
          <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
            Run isolated diagnostics for AI Resume Builder and AI Interview Coach using synthetic
            test fixtures.
          </p>
        </div>
        {data?.ai_status ? (
          <Badge tone={data.ai_status.configured ? "success" : "warning"}>
            <FlaskConical size={12} />{" "}
            {data.ai_status.configured
              ? `Live ${data.ai_status.provider}`
              : data.ai_status.local_fallback
                ? "Local Offline Fallback"
                : "Provider Unconfigured"}
          </Badge>
        ) : null}
      </header>

      <Alert tone="info" title="Isolated test sandbox">
        Tests executed here never consume student credits, never read student records, and never
        modify student subscriptions or resumes.
      </Alert>

      <div className="flex gap-2">
        <Button
          size="sm"
          variant={tab === "resume" ? "primary" : "secondary"}
          onClick={() => setTab("resume")}
        >
          Resume Builder Diagnostics
        </Button>
        <Button
          size="sm"
          variant={tab === "interview" ? "primary" : "secondary"}
          onClick={() => setTab("interview")}
        >
          Interview Coach Diagnostics
        </Button>
      </div>

      {loading ? (
        <Card>
          <SkeletonTable rows={3} />
        </Card>
      ) : tab === "resume" ? (
        <div className="space-y-5">
          <Card className="space-y-4">
            <CardHeader
              title="Run Resume Builder test suite"
              description="Tests ATS scoring, AI generation/tailoring, template rendering, PDF export, and DOCX export."
            />
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--ui-text-muted)]">
                  Sample fixture
                </label>
                <select
                  value={fixtureKey}
                  onChange={(e) => setFixtureKey(e.target.value)}
                  className="h-10 w-full rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-sm text-[var(--ui-text)]"
                >
                  {(data?.fixtures ?? []).map((f) => (
                    <option key={f.key} value={f.key}>
                      {f.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--ui-text-muted)]">
                  Template
                </label>
                <select
                  value={templateId}
                  onChange={(e) => setTemplateId(e.target.value as ResumeTemplateId)}
                  className="h-10 w-full rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-sm text-[var(--ui-text)]"
                >
                  <option value="classic">Classic</option>
                  <option value="modern">Modern</option>
                  <option value="minimal">Minimal</option>
                </select>
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2 text-xs text-[var(--ui-text)]">
                  <input
                    type="checkbox"
                    checked={runAi}
                    onChange={(e) => setRunAi(e.target.checked)}
                  />
                  Include AI generation &amp; AI ATS check
                </label>
              </div>
            </div>

            <Textarea
              rows={3}
              placeholder="Optional custom job description override…"
              value={customJd}
              onChange={(e) => setCustomJd(e.target.value)}
            />

            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm" onClick={() => void runResumeSuite()} loading={runningResume}>
                <Play size={14} /> Run full resume diagnostic
              </Button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] px-3 py-1.5 text-xs font-medium text-[var(--ui-text)] hover:bg-[var(--ui-surface-muted)]">
                <Upload size={13} /> Test PDF / DOCX file parse
                <input
                  type="file"
                  accept=".pdf,.docx"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void testParseUpload(f);
                  }}
                />
              </label>
            </div>
          </Card>

          {resumeRes ? (
            <Card>
              <CardHeader
                title="Diagnostic results"
                actions={
                  <Badge tone={resumeRes.student_credits_touched ? "danger" : "success"}>
                    Student credits untouched
                  </Badge>
                }
              />
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {Object.entries(resumeRes.diagnostics.checks).map(([name, info]) => (
                  <div
                    key={name}
                    className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase text-[var(--ui-text)]">
                        {name}
                      </span>
                      {info.ok ? (
                        <CheckCircle2 size={15} className="text-[var(--ui-success)]" />
                      ) : (
                        <XCircle size={15} className="text-[var(--ui-danger)]" />
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[var(--ui-text-muted)]">
                      {info.bytes ? `${info.bytes} bytes` : info.model || info.error || "Passed"}
                    </p>
                    <p className="text-[11px] text-[var(--ui-text-subtle)]">
                      {resumeRes.diagnostics.timings_ms[name] ?? 0} ms
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}

          {parseRes ? (
            <Card>
              <CardHeader title="File extraction diagnostic output" />
              <pre className="max-h-60 overflow-auto rounded bg-[var(--ui-surface-muted)] p-3 text-xs text-[var(--ui-text)]">
                {JSON.stringify(parseRes, null, 2)}
              </pre>
            </Card>
          ) : null}

          {selectedFixture ? (
            <Card>
              <CardHeader title="Fixture template preview" />
              <ResumePreview
                title={selectedFixture.title}
                targetRole={selectedFixture.target_role}
                data={selectedFixture.data}
                templateId={templateId}
              />
            </Card>
          ) : null}
        </div>
      ) : (
        <div className="space-y-5">
          <Card className="space-y-4">
            <CardHeader
              title="Browser speech & microphone check"
              description="Verify client-side Web Speech Synthesis, microphone permissions, and SpeechRecognition."
            />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => void checkSpeechAndMic()}>
                <Mic size={14} /> <Volume2 size={14} /> Run browser audio/mic check
              </Button>
            </div>
            {ttsCheck || micCheck ? (
              <div className="space-y-1 text-xs text-[var(--ui-text-muted)]">
                {ttsCheck ? <p>• {ttsCheck}</p> : null}
                {micCheck ? <p>• {micCheck}</p> : null}
              </div>
            ) : null}
          </Card>

          <Card className="space-y-4">
            <CardHeader
              title="Isolated Interview Coach lifecycle test"
              description="Start -> Evaluate Answer -> Follow-up -> Finish Report -> Verify Recovery."
            />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => void startTestInterview()} loading={intBusy}>
                <Play size={14} /> Start test session
              </Button>
              {intSessionId ? (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void finishTestInterview()}
                    loading={intBusy}
                  >
                    Finish &amp; build report
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => void verifyRecovery()}>
                    Test session recovery
                  </Button>
                </>
              ) : null}
            </div>

            {intQuestion ? (
              <div className="space-y-3 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-4">
                <p className="text-xs font-semibold uppercase text-[var(--ui-brand)]">
                  Session #{intSessionId} · Current Question
                </p>
                <p className="text-sm text-[var(--ui-text)]">{intQuestion}</p>
                <Input
                  value={intAnswer}
                  onChange={(e) => setIntAnswer(e.target.value)}
                  placeholder="Enter synthetic test answer…"
                />
                <Button size="sm" onClick={() => void submitTestAnswer()} loading={intBusy}>
                  Evaluate test answer
                </Button>
              </div>
            ) : null}

            {intEval ? (
              <pre className="max-h-52 overflow-auto rounded bg-[var(--ui-surface-muted)] p-3 text-xs text-[var(--ui-text)]">
                {JSON.stringify(intEval, null, 2)}
              </pre>
            ) : null}

            {intReport ? (
              <pre className="max-h-52 overflow-auto rounded bg-[var(--ui-surface-muted)] p-3 text-xs text-[var(--ui-text)]">
                {JSON.stringify(intReport, null, 2)}
              </pre>
            ) : null}

            {intRecovery ? (
              <pre className="max-h-52 overflow-auto rounded bg-[var(--ui-surface-muted)] p-3 text-xs text-[var(--ui-text)]">
                {JSON.stringify(intRecovery, null, 2)}
              </pre>
            ) : null}
          </Card>
        </div>
      )}
    </div>
  );
}
