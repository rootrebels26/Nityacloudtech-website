"use client";

import { useState } from "react";
import { KeyRound, Plus, ShieldAlert, UserCheck, UserX } from "lucide-react";

import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  ErrorState,
  Input,
  SkeletonTable,
  useToast,
} from "@/Components/ui";
import { adminRequest, useAdminApi } from "@/lib/adminApi";

type Person = {
  id: number;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  last_login_at: string | null;
};

type UserDetail = {
  user: Person & { phone: string | null; must_change_password: boolean; created_at: string };
  enrollments: {
    id: number;
    course_id: number;
    course_title: string | null;
    status: string;
    enrolled_at: string;
  }[];
  subscriptions: {
    id: number;
    plan_name: string | null;
    status: string;
    current_period_end: string;
  }[];
  counts: { resumes: number; interviews: number };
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
  const { data, error, loading, reload } = useAdminApi<{ items: Person[] }>(
    roleFilter ? `users?role=${roleFilter}` : "users",
    [roleFilter],
  );
  const courses = useAdminApi<{ items: CourseOpt[] }>("courses");
  const plans = useAdminApi<{ items: PlanOpt[] }>("plans");

  const [form, setForm] = useState({ ...BLANK });
  const [busy, setBusy] = useState(false);
  const [resetBanner, setResetBanner] = useState<{ email: string; temp: string } | null>(null);

  const [selected, setSelected] = useState<UserDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [assignCourseId, setAssignCourseId] = useState("");
  const [assignBatchId, setAssignBatchId] = useState("");
  const [batchesList, setBatchesList] = useState<BatchOpt[]>([]);
  const [grantPlanId, setGrantPlanId] = useState("");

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
    const res = await adminRequest(`users/${person.id}`, "PATCH", { is_active: !person.is_active });
    if (!res.ok) {
      toast({ tone: "error", title: "Could not update account" });
      return;
    }
    toast({
      tone: "success",
      title: person.is_active ? "Account disabled" : "Account reactivated",
    });
    await reload();
    if (selected?.user.id === person.id) await openDetail(person.id);
  };

  const resetPassword = async (person: Person) => {
    const res = await adminRequest(`users/${person.id}/reset-password`, "POST", {});
    if (!res.ok) {
      toast({ tone: "error", title: "Password reset failed", description: res.message });
      return;
    }
    const body = res.data as { email: string; temporary_password: string };
    setResetBanner({ email: body.email, temp: body.temporary_password });
    toast({ tone: "success", title: "Temporary password generated" });
  };

  const openDetail = async (userId: number) => {
    setDetailLoading(true);
    try {
      const [response, bRes] = await Promise.all([
        fetch(`/api/admin/proxy/users/${userId}`, { cache: "no-store" }),
        fetch("/api/user/proxy/lms/batches", { cache: "no-store" }),
      ]);
      if (response.ok) {
        setSelected((await response.json()) as UserDetail);
      }
      if (bRes.ok) {
        const bJson = (await bRes.json()) as { items?: BatchOpt[] };
        setBatchesList(bJson.items ?? []);
      }
    } finally {
      setDetailLoading(false);
    }
  };

  const assignCourse = async () => {
    if (!selected || !assignCourseId) return;
    const res = await adminRequest(`users/${selected.user.id}/enrollments`, "POST", {
      course_id: Number(assignCourseId),
      batch_id: assignBatchId ? Number(assignBatchId) : null,
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Course assignment failed", description: res.message });
      return;
    }
    toast({ tone: "success", title: "Course assigned" });
    setAssignCourseId("");
    setAssignBatchId("");
    await openDetail(selected.user.id);
  };

  const revokeEnrollment = async (enrollmentId: number) => {
    if (!selected) return;
    const res = await adminRequest(
      `users/${selected.user.id}/enrollments/${enrollmentId}`,
      "DELETE",
    );
    if (!res.ok) {
      toast({ tone: "error", title: "Could not revoke enrollment" });
      return;
    }
    toast({ tone: "success", title: "Enrollment revoked" });
    await openDetail(selected.user.id);
  };

  const grantPlan = async () => {
    if (!selected || !grantPlanId) return;
    const res = await adminRequest(`users/${selected.user.id}/subscriptions`, "POST", {
      plan_id: Number(grantPlanId),
      days: 30,
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Plan grant failed", description: res.message });
      return;
    }
    toast({ tone: "success", title: "Subscription granted (30 days)" });
    setGrantPlanId("");
    await openDetail(selected.user.id);
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
          Students &amp; instructors
        </h1>
        <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
          Create instructor accounts with temporary passwords, reset credentials, toggle access, and
          manage student courses &amp; AI plans.
        </p>
      </header>

      {resetBanner ? (
        <Alert tone="warning" title="One-time temporary password generated">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Account: <strong>{resetBanner.email}</strong> · Temporary password:{" "}
              <code className="rounded bg-black/10 px-1.5 py-0.5 font-mono font-bold">
                {resetBanner.temp}
              </code>{" "}
              (user will be prompted to change it).
            </span>
            <Button size="sm" variant="secondary" onClick={() => setResetBanner(null)}>
              Dismiss
            </Button>
          </div>
        </Alert>
      ) : null}

      <Card>
        <CardHeader
          title="Create account (instructor / student / admin)"
          description="Public signup creates students only. Instructors are issued here."
        />
        <form onSubmit={create} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Input
              placeholder="Full name"
              value={form.full_name}
              required
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            />
            <Input
              type="email"
              placeholder="Email"
              value={form.email}
              required
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <Input
              type="password"
              placeholder="Temporary password (8+)"
              value={form.password}
              required
              minLength={8}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="h-10 w-full rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-sm text-[var(--ui-text)]"
            >
              <option value="INSTRUCTOR">Instructor</option>
              <option value="USER">Student</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs text-[var(--ui-text-muted)]">
              <input
                type="checkbox"
                checked={form.must_change_password}
                onChange={(e) => setForm({ ...form, must_change_password: e.target.checked })}
              />
              Require password change after first sign-in
            </label>
            <Button type="submit" size="sm" loading={busy}>
              <Plus size={14} /> Create account
            </Button>
          </div>
        </form>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <Card padded={false}>
          <div className="flex flex-wrap items-center justify-between gap-3 p-5 pb-3">
            <CardHeader title="Directory" />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="h-9 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-xs text-[var(--ui-text)]"
            >
              <option value="">All roles</option>
              <option value="INSTRUCTOR">Instructors</option>
              <option value="USER">Students</option>
              <option value="ADMIN">Admins</option>
            </select>
          </div>

          {loading ? (
            <div className="p-5 pt-0">
              <SkeletonTable rows={5} />
            </div>
          ) : error ? (
            <div className="p-5 pt-0">
              <ErrorState description={error} onRetry={reload} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="border-y border-[var(--ui-border)] bg-[var(--ui-surface-muted)] text-left text-xs uppercase text-[var(--ui-text-subtle)]">
                  <tr>
                    <th className="px-4 py-3">Person</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ui-border)]">
                  {(data?.items ?? []).map((person) => (
                    <tr key={person.id} className="hover:bg-[var(--ui-surface-muted)]">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => void openDetail(person.id)}
                          className="text-left hover:underline"
                        >
                          <p className="font-medium text-[var(--ui-text)]">{person.full_name}</p>
                          <p className="text-xs text-[var(--ui-text-subtle)]">{person.email}</p>
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          tone={
                            person.role === "INSTRUCTOR"
                              ? "brand"
                              : person.role === "USER"
                                ? "neutral"
                                : "info"
                          }
                        >
                          {person.role}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={person.is_active ? "success" : "danger"}>
                          {person.is_active ? "Active" : "Disabled"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void openDetail(person.id)}
                            className="text-xs font-medium text-[var(--ui-brand)] hover:underline"
                          >
                            Manage
                          </button>
                          <button
                            type="button"
                            onClick={() => void resetPassword(person)}
                            title="Reset password"
                            className="inline-flex items-center gap-1 text-xs text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
                          >
                            <KeyRound size={12} /> Reset
                          </button>
                          <button
                            type="button"
                            onClick={() => void toggle(person)}
                            className="inline-flex items-center gap-1 text-xs text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)]"
                          >
                            {person.is_active ? <UserX size={12} /> : <UserCheck size={12} />}
                            {person.is_active ? "Disable" : "Activate"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {data?.items.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-[var(--ui-text-subtle)]">
                        No accounts found.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Right: Selected user drill-down */}
        <Card className="h-fit space-y-4">
          <CardHeader
            title="Account drill-down"
            description="Click any person in the directory to manage courses & AI plans."
          />
          {detailLoading ? (
            <SkeletonTable rows={3} />
          ) : !selected ? (
            <p className="text-xs text-[var(--ui-text-muted)]">No person selected.</p>
          ) : (
            <div className="space-y-4">
              <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-3">
                <p className="text-sm font-semibold text-[var(--ui-text)]">
                  {selected.user.full_name}
                </p>
                <p className="text-xs text-[var(--ui-text-subtle)]">{selected.user.email}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge tone="brand">{selected.user.role}</Badge>
                  <Badge tone="neutral">{selected.counts.resumes} resumes</Badge>
                  <Badge tone="neutral">{selected.counts.interviews} interviews</Badge>
                  {selected.user.must_change_password ? (
                    <Badge tone="warning">
                      <ShieldAlert size={11} /> Temp password pending
                    </Badge>
                  ) : null}
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-semibold text-[var(--ui-text)]">
                  Course enrollments ({selected.enrollments.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={assignCourseId}
                    onChange={(e) => {
                      setAssignCourseId(e.target.value);
                      setAssignBatchId("");
                    }}
                    className="h-9 flex-1 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 text-xs text-[var(--ui-text)]"
                  >
                    <option value="">Select course to assign…</option>
                    {(courses.data?.items ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title} ({c.type})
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
