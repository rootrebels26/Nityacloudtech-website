"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ExternalLink,
  KeyRound,
  Plus,
  RotateCcw,
  ShieldAlert,
  UserCheck,
  UserX,
} from "lucide-react";

import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  ErrorState,
  Input,
  SkeletonTable,
  buttonClasses,
  useToast,
} from "@/Components/ui";
import { adminRequest, inr, useAdminApi } from "@/lib/adminApi";

type EnrolledCourseSummary = {
  id: number;
  course_id: number;
  course_title: string | null;
  batch_id: number | null;
  batch_name: string | null;
};

type Person = {
  id: number;
  email: string;
  full_name: string;
  phone: string | null;
  role: string;
  is_active: boolean;
  total_paid: number;
  enrolled_courses_count: number;
  enrolled_courses: EnrolledCourseSummary[];
  has_active_trial: boolean;
  resume_credits_remaining: number | null;
  interview_minutes_remaining: number | null;
  last_login_at: string | null;
  created_at: string;
};

type UsersRes = {
  items: Person[];
  count: number;
  total: number;
  limit: number;
  offset: number;
};

type UserDetail = {
  user: Person & { phone: string | null; must_change_password: boolean; created_at: string };
  enrollments: {
    id: number;
    course_id: number;
    course_title: string | null;
    batch_name: string | null;
    status: string;
    enrolled_at: string;
  }[];
  subscriptions: {
    id: number;
    plan_name: string | null;
    status: string;
    current_period_end: string;
  }[];
  counts: { resumes: number; interviews: number; total_paid?: number };
};

type CourseOpt = { id: number; title: string; type: string };
type BatchOpt = { id: number; course_id: number; name: string };
type PlanOpt = { id: number; name: string };

const BLANK = {
  full_name: "",
  email: "",
  password: "",
  role: "INSTRUCTOR",
  must_change_password: true,
};

