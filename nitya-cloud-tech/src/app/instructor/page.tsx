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

type InstructorOverview = {
  courses_count: number;
  batches_count: number;
  students_count: number;
  pending_submissions: number;
  batches: {
    id: number;
    name: string;
    course_title: string;
    enrolled_students: number;
  }[];
};

export default function InstructorOverviewPage() {
  const [data, setData] = useState<InstructorOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/user/proxy/lms/instructor/overview", {
        cache: "no-store",
      });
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

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
            Instructor console
          </h1>
          <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
            Scoped strictly to your assigned courses, cohorts, and learners.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/instructor/courses" className={buttonClasses({ variant: "secondary", size: "sm" })}>
            <BookOpen size={14} /> My courses
          </Link>
          <Link href="/instructor/batches" className={buttonClasses({ size: "sm" })}>
            <ClipboardList size={14} /> Manage batches &amp; LMS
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
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Assigned courses"
              value={data.courses_count}
              icon={<BookOpen size={16} />}
            />
            <StatCard
              label="Assigned batches"
              value={data.batches_count}
              icon={<ClipboardList size={16} />}
            />
            <StatCard
              label="Batch students"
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
              title="My assigned batches"
              description="Strictly scoped to the batches and students assigned to you."
              actions={
                <div className="flex gap-2">
                  <Link href="/instructor/batches" className={buttonClasses({ size: "sm" })}>
                    <ClipboardList size={14} /> Manage batches &amp; LMS
                  </Link>
                  <Link
                    href="/instructor/chat"
                    className={buttonClasses({ variant: "secondary", size: "sm" })}
                  >
                    <MessageSquare size={14} /> Batch chat
                  </Link>
                </div>
              }
            />
            {data.batches.length === 0 ? (
              <EmptyState
                title="No batches assigned yet"
                description="Ask an administrator to assign you to a course batch."
              />
            ) : (
              <div className="divide-y divide-[var(--ui-border)] text-sm">
                {data.batches.map((b) => (
                  <div key={b.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-medium text-[var(--ui-text)]">{b.name}</p>
                      <p className="text-xs text-[var(--ui-text-muted)]">{b.course_title}</p>
                    </div>
                    <Badge tone="neutral">{b.enrolled_students} students</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
