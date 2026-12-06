"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ClipboardList, ExternalLink, Send } from "lucide-react";

import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  SkeletonTable,
  Textarea,
  useToast,
} from "@/Components/ui";

type AssignmentItem = {
  id: number;
  course_id: number;
  course_title: string | null;
  batch_id: number | null;
  title: string;
  description: string | null;
  due_at: string | null;
  max_score: number;
  attachment_url: string | null;
  my_submission: {
    id: number;
    status: string;
    score: number | null;
    feedback: string | null;
    submitted_at: string;
  } | null;
};

export default function StudentAssignmentsPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<AssignmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch("/api/user/proxy/lms/assignments", { cache: "no-store" });
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (!res.ok) {
        setError(true);
        return;
      }
      const json = (await res.json()) as { items?: AssignmentItem[] };
      setItems(json.items ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submitWork = async (e: React.FormEvent, assignmentId: number) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/user/proxy/lms/assignments/${assignmentId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submission_text: text.trim() || null,
          submission_url: url.trim() || null,
        }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        toast({
          tone: "error",
          title: "Submission failed",
          description: j.error?.message || "Provide submission notes or a valid HTTPS URL.",
        });
        return;
      }
      toast({ tone: "success", title: "Assignment submitted" });
      setOpenId(null);
      setText("");
      setUrl("");
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
          Assignments &amp; submissions
        </h1>
        <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
          Coursework assigned to your active batches, including grading scores and instructor
          feedback.
        </p>
      </header>

      {loading ? (
        <Card>
          <SkeletonTable rows={4} />
        </Card>
      ) : error ? (
        <ErrorState description="Could not load assignments right now." onRetry={load} />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ClipboardList size={20} />}
            title="No assignments assigned yet"
            description="When your instructor publishes batch homework or capstone briefs, they will appear here."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id} className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="neutral">{item.course_title || "Course"}</Badge>
                    {item.my_submission ? (
                      <Badge
                        tone={item.my_submission.status === "graded" ? "success" : "info"}
                      >
                        <CheckCircle2 size={11} /> {item.my_submission.status}
                        {item.my_submission.score !== null
                          ? ` · ${item.my_submission.score}/${item.max_score}`
                          : ""}
                      </Badge>
                    ) : (
                      <Badge tone="warning">Pending</Badge>
                    )}
                  </div>
                  <h2 className="mt-2 text-base font-semibold text-[var(--ui-text)]">
                    {item.title}
                  </h2>
                  {item.description ? (
                    <p className="mt-1 text-sm text-[var(--ui-text-muted)]">{item.description}</p>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  {item.attachment_url ? (
                    <a
                      href={item.attachment_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--ui-border)] px-3 py-1.5 text-xs font-medium text-[var(--ui-text)] hover:border-[var(--ui-accent)]"
                    >
                      Brief <ExternalLink size={12} />
                    </a>
                  ) : null}
                  <Button
                    size="sm"
                    variant={item.my_submission ? "secondary" : "primary"}
                    onClick={() => setOpenId(openId === item.id ? null : item.id)}
                  >
                    {item.my_submission ? "Resubmit" : "Submit work"}
                  </Button>
                </div>
              </div>

              {item.my_submission?.feedback ? (
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-[var(--ui-text)]">
                  <strong>Instructor feedback:</strong> {item.my_submission.feedback}
                </div>
              ) : null}

              {openId === item.id ? (
                <form
                  onSubmit={(e) => void submitWork(e, item.id)}
                  className="space-y-2 border-t border-[var(--ui-border)] pt-3"
                >
                  <Textarea
                    rows={3}
                    placeholder="Write your notes, summary, or solution details…"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                  />
                  <Input
                    type="url"
                    placeholder="Optional HTTPS link (GitHub repo, Google Drive, or deployed demo)"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                  />
                  <div className="flex justify-end gap-2">
                    <Button type="button" size="sm" variant="secondary" onClick={() => setOpenId(null)}>
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" disabled={busy}>
                      <Send size={13} /> {busy ? "Submitting…" : "Submit"}
                    </Button>
                  </div>
                </form>
              ) : null}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
