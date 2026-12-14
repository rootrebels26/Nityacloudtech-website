"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, GraduationCap, Plus, ShieldOff, Trash2, UserCheck } from "lucide-react";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Input,
  SkeletonTable,
  Textarea,
  useToast,
} from "@/Components/ui";
import { adminRequest } from "@/lib/adminApi";

type InstructorRow = {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  is_active: boolean;
  bio: string | null;
  expertise: string | null;
  avatar_url: string | null;
  assigned_courses: { id: number; title: string }[];
  assigned_batches: { id: number; name: string; course_id: number }[];
  students_count: number;
  classes_count: number;
};

type CourseOpt = { id: number; title: string; type: string };
type BatchOpt = { id: number; course_id: number; name: string };

export default function AdminInstructorsPage() {
  const { toast } = useToast();
  const [instructors, setInstructors] = useState<InstructorRow[]>([]);
  const [courses, setCourses] = useState<CourseOpt[]>([]);
  const [batches, setBatches] = useState<BatchOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    expertise: "",
    bio: "",
    course_ids: [] as number[],
    batch_ids: [] as number[],
  });

  const loadAll = useCallback(async () => {
    const [iRes, cRes, bRes] = await Promise.all([
      fetch("/api/admin/proxy/erp/instructors", { cache: "no-store" }),
      fetch("/api/admin/proxy/courses", { cache: "no-store" }),
      fetch("/api/user/proxy/lms/batches", { cache: "no-store" }),
    ]);
    if (iRes.ok) setInstructors(((await iRes.json()) as { items?: InstructorRow[] }).items ?? []);
    else setError("Could not load instructors.");
    if (cRes.ok) setCourses(((await cRes.json()) as { items?: CourseOpt[] }).items ?? []);
    if (bRes.ok) setBatches(((await bRes.json()) as { items?: BatchOpt[] }).items ?? []);
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetch("/api/admin/proxy/erp/instructors", { cache: "no-store" }),
      fetch("/api/admin/proxy/courses", { cache: "no-store" }),
      fetch("/api/user/proxy/lms/batches", { cache: "no-store" }),
    ]).then(async ([iRes, cRes, bRes]) => {
      if (!active) return;
      setLoading(false);
      if (iRes.ok) setInstructors(((await iRes.json()) as { items?: InstructorRow[] }).items ?? []);
      else setError("Could not load instructors.");
      if (cRes.ok) setCourses(((await cRes.json()) as { items?: CourseOpt[] }).items ?? []);
      if (bRes.ok) setBatches(((await bRes.json()) as { items?: BatchOpt[] }).items ?? []);
    });
    return () => {
      active = false;
    };
  }, []);

  const toggleId = (list: number[], id: number): number[] =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const createInstructor = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await adminRequest("erp/instructors", "POST", {
      full_name: form.full_name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || null,
      expertise: form.expertise.trim() || null,
      bio: form.bio.trim() || null,
      course_ids: form.course_ids,
      batch_ids: form.batch_ids,
    });
    setBusy(false);
    if (!res.ok) {
      toast({ tone: "error", title: "Could not create instructor", description: res.message });
      return;
    }
    toast({
      tone: "success",
      title: "Instructor created",
      description: "Account configured with forced password change on first login.",
    });
    setForm({ full_name: "", email: "", phone: "", expertise: "", bio: "", course_ids: [], batch_ids: [] });
    await loadAll();
  };

  const toggleStatus = async (row: InstructorRow) => {
    const res = await adminRequest(`erp/instructors/${row.id}/profile`, "PATCH", {
      is_active: !row.is_active,
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Could not update status", description: res.message });
      return;
    }
    toast({ tone: "success", title: row.is_active ? "Instructor suspended" : "Instructor reactivated" });
    await loadAll();
  };

  const deleteInstructor = async (row: InstructorRow) => {
    if (!window.confirm(`Delete instructor "${row.full_name}"? Their assigned courses/batches will be unassigned.`)) {
      return;
    }
    const res = await adminRequest(`erp/instructors/${row.id}`, "DELETE");
    if (!res.ok) {
      toast({ tone: "error", title: "Could not delete instructor", description: res.message });
      return;
    }
    toast({ tone: "success", title: "Instructor deleted" });
    await loadAll();
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
          Instructor Management
        </h1>
        <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
          Admin-only instructor onboarding with course/batch scope assignment and activity metrics. No
          public instructor signup exists.
        </p>
      </header>

      <Card>
        <CardHeader
          title="Onboard new instructor"
          description="Creates an INSTRUCTOR account with bio, expertise, and batch ownership."
        />
        <form onSubmit={createInstructor} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              required
              placeholder="Full name"
              value={form.full_name}
              onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
            />
            <Input
              required
              type="email"
              placeholder="Email address"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
            <Input
              placeholder="Phone (optional)"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            />
            <Input
              placeholder="Expertise (e.g. AWS, Terraform, GenAI)"
              value={form.expertise}
              onChange={(e) => setForm((f) => ({ ...f, expertise: e.target.value }))}
            />
          </div>
          <Textarea
            rows={2}
            placeholder="Instructor bio / background summary…"
            value={form.bio}
            onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))}
          />
          <div className="grid gap-4 md:grid-cols-2 text-xs">
            <div>
              <p className="mb-1.5 font-semibold text-[var(--ui-text)]">Assign courses</p>
              <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-[var(--ui-border)] p-2">
                {courses.map((c) => {
                  const active = form.course_ids.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        setForm((f) => ({ ...f, course_ids: toggleId(f.course_ids, c.id) }))
                      }
                      className={`rounded-md border px-2 py-1 ${
                        active
                          ? "border-[var(--ui-accent)] bg-[var(--ui-accent)]/15 text-[var(--ui-text)]"
                          : "border-[var(--ui-border)] text-[var(--ui-text-muted)]"
                      }`}
                    >
                      {c.title}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <p className="mb-1.5 font-semibold text-[var(--ui-text)]">Assign batches</p>
              <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-[var(--ui-border)] p-2">
                {batches.map((b) => {
                  const active = form.batch_ids.includes(b.id);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() =>
                        setForm((f) => ({ ...f, batch_ids: toggleId(f.batch_ids, b.id) }))
                      }
                      className={`rounded-md border px-2 py-1 ${
                        active
                          ? "border-[var(--ui-accent)] bg-[var(--ui-accent)]/15 text-[var(--ui-text)]"
                          : "border-[var(--ui-border)] text-[var(--ui-text-muted)]"
                      }`}
                    >
                      {b.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <Button type="submit" loading={busy}>
            <Plus size={14} /> Create Instructor Account
          </Button>
        </form>
      </Card>

      {loading ? (
        <Card>
          <SkeletonTable rows={3} />
        </Card>
      ) : error ? (
        <ErrorState description={error} onRetry={loadAll} />
      ) : instructors.length === 0 ? (
        <Card>
          <EmptyState icon={<GraduationCap size={20} />} title="No instructors created yet" />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {instructors.map((inst) => (
            <Card key={inst.id} className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-semibold text-[var(--ui-text)]">
                      {inst.full_name}
                    </h2>
                    <Badge tone={inst.is_active ? "success" : "danger"}>
                      {inst.is_active ? "Active" : "Suspended"}
                    </Badge>
                  </div>
                  <p className="text-xs text-[var(--ui-text-muted)]">
                    {inst.email} {inst.phone ? `· ${inst.phone}` : ""}
                  </p>
                  {inst.expertise ? (
                    <p className="mt-1 text-xs font-medium text-[var(--ui-accent)]">
                      {inst.expertise}
                    </p>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="secondary" onClick={() => void toggleStatus(inst)}>
                    {inst.is_active ? <ShieldOff size={12} /> : <UserCheck size={12} />}
                    {inst.is_active ? "Suspend" : "Reactivate"}
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => void deleteInstructor(inst)}>
                    <Trash2 size={12} /> Delete
                  </Button>
                </div>
              </div>
              {inst.bio ? (
                <p className="text-xs text-[var(--ui-text-muted)]">{inst.bio}</p>
              ) : null}
              <div className="flex flex-wrap gap-3 text-xs text-[var(--ui-text-muted)] border-t border-[var(--ui-border)] pt-2">
                <span className="flex items-center gap-1">
                  <CheckCircle2 size={12} /> {inst.assigned_courses.length} courses
                </span>
                <span>{inst.assigned_batches.length} batches</span>
                <span>{inst.students_count} active learners</span>
                <span>{inst.classes_count} scheduled classes</span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