export default function AdminUsersPage() {
  const { toast } = useToast();
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [batchFilter, setBatchFilter] = useState("");
  const [trialFilter, setTrialFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const pageSize = 50;

  const query = useMemo(() => {
    const p = new URLSearchParams();
    p.set("limit", String(pageSize));
    p.set("offset", String(page * pageSize));
    if (roleFilter) p.set("role", roleFilter);
    if (statusFilter) p.set("status", statusFilter);
    if (courseFilter) p.set("course_id", courseFilter);
    if (batchFilter) p.set("batch_id", batchFilter);
    if (trialFilter) p.set("trial_active", trialFilter);
    if (search.trim()) p.set("q", search.trim());
    return p.toString();
  }, [roleFilter, statusFilter, courseFilter, batchFilter, trialFilter, search, page]);

  const { data, error, loading, reload } = useAdminApi<UsersRes>(`users?${query}`, [query]);
  const courses = useAdminApi<{ items: CourseOpt[] }>("courses");
  const batches = useAdminApi<{ items: BatchOpt[] }>("courses/batches");
  const plans = useAdminApi<{ items: PlanOpt[] }>("plans");

  const [form, setForm] = useState({ ...BLANK });
  const [busy, setBusy] = useState(false);
  const [resetBanner, setResetBanner] = useState<{ email: string; temp: string } | null>(null);

  const [selected, setSelected] = useState<UserDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [assignCourseId, setAssignCourseId] = useState("");
  const [assignBatchId, setAssignBatchId] = useState("");
  const [grantPlanId, setGrantPlanId] = useState("");

  const batchesList = batches.data?.items ?? [];

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const result = await adminRequest("users", "POST", form);
    setBusy(false);
    if (!result.ok) {
      toast({ tone: "error", title: "Account creation failed", description: result.message });
      return;
    }
    toast({ tone: "success", title: `${form.role} account created` });
    setForm({ ...BLANK });
    await reload();
  };

  const toggle = async (person: Person) => {
    const res = await adminRequest(`users/${person.id}`, "PATCH", {
      is_active: !person.is_active,
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Could not update account" });
      return;
    }
    toast({
      tone: "success",
      title: person.is_active ? "Account suspended" : "Account activated",
    });
    await reload();
    if (selected?.user.id === person.id) {
      await inspect(person.id);
    }
  };

  const inspect = async (userId: number) => {
    setDetailLoading(true);
    const res = await fetch(`/api/admin/proxy/users/${userId}`, { cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    setDetailLoading(false);
    if (!res.ok) {
      toast({
        tone: "error",
        title: "Could not load profile",
        description: (data as { error?: { message?: string } })?.error?.message || "Request failed.",
      });
      return;
    }
    setSelected(data as UserDetail);
  };

  const resetPassword = async (userId: number, email: string) => {
    const res = await adminRequest(`users/${userId}/reset-password`, "POST", {});
    if (!res.ok) {
      toast({ tone: "error", title: "Password reset failed", description: res.message });
      return;
    }
    const temp = (res.data as { temporary_password?: string })?.temporary_password ?? "";
    setResetBanner({ email, temp });
    toast({ tone: "success", title: "Temporary password issued" });
  };

  const assignCourse = async () => {
    if (!selected || !assignCourseId) return;
    const res = await adminRequest(`users/${selected.user.id}/enrollments`, "POST", {
      course_id: Number(assignCourseId),
      batch_id: assignBatchId ? Number(assignBatchId) : undefined,
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Enrollment failed", description: res.message });
      return;
    }
    setAssignCourseId("");
    setAssignBatchId("");
    toast({ tone: "success", title: "Course enrolled" });
    await inspect(selected.user.id);
    await reload();
  };

  const revokeEnrollment = async (enrollmentId: number) => {
    if (!selected) return;
    const res = await adminRequest(
      `users/${selected.user.id}/enrollments/${enrollmentId}`,
      "DELETE",
    );
    if (!res.ok) {
      toast({ tone: "error", title: "Revoke failed", description: res.message });
      return;
    }
    toast({ tone: "success", title: "Enrollment revoked" });
    await inspect(selected.user.id);
    await reload();
  };

  const grantPlan = async () => {
    if (!selected || !grantPlanId) return;
    const res = await adminRequest(`users/${selected.user.id}/subscriptions`, "POST", {
      plan_id: Number(grantPlanId),
      days: 30,
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Grant failed", description: res.message });
      return;
    }
    setGrantPlanId("");
    toast({ tone: "success", title: "30-day plan granted" });
    await inspect(selected.user.id);
    await reload();
  };

  const resetFilters = () => {
    setRoleFilter("");
    setStatusFilter("");
    setCourseFilter("");
    setBatchFilter("");
    setTrialFilter("");
    setSearch("");
    setPage(0);
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
          Students, Instructors &amp; Directory ({data?.total ?? 0})
        </h1>
        <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
          Search students, inspect enrollments &amp; AI balances, open full 10-tab profiles, or create instructor accounts.
        </p>
      </header>

      {resetBanner ? (
        <Alert tone="warning" title={`Temporary password for ${resetBanner.email}`}>
          <span className="font-mono font-semibold">{resetBanner.temp}</span> — Copy now; shown once.
        </Alert>
      ) : null}

      {/* Create user / instructor */}
      <Card>
        <CardHeader
          title="Create Student, Instructor or Staff Account"
          description="Instructors must be created by an Administrator (no public instructor signup)."
        />
        <form onSubmit={create} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Input
            placeholder="Full name"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            required
          />
          <Input
            type="email"
            placeholder="Email address"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            required
          />
          <Input
            type="password"
            placeholder="Temporary password (8+ chars)"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            minLength={8}
            required
          />
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="h-10 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-sm text-[var(--ui-text)]"
          >
            <option value="INSTRUCTOR">Instructor</option>
            <option value="USER">Student</option>
            <option value="STAFF">Staff</option>
          </select>
          <Button type="submit" size="sm" loading={busy}>
            <Plus size={14} /> Create account
          </Button>
        </form>
      </Card>

      {/* Search & Filter Bar */}
      <Card>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <Input
            placeholder="Search ID, name, email, phone…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(0);
            }}
            className="h-9 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2.5 text-xs text-[var(--ui-text)]"
          >
            <option value="">All roles</option>
            <option value="USER">Students</option>
            <option value="INSTRUCTOR">Instructors</option>
            <option value="ADMIN">Admins</option>
            <option value="STAFF">Staff</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(0);
            }}
            className="h-9 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2.5 text-xs text-[var(--ui-text)]"
          >
            <option value="">All statuses</option>
            <option value="active">Active only</option>
            <option value="inactive">Suspended only</option>
          </select>
          <select
            value={courseFilter}
            onChange={(e) => {
              setCourseFilter(e.target.value);
              setBatchFilter("");
              setPage(0);
            }}
            className="h-9 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2.5 text-xs text-[var(--ui-text)]"
          >
            <option value="">All courses</option>
            {(courses.data?.items ?? []).map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.title}
              </option>
            ))}
          </select>
          <select
            value={trialFilter}
            onChange={(e) => {
              setTrialFilter(e.target.value);
              setPage(0);
            }}
            className="h-9 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2.5 text-xs text-[var(--ui-text)]"
          >
            <option value="">All trial states</option>
            <option value="true">Active trial</option>
            <option value="false">No active trial</option>
          </select>
          <Button size="sm" variant="ghost" onClick={resetFilters}>
            <RotateCcw size={13} /> Clear filters
          </Button>
        </div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-3">
        {/* Directory table */}
        <Card padded={false} className="xl:col-span-2">
          {loading ? (
            <div className="p-5">
              <SkeletonTable rows={6} />
            </div>
          ) : error ? (
            <div className="p-5">
              <ErrorState description={error} onRetry={reload} />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full text-xs">
                  <thead className="border-b border-[var(--ui-border)] bg-[var(--ui-surface-muted)] text-left uppercase text-[var(--ui-text-subtle)]">
                    <tr>
                      <th className="px-4 py-3">Student / User</th>
                      <th className="px-4 py-3">Courses &amp; Batch</th>
                      <th className="px-4 py-3">AI Balances</th>
                      <th className="px-4 py-3">Paid</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ui-border)]">
                    {(data?.items ?? []).map((person) => (
                      <tr
                        key={person.id}
                        className="hover:bg-[var(--ui-surface-muted)]"
                      >
                        <td className="px-4 py-3">
                          <Link
                            href={`/admin/users/${person.id}`}
                            className="font-semibold text-[var(--ui-brand)] hover:underline"
                          >
                            #{person.id} · {person.full_name}
                          </Link>
                          <p className="text-[11px] text-[var(--ui-text-muted)]">
                            {person.email}
                            {person.phone ? ` · ${person.phone}` : ""}
                          </p>
                          <div className="mt-1 flex gap-1">
                            <Badge tone="neutral">{person.role}</Badge>
                            {person.has_active_trial ? (
                              <Badge tone="brand">Trial</Badge>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[var(--ui-text)]">
                          {person.enrolled_courses.length === 0 ? (
                            <span className="text-[var(--ui-text-subtle)]">—</span>
                          ) : (
                            <div className="space-y-0.5 max-w-[180px]">
                              {person.enrolled_courses.slice(0, 2).map((c) => (
                                <p key={c.id} className="truncate">
                                  {c.course_title}
                                  {c.batch_name ? ` (${c.batch_name})` : ""}
                                </p>
                              ))}
                              {person.enrolled_courses.length > 2 ? (
                                <p className="text-[10px] text-[var(--ui-text-subtle)]">
                                  +{person.enrolled_courses.length - 2} more
                                </p>
                              ) : null}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-[var(--ui-text-muted)] whitespace-nowrap">
                          <div>
                            Resumes:{" "}
                            <strong className="text-[var(--ui-text)]">
                              {person.resume_credits_remaining === null
                                ? "∞"
                                : person.resume_credits_remaining}
                            </strong>
                          </div>
                          <div>
                            Interview:{" "}
                            <strong className="text-[var(--ui-text)]">
                              {person.interview_minutes_remaining === null
                                ? "∞"
                                : `${person.interview_minutes_remaining}m`}
                            </strong>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-medium text-[var(--ui-text)] whitespace-nowrap">
                          {inr(person.total_paid)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={person.is_active ? "success" : "danger"}>
                            {person.is_active ? "Active" : "Suspended"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => void inspect(person.id)}
                            className="text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
                          >
                            Quick
                          </button>
                          <Link
                            href={`/admin/users/${person.id}`}
                            className="inline-flex items-center gap-0.5 font-medium text-[var(--ui-brand)] hover:underline"
                          >
                            Profile <ExternalLink size={11} />
                          </Link>
                        </td>
                      </tr>
                    ))}
                    {(data?.items ?? []).length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-8 text-center text-[var(--ui-text-subtle)]"
                        >
                          No matching students or staff found.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--ui-border)] px-4 py-2.5 text-xs text-[var(--ui-text-muted)]">
                <span>
                  Showing {(data?.total ?? 0) === 0 ? 0 : page * pageSize + 1}–
                  {Math.min((page + 1) * pageSize, data?.total ?? 0)} of {data?.total ?? 0}
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={page === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                  >
                    Prev
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={(page + 1) * pageSize >= (data?.total ?? 0)}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </Card>

        {/* Quick inspector panel */}
        <Card>
          <CardHeader
            title={selected ? selected.user.full_name : "Quick Inspector"}
            description={selected ? selected.user.email : "Select Quick on any row, or open the full 10-tab Profile."}
          />
          {detailLoading ? (
            <SkeletonTable rows={4} />
          ) : !selected ? (
            <p className="text-xs text-[var(--ui-text-subtle)]">
              Inspect a student for instant enrollment, subscription grants, and password resets — or open their full 10-tab profile for extra minutes, notes, coupons, and audit trails.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/admin/users/${selected.user.id}`}
                  className={buttonClasses({ size: "sm" })}
                >
                  <ExternalLink size={13} /> Open 10-Tab Profile
                </Link>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void toggle(selected.user)}
                >
                  {selected.user.is_active ? (
                    <>
                      <UserX size={13} /> Suspend
                    </>
                  ) : (
                    <>
                      <UserCheck size={13} /> Activate
                    </>
                  )}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void resetPassword(selected.user.id, selected.user.email)}
                >
                  <KeyRound size={13} /> Reset Password
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-2.5">
                  <p className="text-[var(--ui-text-subtle)]">Resumes built</p>
                  <p className="mt-0.5 text-base font-semibold text-[var(--ui-text)]">
                    {selected.counts.resumes}
                  </p>
                </div>
                <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-2.5">
                  <p className="text-[var(--ui-text-subtle)]">Interviews</p>
                  <p className="mt-0.5 text-base font-semibold text-[var(--ui-text)]">
                    {selected.counts.interviews}
                  </p>
                </div>
              </div>

              {selected.user.must_change_password ? (
                <div className="flex items-center gap-1.5 text-xs text-amber-500">
                  <ShieldAlert size={13} /> Must change password on next login
                </div>
              ) : null}

              <div>
                <p className="mb-1.5 text-xs font-semibold text-[var(--ui-text)]">
                  Course enrollments ({selected.enrollments.length})
                </p>
                <div className="flex gap-2">
                  <select
                    value={assignCourseId}
                    onChange={(e) => {
                      setAssignCourseId(e.target.value);
                      setAssignBatchId("");
                    }}
                    className="h-9 flex-1 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 text-xs text-[var(--ui-text)]"
                  >
                    <option value="">Assign course…</option>
                    {(courses.data?.items ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                  {assignCourseId ? (
                    <select
                      value={assignBatchId}
                      onChange={(e) => setAssignBatchId(e.target.value)}
                      className="h-9 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 text-xs text-[var(--ui-text)]"
                    >
                      <option value="">Default cohort</option>
                      {batchesList
                        .filter((b) => b.course_id === Number(assignCourseId))
                        .map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                    </select>
                  ) : null}
                  <Button size="sm" onClick={() => void assignCourse()} disabled={!assignCourseId}>
                    Assign
                  </Button>
                </div>
                <ul className="mt-2 space-y-1.5 text-xs">
                  {selected.enrollments.map((en) => (
                    <li
                      key={en.id}
                      className="flex items-center justify-between rounded border border-[var(--ui-border)] px-2.5 py-1.5"
                    >
                      <span className="truncate text-[var(--ui-text)]">
                        {en.course_title ?? `Course #${en.course_id}`} ({en.status})
                      </span>
                      {en.status === "active" ? (
                        <button
                          type="button"
                          onClick={() => void revokeEnrollment(en.id)}
                          className="text-[11px] text-[var(--ui-danger)] hover:underline"
                        >
                          Revoke
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-semibold text-[var(--ui-text)]">
                  AI plan subscriptions ({selected.subscriptions.length})
                </p>
                <div className="flex gap-2">
                  <select
                    value={grantPlanId}
                    onChange={(e) => setGrantPlanId(e.target.value)}
                    className="h-9 flex-1 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 text-xs text-[var(--ui-text)]"
                  >
                    <option value="">Select plan to grant (30d)…</option>
                    {(plans.data?.items ?? []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <Button size="sm" onClick={() => void grantPlan()} disabled={!grantPlanId}>
                    Grant
                  </Button>
                </div>
                <ul className="mt-2 space-y-1.5 text-xs">
                  {selected.subscriptions.map((sub) => (
                    <li
                      key={sub.id}
                      className="flex items-center justify-between rounded border border-[var(--ui-border)] px-2.5 py-1.5"
                    >
                      <span className="text-[var(--ui-text)]">{sub.plan_name ?? "Plan"}</span>
                      <span className="text-[var(--ui-text-subtle)]">
                        {sub.status} · {new Date(sub.current_period_end).toLocaleDateString("en-IN")}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
