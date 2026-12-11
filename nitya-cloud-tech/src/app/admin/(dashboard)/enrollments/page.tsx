"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { RefreshCcw, RotateCcw } from "lucide-react";

import {
  Badge,
  Button,
  Card,
  ErrorState,
  Input,
  SkeletonTable,
  useToast,
} from "@/Components/ui";
import { adminRequest, useAdminApi } from "@/lib/adminApi";

type EnrollmentRow = {
  id: number;
  course_id: number;
  course: string | null;
  batch_id: number | null;
  batch_name: string | null;
  status: string;
  enrolled_at: string;
  access_expires_at: string | null;
  whatsapp_granted: boolean;
  user_id: number | null;
  student_name: string | null;
  student_email: string | null;
  guest_customer_id: number | null;
  order_ref: string | null;
};

type EnrollmentsRes = {
  items: EnrollmentRow[];
  total: number;
  limit: number;
  offset: number;
};

type CourseOpt = { id: number; title: string };
type BatchOpt = { id: number; course_id: number; name: string };

const STATUS_TONE: Record<string, "success" | "warning" | "danger" | "neutral"> = {
  active: "success",
  suspended: "warning",
  revoked: "danger",
};

export default function AdminEnrollmentsPage() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [courseId, setCourseId] = useState("");
  const [batchId, setBatchId] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  const pageSize = 40;

  const query = useMemo(() => {
    const p = new URLSearchParams();
    p.set("limit", String(pageSize));
    p.set("offset", String(page * pageSize));
    if (search.trim()) p.set("q", search.trim());
    if (courseId) p.set("course_id", courseId);
    if (batchId) p.set("batch_id", batchId);
    if (status) p.set("status", status);
    return p.toString();
  }, [search, courseId, batchId, status, page]);

  const { data, error, loading, reload } = useAdminApi<EnrollmentsRes>(
    `enrollments?${query}`,
    [query],
  );
  const courses = useAdminApi<{ items: CourseOpt[] }>("courses");
  const batches = useAdminApi<{ items: BatchOpt[] }>("courses/batches");

  const patchEnrollment = async (
    row: EnrollmentRow,
    payload: { batch_id?: number; status?: string; extend_days?: number },
    okMsg: string,
  ) => {
    if (!row.user_id) {
      toast({ tone: "error", title: "Guest enrollment", description: "Link to a registered student account to modify batch/access." });
      return;
    }
    const res = await adminRequest(
      `users/${row.user_id}/enrollments/${row.id}`,
      "PATCH",
      payload,
    );
    if (!res.ok) {
      toast({ tone: "error", title: "Update failed", description: res.message });
      return;
    }
    toast({ tone: "success", title: okMsg });
    await reload();
  };

  const allBatches = batches.data?.items ?? [];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
            Course &amp; Batch Enrollments ({data?.total ?? 0})
          </h1>
          <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
            Transfer students between batches, extend seat access, or suspend/reactivate course seats.
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => void reload()}>
          <RefreshCcw size={14} /> Refresh
        </Button>
      </header>

      <Card>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Input
            placeholder="Search student name or email…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
          <select
            value={courseId}
            onChange={(e) => {
              setCourseId(e.target.value);
              setBatchId("");
              setPage(0);
            }}
            className="h-9 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-xs text-[var(--ui-text)]"
          >
            <option value="">All courses</option>
            {(courses.data?.items ?? []).map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.title}
              </option>
            ))}
          </select>
          <select
            value={batchId}
            onChange={(e) => {
              setBatchId(e.target.value);
              setPage(0);
            }}
            className="h-9 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-xs text-[var(--ui-text)]"
          >
            <option value="">All batches</option>
            {allBatches
              .filter((b) => !courseId || b.course_id === Number(courseId))
              .map((b) => (
                <option key={b.id} value={String(b.id)}>
                  {b.name}
                </option>
              ))}
          </select>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(0);
            }}
            className="h-9 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-xs text-[var(--ui-text)]"
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="revoked">Revoked</option>
          </select>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setSearch("");
              setCourseId("");
              setBatchId("");
              setStatus("");
              setPage(0);
            }}
          >
            <RotateCcw size={13} /> Clear
          </Button>
        </div>
      </Card>

      <Card padded={false}>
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
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Course</th>
                    <th className="px-4 py-3">Assigned Batch</th>
                    <th className="px-4 py-3">Status &amp; Expiry</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ui-border)]">
                  {(data?.items ?? []).map((row) => {
                    const courseBatches = allBatches.filter((b) => b.course_id === row.course_id);
                    return (
                      <tr key={row.id} className="hover:bg-[var(--ui-surface-muted)]">
                        <td className="px-4 py-3">
                          <div className="font-medium text-[var(--ui-text)]">
                            {row.user_id ? (
                              <Link
                                href={`/admin/users/${row.user_id}`}
                                className="text-[var(--ui-brand)] hover:underline"
                              >
                                {row.student_name ?? `User #${row.user_id}`}
                              </Link>
                            ) : (
                              row.student_name ?? `Guest #${row.guest_customer_id}`
                            )}
                          </div>
                          <p className="text-[11px] text-[var(--ui-text-muted)]">
                            {row.student_email ?? "—"} {row.order_ref ? `· ${row.order_ref}` : ""}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[var(--ui-text)]">
                          {row.course ?? `Course #${row.course_id}`}
                        </td>
                        <td className="px-4 py-3">
                          {row.user_id && courseBatches.length > 0 ? (
                            <select
                              value={row.batch_id ?? ""}
                              onChange={(e) => {
                                if (!e.target.value) return;
                                void patchEnrollment(
                                  row,
                                  { batch_id: Number(e.target.value) },
                                  "Student transferred to batch",
                                );
                              }}
                              className="h-8 rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 text-xs text-[var(--ui-text)]"
                            >
                              <option value="">Default cohort</option>
                              {courseBatches.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-[var(--ui-text-muted)]">
                              {row.batch_name ?? "Default"}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Badge tone={STATUS_TONE[row.status] ?? "neutral"}>{row.status}</Badge>
                            {row.whatsapp_granted ? (
                              <span className="text-[10px] text-[var(--ui-success)]">Group ready</span>
                            ) : null}
                          </div>
                          <p className="mt-1 text-[11px] text-[var(--ui-text-subtle)]">
                            Enrolled {new Date(row.enrolled_at).toLocaleDateString("en-IN")}
                            {row.access_expires_at
                              ? ` · Exp ${new Date(row.access_expires_at).toLocaleDateString("en-IN")}`
                              : " · Lifetime"}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                          {row.user_id ? (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  void patchEnrollment(
                                    row,
                                    { extend_days: 30 },
                                    "Extended course access by 30 days",
                                  )
                                }
                                className="text-[var(--ui-brand)] hover:underline"
                              >
                                +30d
                              </button>
                              {row.status === "active" ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void patchEnrollment(
                                      row,
                                      { status: "suspended" },
                                      "Enrollment suspended",
                                    )
                                  }
                                  className="text-amber-500 hover:underline"
                                >
                                  Suspend
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void patchEnrollment(
                                      row,
                                      { status: "active" },
                                      "Enrollment reactivated",
                                    )
                                  }
                                  className="text-[var(--ui-success)] hover:underline"
                                >
                                  Activate
                                </button>
                              )}
                            </>
                          ) : (
                            <span className="text-[var(--ui-text-subtle)]">Guest</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {(data?.items ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-[var(--ui-text-subtle)]">
                        No enrollments match these filters.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-[var(--ui-border)] px-4 py-2.5 text-xs text-[var(--ui-text-muted)]">
              <span>
                Showing {(page * pageSize) + 1}–{Math.min((page + 1) * pageSize, data?.total ?? 0)} of{" "}
                {data?.total ?? 0}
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
    </div>
  );
}
