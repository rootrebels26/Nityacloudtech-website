"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  ClipboardList,
  MessageSquare,
  TrendingUp,
  Users,
} from "lucide-react";

import { TechLogo } from "@/Components/TechLogos";
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  SkeletonTable,
  StatCard,
  buttonClasses,
} from "@/Components/ui";

type InstructorCourseStudent = {
  id: number;
  full_name: string | null;
  email: string;
};

type InstructorCourseOverview = {
  id: number;
  slug: string;
  title: string;
  logo_key?: string | null;
  status: string;
  enrolled_students: number;
  students: InstructorCourseStudent[];
};

type InstructorOverview = {
  courses_count: number;
  batches_count: number;
  students_count: number;
  pending_submissions: number;
  courses?: InstructorCourseOverview[];
};

export default function InstructorOverviewPage() {
  const [data, setData] = useState<InstructorOverview | null>(null);
  const [instructorName, setInstructorName] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedCourseId, setExpandedCourseId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, sessionRes] = await Promise.all([
        fetch("/api/user/proxy/lms/instructor/overview", {
          cache: "no-store",
        }),
        fetch("/api/session", { cache: "no-store" }).catch(() => null),
      ]);
      if (sessionRes && sessionRes.ok) {
        const sJson = (await sessionRes.json().catch(() => ({}))) as {
          user?: { full_name?: string | null; email?: string | null };
        };
        const rawName = (sJson?.user?.full_name || "").trim();
        const fallbackEmailName = (sJson?.user?.email || "").split("@")[0] || "";
        if (rawName || fallbackEmailName) {
          setInstructorName(rawName || fallbackEmailName);
        }
      }
      if (res.status === 401) {
        window.location.href = "/login?next=/instructor/dashboard";
        return;
      }
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json?.error?.message || `Request failed (${res.status})`);
      }
      const json = (await res.json()) as InstructorOverview;
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load instructor console.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const refreshOnFocus = () => {
      if (document.visibilityState === "visible") {
        void load();
      }
    };
    window.addEventListener("focus", refreshOnFocus);
    document.addEventListener("visibilitychange", refreshOnFocus);
    return () => {
      window.removeEventListener("focus", refreshOnFocus);
      document.removeEventListener("visibilitychange", refreshOnFocus);
    };
  }, [load]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
            {instructorName ? `Welcome back, ${instructorName}` : "Welcome to Instructor Console"}
          </h1>
          <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
            Instructor console · Scoped strictly to your assigned courses and enrolled learners.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/instructor/courses" className={buttonClasses({ size: "sm" })}>
            <BookOpen size={14} /> My courses
          </Link>
        </div>
      </header>

      {loading ? (
        <Card>
          <SkeletonTable rows={5} />
        </Card>
      ) : error || !data ? (
        <ErrorState
          title="Could not load the instructor console"
          description={error ?? "No data returned by the LMS API."}
          onRetry={load}
        />
      ) : (
        <div className="space-y-4">
          <section className="grid gap-3 sm:grid-cols-3">
            <StatCard
              label="Assigned courses"
              value={data.courses_count}
              icon={<BookOpen size={16} />}
            />
            <StatCard
              label="Course students"
              value={data.students_count}
              icon={<Users size={16} />}
            />
            <StatCard
              label="Pending grading"
              value={data.pending_submissions}
              icon={<TrendingUp size={16} />}
            />
          </section>
          <Card>
            <CardHeader
              title="My assigned courses"
              description="Strictly scoped to the courses and students assigned to you."
              actions={
                <div className="flex gap-2">
                  <Link href="/instructor/courses" className={buttonClasses({ size: "sm" })}>
                    <BookOpen size={14} /> Manage courses
                  </Link>
                  <Link
                    href="/instructor/chat"
                    className={buttonClasses({ variant: "secondary", size: "sm" })}
                  >
                    <MessageSquare size={14} /> Course chat
                  </Link>
                </div>
              }
            />
            {!data.courses || data.courses.length === 0 ? (
              <EmptyState
                title="No courses assigned yet"
                description="Ask an administrator to assign you to a course."
              />
            ) : (
              <div className="divide-y divide-[var(--ui-border)] text-sm">
                {data.courses.map((c) => {
                  const isExpanded = expandedCourseId === c.id;
                  return (
                    <div key={c.id} className="py-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-1.5">
                            <TechLogo nameOrSlug={c.logo_key || c.slug} className="h-full w-full" />
                          </div>
                          <div>
                            <p className="font-semibold text-[var(--ui-text)]">{c.title}</p>
                            <p className="text-xs text-[var(--ui-text-muted)]">
                              {c.enrolled_students} enrolled{" "}
                              {c.enrolled_students === 1 ? "student" : "students"} ·{" "}
                              <span className="capitalize">{c.status}</span>
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedCourseId(isExpanded ? null : c.id)
                            }
                            className={buttonClasses({ variant: "secondary", size: "sm" })}
                          >
                            <Users size={13} />{" "}
                            {isExpanded ? "Hide students" : `View students (${c.enrolled_students})`}
                          </button>
                          <Link
                            href={`/instructor/courses/${c.id}`}
                            className={buttonClasses({ size: "sm" })}
                          >
                            Videos &amp; Room
                          </Link>
                          <Link
                            href="/instructor/chat"
                            className={buttonClasses({ variant: "secondary", size: "sm" })}
                          >
                            <MessageSquare size={13} /> Chat
                          </Link>
                        </div>
                      </div>

                      {isExpanded ? (
                        <div className="mt-3 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-3">
                          {c.students.length === 0 ? (
                            <p className="text-xs text-[var(--ui-text-muted)]">
                              No students enrolled in this course yet.
                            </p>
                          ) : (
                            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                              {c.students.map((st) => (
                                <div
                                  key={st.id}
                                  className="flex items-center justify-between rounded-md border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2 text-xs"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate font-semibold text-[var(--ui-text)]">
                                      {st.full_name || "Student"}
                                    </p>
                                    <p className="truncate text-[11px] text-[var(--ui-text-muted)]">
                                      {st.email}
                                    </p>
                                  </div>
                                  <Badge tone="success">Active</Badge>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
