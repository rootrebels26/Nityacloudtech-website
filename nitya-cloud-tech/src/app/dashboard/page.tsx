"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Sparkles,
  Wallet,
} from "lucide-react";

import { TargetedAnnouncementsBanner } from "@/Components/lms/TargetedAnnouncementsBanner";
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  ProgressBar,
  SkeletonTable,
  StatCard,
  buttonClasses,
} from "@/Components/ui";

type Enrollment = {
  enrollment_id: number;
  slug: string;
  title: string;
  type: string;
  duration: string | null;
  has_recording: boolean;
  unread_messages?: number;
  next_class: { title: string; starts_at: string } | null;
};

type Usage = {
  product_code: string;
  plan: string | null;
  status: string;
  resumes_used: number;
  resumes_limit: number | null;
  minutes_used: number;
  minutes_limit: number | null;
  resets_on: string;
};

const PRODUCTS: Record<string, string> = {
  RESUME_BUILDER: "AI Resume Builder",
  INTERVIEW_COACH: "AI Interview Coach",
  COMBO: "Career Pro bundle",
};

async function getJson<T>(path: string): Promise<T | null> {
  const response = await fetch(`/api/user/proxy/${path}`, { cache: "no-store" });
  if (response.status === 401) {
    window.location.href = "/login";
    return null;
  }
  if (!response.ok) return null;
  return (await response.json()) as T;
}

export default function DashboardPage() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [usage, setUsage] = useState<Record<string, Usage> | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const [enrolled, spend] = await Promise.all([
        getJson<{ items: Enrollment[] }>("enrollments"),
        getJson<Record<string, Usage>>("usage"),
      ]);
      setEnrollments(enrolled?.items ?? []);
      setUsage(spend);
      if (!enrolled && !spend) setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const nextClass = enrollments.find((course) => course.next_class)?.next_class ?? null;
  const unread = enrollments.reduce((total, course) => total + (course.unread_messages ?? 0), 0);
  const activePlans = Object.values(usage ?? {}).filter((item) => item.status !== "inactive");

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
            My learning
          </h1>
          <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
            Your courses, live classes and AI tools — all in one place.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/programs" className={buttonClasses({ variant: "secondary", size: "sm" })}>
            Browse programs
          </Link>
          <Link href="/dashboard/ai-resume-builder" className={buttonClasses({ size: "sm" })}>
            <Sparkles size={14} /> Build a resume
          </Link>
        </div>
      </header>

      <TargetedAnnouncementsBanner />

      {loading ? (
        <Card>
          <SkeletonTable rows={4} />
        </Card>
      ) : failed ? (
        <ErrorState
          title="Could not load your dashboard"
          description="The learning API did not respond. Please retry."
          onRetry={load}
        />
      ) : (
        <>
          <section aria-label="Summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Enrolled courses"
              value={String(enrollments.length)}
              icon={<BookOpen size={16} />}
            />
            <StatCard
              label="Next live class"
              value={nextClass ? new Date(nextClass.starts_at).toLocaleDateString("en-IN") : "—"}
              hint={nextClass ? nextClass.title : "No class scheduled yet"}
              icon={<CalendarClock size={16} />}
            />
            <StatCard
              label="Unread course messages"
              value={String(unread)}
              hint={unread > 0 ? "Open a course room to catch up" : "You are up to date"}
              icon={<BookOpen size={16} />}
            />
            <StatCard
              label="Active AI plans"
              value={String(activePlans.length)}
              hint={activePlans.length ? "Usage resets monthly" : "No active plan yet"}
              icon={<Wallet size={16} />}
            />
          </section>

          <Card padded={false}>
            <div className="p-5 pb-0">
              <CardHeader
                title="My courses"
                description="Open a course room for topics, recordings, materials and chat."
                actions={
                  <Link
                    href="/dashboard/courses"
                    className="text-xs font-medium text-[var(--ui-brand)] hover:underline"
                  >
                    View all
                  </Link>
                }
              />
            </div>

            {enrollments.length === 0 ? (
              <div className="p-5 pt-2">
                <EmptyState
                  icon={<BookOpen size={18} />}
                  title="No course yet"
                  description="Once you enrol in a program it appears here with its classes, recordings and chat."
                  action={
                    <Link href="/programs" className={buttonClasses({ size: "sm" })}>
                      Explore programs <ArrowRight size={14} />
                    </Link>
                  }
                />
              </div>
            ) : (
              <ul className="divide-y divide-[var(--ui-border)]">
                {enrollments.map((course) => (
                  <li key={course.enrollment_id}>
                    <Link
                      href={`/dashboard/courses/${course.slug}`}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-[var(--ui-surface-muted)]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[var(--ui-text)]">
                          {course.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--ui-text-subtle)]">
                          {course.type} · {course.duration || "self-paced"}
                          {course.next_class
                            ? ` · next class ${new Date(
                                course.next_class.starts_at,
                              ).toLocaleString("en-IN")}`
                            : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {course.has_recording ? (
                          <Badge tone="success">Recordings ready</Badge>
                        ) : (
                          <Badge tone="neutral">Recordings soon</Badge>
                        )}
                        {course.unread_messages ? (
                          <Badge tone="brand">{course.unread_messages} new</Badge>
                        ) : null}
                        <ArrowRight size={16} className="text-[var(--ui-text-subtle)]" />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader
              title="AI tool usage"
              description="Counts come from the server: a generation or interview minute is only counted once it succeeds."
              actions={
                <Link
                  href="/dashboard/billing"
                  className="text-xs font-medium text-[var(--ui-brand)] hover:underline"
                >
                  Billing &amp; usage
                </Link>
              }
            />
            {!usage ? (
              <p className="text-sm text-[var(--ui-text-muted)]">No AI plan activity yet.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {Object.entries(usage).map(([code, item]) => (
                  <div
                    key={code}
                    className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[var(--ui-text)]">
                        {PRODUCTS[code] ?? code}
                      </p>
                      <Badge tone={item.status === "inactive" ? "neutral" : "success"}>
                        {item.plan ?? item.status}
                      </Badge>
                    </div>
                    <div className="mt-3 space-y-3">
                      <Progress value={item.resumes_used} limit={item.resumes_limit} label="Resume generations" />
                      <Progress value={item.minutes_used} limit={item.minutes_limit} label="Interview minutes" />
                    </div>
                    <p className="mt-2 text-[11px] text-[var(--ui-text-subtle)]">
                      Resets on {new Date(item.resets_on).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

function Progress({
  value,
  limit,
  label,
}: {
  value: number;
  limit: number | null;
  label: string;
}) {
  const percent = limit && limit > 0 ? (value / limit) * 100 : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-xs text-[var(--ui-text-muted)]">
        <span>{label}</span>
        <span className="font-medium text-[var(--ui-text)]">
          {value}
          {limit !== null ? ` / ${limit}` : " / unlimited"}
        </span>
      </div>
      {limit !== null ? <ProgressBar value={percent} /> : null}
    </div>
  );
}
