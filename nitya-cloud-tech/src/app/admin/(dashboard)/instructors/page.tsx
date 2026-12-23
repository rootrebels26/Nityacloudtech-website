"use client";

import { useCallback, useEffect, useState } from "react";
import { GraduationCap, Plus, ShieldOff, Trash2, UserCheck } from "lucide-react";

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
  students_count: number;
  classes_count: number;
};

type CourseOpt = { id: number; title: string; type: string };

export default function AdminInstructorsPage() {
  const { toast } = useToast();
  const [instructors, setInstructors] = useState<InstructorRow[]>([]);
  const [courses, setCourses] = useState<CourseOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    phone: "",
    expertise: "",
    bio: "",
    course_ids: [] as number[],
  });

  const loadAll = useCallback(async () => {
    const [iRes, cRes] = await Promise.all([
      fetch("/api/admin/proxy/erp/instructors", { cache: "no-store" }),
      fetch("/api/admin/proxy/courses", { cache: "no-store" }),
    ]);
    if (iRes.ok) setInstructors(((await iRes.json()) as { items?: InstructorRow[] }).items ?? []);
    else setError("Could not load instructors.");
    if (cRes.ok) setCourses(((await cRes.json()) as { items?: CourseOpt[] }).items ?? []);
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetch("/api/admin/proxy/erp/instructors", { cache: "no-store" }),
      fetch("/api/admin/proxy/courses", { cache: "no-store" }),
    ]).then(async ([iRes, cRes]) => {
      if (!active) return;
      setLoading(false);
      if (iRes.ok) setInstructors(((await iRes.json()) as { items?: InstructorRow[] }).items ?? []);
      else setError("Could not load instructors.");
      if (cRes.ok) setCourses(((await cRes.json()) as { items?: CourseOpt[] }).items ?? []);
    });
    return () => {
      active = false;
    };
  }, []);

  const toggleId = (list: number[], id: number): number[] =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const createInstructor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password.length < 8) {
      toast({ tone: "error", title: "Password too short", description: "Enter at least 8 characters." });
      return;
    }
    setBusy(true);
    const res = await adminRequest("erp/instructors", "POST", {
      full_name: form.full_name.trim(),
      email: form.email.trim(),
      password: form.password,
      phone: form.phone.trim() || null,
      expertise: form.expertise.trim() || null,
      bio: form.bio.trim() || null,
      course_ids: form.course_ids,
    });
    setBusy(false);
    if (!res.ok) {
      toast({ tone: "error", title: "Could not create instructor", description: res.message });
      return;
    }
    toast({
      tone: "success",
      title: "Instructor created",
      description: "Instructor account created and ready to sign in.",
    });
    setForm({ full_name: "", email: "", password: "", phone: "", expertise: "", bio: "", course_ids: [] });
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
          Admin-only instructor onboarding with course scope assignment and activity metrics. No
          public instructor signup exists.
        </p>
      </header>

      <Card>
        <CardHeader
          title="Onboard new instructor"
          description="Creates an INSTRUCTOR account with password, bio, expertise, and course ownership."
        />
        <form onSubmit={createInstructor} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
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
              required
              type="password"
              minLength={8}
              placeholder="Password (min 8 chars)"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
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
          <div className="text-xs">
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
        <Card padded={false}>
          <div className="overflow-x-auto">
            <table className="min-w-full text-xs">
              <thead className="border-b border-[var(--ui-border)] bg-[var(--ui-surface-muted)] text-left uppercase text-[var(--ui-text-subtle)]">
                <tr>
                  <th className="px-4 py-3">Instructor Name</th>
                  <th className="px-4 py-3">Email Address</th>
                  <th className="px-4 py-3">Taken Course</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ui-border)]">
                {instructors.map((inst) => (
                  <tr key={inst.id} className="hover:bg-[var(--ui-surface-muted)]/60">
                    <td className="px-4 py-3 align-top">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[var(--ui-text)]">
                          {inst.full_name}
                        </span>
                        <Badge tone={inst.is_active ? "success" : "danger"}>
                          {inst.is_active ? "Active" : "Suspended"}
                        </Badge>
                      </div>
                      {inst.expertise ? (
                        <p className="mt-1 text-[11px] text-[var(--ui-accent)]">
                          {inst.expertise}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 align-top text-[var(--ui-text-muted)]">
                      <p>{inst.email}</p>
                      {inst.phone ? (
                        <p className="mt-0.5 text-[11px] text-[var(--ui-text-subtle)]">
                          {inst.phone}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 align-top">
                      {inst.assigned_courses.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {inst.assigned_courses.map((c) => (
                            <Badge key={c.id} tone="neutral">
                              {c.title}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[var(--ui-text-subtle)]">No courses assigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void toggleStatus(inst)}
                        >
                          {inst.is_active ? <ShieldOff size={12} /> : <UserCheck size={12} />}
                          {inst.is_active ? "Suspend" : "Reactivate"}
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => void deleteInstructor(inst)}
                        >
                          <Trash2 size={12} /> Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
