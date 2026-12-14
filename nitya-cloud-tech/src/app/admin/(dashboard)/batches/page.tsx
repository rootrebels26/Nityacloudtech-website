"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  CalendarCheck,
  Check,
  ClipboardList,
  Megaphone,
  MessageSquare,
  Plus,
  Users,
} from "lucide-react";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  Input,
  Textarea,
  useToast,
} from "@/Components/ui";

type BatchItem = {
  id: number;
  course_id: number;
  course_slug: string | null;
  course_title: string | null;
  name: string;
  instructor_user_id: number | null;
  instructor_name: string | null;
  status: string;
  enrolled_students: number;
};

type BatchStudent = {
  enrollment_id: number;
  user_id: number;
  full_name: string;
  email: string | null;
  enrolled_at: string;
};

type AssignmentRow = {
  id: number;
  course_id: number;
  batch_id: number | null;
  title: string;
  description: string | null;
  due_at: string | null;
  max_score: number;
};

type SubmissionRow = {
  id: number;
  student_name: string;
  student_email: string | null;
  submission_text: string | null;
  submission_url: string | null;
  status: string;
  score: number | null;
  feedback: string | null;
  submitted_at: string;
};

export default function AdminBatchesLmsPage() {
  const pathname = usePathname();
  const basePath = pathname?.startsWith("/instructor") ? "/instructor" : "/admin";
  const { toast } = useToast();
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<number | null>(null);
  const [students, setStudents] = useState<BatchStudent[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [submissions, setSubmissions] = useState<Record<number, SubmissionRow[]>>({});
  const [loading, setLoading] = useState(true);

  const [announcement, setAnnouncement] = useState({ title: "", body: "" });
  const [assignmentForm, setAssignmentForm] = useState({
    title: "",
    description: "",
    max_score: 100,
    attachment_url: "",
  });
  const [attendanceDraft, setAttendanceDraft] = useState<Record<number, string>>({});
  const [newBatch, setNewBatch] = useState({ course_id: "", name: "", instructor_user_id: "" });
  const [courses, setCourses] = useState<{ id: number; title: string }[]>([]);
  const [instructors, setInstructors] = useState<{ id: number; full_name: string; email: string }[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);

  const loadBatches = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, cRes, uRes] = await Promise.all([
        fetch("/api/user/proxy/lms/batches", { cache: "no-store" }),
        fetch("/api/admin/proxy/courses", { cache: "no-store" }),
        fetch("/api/admin/proxy/users?role=INSTRUCTOR", { cache: "no-store" }),
      ]);
      if (bRes.ok) {
        const json = (await bRes.json()) as { items?: BatchItem[] };
        const list = json.items ?? [];
        setBatches(list);
        setSelectedBatchId((prev) => prev ?? list[0]?.id ?? null);
      }
      if (cRes.ok) {
        const json = (await cRes.json()) as { items?: { id: number; title: string }[] };
        setCourses(json.items ?? []);
      }
      if (uRes.ok) {
        setIsAdmin(true);
        const json = (await uRes.json()) as {
          items?: { id: number; full_name: string; email: string }[];
        };
        setInstructors(json.items ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadBatchDetails = useCallback(async (batch: BatchItem) => {
    const [sRes, aRes] = await Promise.all([
      fetch(`/api/user/proxy/lms/batches/${batch.id}/students`, { cache: "no-store" }),
      fetch(`/api/user/proxy/lms/assignments?batch_id=${batch.id}`, { cache: "no-store" }),
    ]);
    if (sRes.ok) {
      const sJson = (await sRes.json()) as { items?: BatchStudent[] };
      const rows = sJson.items ?? [];
      setStudents(rows);
      const defaults: Record<number, string> = {};
      for (const s of rows) defaults[s.user_id] = "present";
      setAttendanceDraft(defaults);
    }
    if (aRes.ok) {
      const aJson = (await aRes.json()) as { items?: AssignmentRow[] };
      setAssignments(aJson.items ?? []);
    }
  }, []);

  useEffect(() => {
    void loadBatches();
  }, [loadBatches]);

  const activeBatch = batches.find((b) => b.id === selectedBatchId) ?? null;

  useEffect(() => {
    if (activeBatch) void loadBatchDetails(activeBatch);
  }, [activeBatch, loadBatchDetails]);

  const createBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/user/proxy/lms/batches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        course_id: Number(newBatch.course_id),
        name: newBatch.name.trim(),
        instructor_user_id: newBatch.instructor_user_id
          ? Number(newBatch.instructor_user_id)
          : null,
      }),
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Could not create batch" });
      return;
    }
    toast({ tone: "success", title: "Batch & group chat created" });
    setNewBatch({ course_id: "", name: "", instructor_user_id: "" });
    await loadBatches();
  };

  const postAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBatch) return;
    const res = await fetch(`/api/user/proxy/lms/batches/${activeBatch.id}/announce`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: announcement.title.trim(),
        body: announcement.body.trim(),
        pin_in_chat: true,
      }),
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Announcement failed" });
      return;
    }
    toast({ tone: "success", title: "Announcement pinned in batch chat & sent to students" });
    setAnnouncement({ title: "", body: "" });
  };

  const createAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBatch) return;
    const res = await fetch("/api/user/proxy/lms/assignments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        course_id: activeBatch.course_id,
        batch_id: activeBatch.id,
        title: assignmentForm.title.trim(),
        description: assignmentForm.description.trim() || null,
        max_score: Number(assignmentForm.max_score) || 100,
        attachment_url: assignmentForm.attachment_url.trim() || null,
        notify_students: true,
      }),
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Assignment creation failed" });
      return;
    }
    toast({ tone: "success", title: "Assignment published to batch" });
    setAssignmentForm({ title: "", description: "", max_score: 100, attachment_url: "" });
    await loadBatchDetails(activeBatch);
  };

  const saveAttendance = async () => {
    if (!activeBatch || students.length === 0) return;
    const res = await fetch("/api/user/proxy/lms/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        course_id: activeBatch.course_id,
        batch_id: activeBatch.id,
        records: students.map((s) => ({
          student_user_id: s.user_id,
          status: attendanceDraft[s.user_id] || "present",
        })),
      }),
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Could not save attendance" });
      return;
    }
    toast({ tone: "success", title: "Batch attendance recorded" });
  };

  const loadSubs = async (assignmentId: number) => {
    const res = await fetch(`/api/user/proxy/lms/assignments/${assignmentId}/submissions`, {
      cache: "no-store",
    });
    if (res.ok) {
      const json = (await res.json()) as { items?: SubmissionRow[] };
      setSubmissions((prev) => ({ ...prev, [assignmentId]: json.items ?? [] }));
    }
  };

  const gradeSub = async (subId: number, assignmentId: number, score: number, feedback: string) => {
    const res = await fetch(`/api/user/proxy/lms/submissions/${subId}/grade`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ score, feedback, status: "graded" }),
    });
    if (res.ok) {
      toast({ tone: "success", title: "Submission graded" });
      await loadSubs(assignmentId);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
            Batches, Assignments &amp; Attendance
          </h1>
          <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
            Instructors manage only their assigned batches and enrolled learners. Admins oversee all
            cohorts.
          </p>
        </div>
        <Link href={`${basePath}/chat`}>
          <Button size="sm" variant="secondary">
            <MessageSquare size={14} /> Open Batch Chats
          </Button>
        </Link>
      </header>

      {isAdmin ? (
        <Card>
          <CardHeader title="Create new course batch" description="Auto-provisions an isolated batch group chat." />
          <form onSubmit={createBatch} className="grid gap-3 sm:grid-cols-4">
            <select
              required
              value={newBatch.course_id}
              onChange={(e) => setNewBatch((f) => ({ ...f, course_id: e.target.value }))}
              className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-3 py-2 text-sm text-[var(--ui-text)]"
            >
              <option value="">Select course…</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            <Input
              required
              placeholder="Batch name (e.g. Weekend Cohort Jan)"
              value={newBatch.name}
              onChange={(e) => setNewBatch((f) => ({ ...f, name: e.target.value }))}
            />
            <select
              value={newBatch.instructor_user_id}
              onChange={(e) => setNewBatch((f) => ({ ...f, instructor_user_id: e.target.value }))}
              className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-3 py-2 text-sm text-[var(--ui-text)]"
            >
              <option value="">Assign instructor (optional)</option>
              {instructors.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.full_name} ({i.email})
                </option>
              ))}
            </select>
            <Button type="submit">
              <Plus size={14} /> Create batch
            </Button>
          </form>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <Card className="overflow-hidden !p-0">
          <div className="border-b border-[var(--ui-border)] p-3">
            <h2 className="text-sm font-semibold text-[var(--ui-text)]">
              Batches ({batches.length})
            </h2>
          </div>
          <div className="divide-y divide-[var(--ui-border)]">
            {loading ? (
              <p className="p-4 text-xs text-[var(--ui-text-muted)]">Loading…</p>
            ) : batches.length === 0 ? (
              <p className="p-4 text-xs text-[var(--ui-text-muted)]">
                No batches assigned yet.
              </p>
            ) : (
              batches.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBatchId(b.id)}
                  className={`w-full px-3.5 py-3 text-left transition-colors ${
                    b.id === selectedBatchId
                      ? "bg-[var(--ui-accent)]/10 border-l-2 border-l-[var(--ui-accent)]"
                      : "hover:bg-[var(--ui-surface-2)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-[var(--ui-text)]">
                      {b.name}
                    </span>
                    <Badge tone="neutral">{b.enrolled_students} students</Badge>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-[var(--ui-text-muted)]">
                    {b.course_title}
                  </p>
                </button>
              ))
            )}
          </div>
        </Card>

        {activeBatch ? (
          <div className="space-y-4">
            <Card className="space-y-4">
              <CardHeader
                title={`${activeBatch.course_title} — ${activeBatch.name}`}
                description={`Instructor: ${activeBatch.instructor_name || "Unassigned"} · ${students.length} enrolled learners`}
              />
              <div className="grid gap-4 lg:grid-cols-2">
                <form onSubmit={postAnnouncement} className="space-y-2 rounded-xl border border-[var(--ui-border)] p-3.5">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ui-text)]">
                    <Megaphone size={13} className="text-[var(--ui-accent)]" /> Batch announcement
                  </p>
                  <Input
                    required
                    placeholder="Title"
                    value={announcement.title}
                    onChange={(e) => setAnnouncement((f) => ({ ...f, title: e.target.value }))}
                  />
                  <Textarea
                    required
                    rows={2}
                    placeholder="Message to pin in batch chat and notify students…"
                    value={announcement.body}
                    onChange={(e) => setAnnouncement((f) => ({ ...f, body: e.target.value }))}
                  />
                  <Button type="submit" size="sm">
                    Send announcement
                  </Button>
                </form>

                <form onSubmit={createAssignment} className="space-y-2 rounded-xl border border-[var(--ui-border)] p-3.5">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ui-text)]">
                    <ClipboardList size={13} className="text-[var(--ui-accent)]" /> New assignment
                  </p>
                  <Input
                    required
                    placeholder="Assignment title"
                    value={assignmentForm.title}
                    onChange={(e) => setAssignmentForm((f) => ({ ...f, title: e.target.value }))}
                  />
                  <Textarea
                    rows={2}
                    placeholder="Instructions & deliverables"
                    value={assignmentForm.description}
                    onChange={(e) =>
                      setAssignmentForm((f) => ({ ...f, description: e.target.value }))
                    }
                  />
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      min={1}
                      max={1000}
                      placeholder="Max score"
                      value={assignmentForm.max_score}
                      onChange={(e) =>
                        setAssignmentForm((f) => ({ ...f, max_score: Number(e.target.value) }))
                      }
                      className="w-28"
                    />
                    <Input
                      placeholder="Optional Drive/brief HTTPS link"
                      value={assignmentForm.attachment_url}
                      onChange={(e) =>
                        setAssignmentForm((f) => ({ ...f, attachment_url: e.target.value }))
                      }
                    />
                  </div>
                  <Button type="submit" size="sm">
                    Publish assignment
                  </Button>
                </form>
              </div>
            </Card>

            {/* Attendance */}
            <Card className="space-y-3">
              <CardHeader
                title="Batch roster & attendance"
                description="Mark attendance for today's live or workshop session."
                actions={
                  <Button size="sm" onClick={saveAttendance} disabled={students.length === 0}>
                    <CalendarCheck size={14} /> Save attendance
                  </Button>
                }
              />
              {students.length === 0 ? (
                <p className="text-xs text-[var(--ui-text-muted)]">
                  No students enrolled in this batch yet.
                </p>
              ) : (
                <div className="divide-y divide-[var(--ui-border)] text-sm">
                  {students.map((s) => (
                    <div key={s.user_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <div>
                        <span className="font-medium text-[var(--ui-text)]">{s.full_name}</span>
                        <span className="ml-2 text-xs text-[var(--ui-text-muted)]">{s.email}</span>
                      </div>
                      <select
                        value={attendanceDraft[s.user_id] || "present"}
                        onChange={(e) =>
                          setAttendanceDraft((d) => ({ ...d, [s.user_id]: e.target.value }))
                        }
                        className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-2.5 py-1 text-xs text-[var(--ui-text)]"
                      >
                        <option value="present">Present</option>
                        <option value="late">Late</option>
                        <option value="absent">Absent</option>
                        <option value="excused">Excused</option>
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Assignments & Submissions */}
            <Card className="space-y-3">
              <CardHeader title="Batch assignments & grading" />
              {assignments.length === 0 ? (
                <p className="text-xs text-[var(--ui-text-muted)]">No assignments created for this batch.</p>
              ) : (
                <div className="space-y-3">
                  {assignments.map((a) => (
                    <div key={a.id} className="rounded-xl border border-[var(--ui-border)] p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-semibold text-[var(--ui-text)]">{a.title}</h4>
                          <p className="text-xs text-[var(--ui-text-muted)]">
                            Max score: {a.max_score}
                          </p>
                        </div>
                        <Button size="sm" variant="secondary" onClick={() => void loadSubs(a.id)}>
                          <Users size={13} /> View submissions
                        </Button>
                      </div>
                      {submissions[a.id] ? (
                        <div className="mt-2 divide-y divide-[var(--ui-border)] border-t border-[var(--ui-border)] pt-2 text-xs">
                          {submissions[a.id].length === 0 ? (
                            <p className="py-2 text-[var(--ui-text-muted)]">No submissions yet.</p>
                          ) : (
                            submissions[a.id].map((sub) => (
                              <div key={sub.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                                <div>
                                  <p className="font-medium text-[var(--ui-text)]">
                                    {sub.student_name} ({sub.status})
                                  </p>
                                  {sub.submission_text ? (
                                    <p className="text-[var(--ui-text-muted)]">{sub.submission_text}</p>
                                  ) : null}
                                  {sub.submission_url ? (
                                    <a
                                      href={sub.submission_url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-[var(--ui-accent)] underline"
                                    >
                                      Open submitted link
                                    </a>
                                  ) : null}
                                </div>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => void gradeSub(sub.id, a.id, a.max_score, "Well done")}
                                >
                                  <Check size={12} />{" "}
                                  {sub.score !== null ? `Scored ${sub.score}/${a.max_score}` : `Approve (${a.max_score})`}
                                </Button>
                              </div>
                            ))
                          )}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        ) : null}
      </div>
    </div>
  );
}
