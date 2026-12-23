"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, BookOpen, MessageSquare, PlayCircle } from "lucide-react";

import { TechLogo } from "@/Components/TechLogos";
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  SkeletonTable,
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
  access_expires_at: string | null;
  next_class: { title: string; starts_at: string } | null;
};

export default function MyCoursesPage() {
  const [items, setItems] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/user/proxy/enrollments", { cache: "no-store" });
      if (response.status === 401) {
        window.location.href = "/login";
        return;
      }
      const body = (await response.json().catch(() => ({}))) as { items?: Enrollment[] };
      if (!response.ok) {
        setError("Could not load your courses.");
        return;
      }
      setItems(body.items ?? []);
    } catch {
      setError("The learning API is unreachable.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">My courses</h1>
        <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
          Every course you have access to, with its current access status.
        </p>
      </header>

      {loading ? (
        <Card>
          <SkeletonTable rows={3} />
        </Card>
      ) : error ? (
        <ErrorState description={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<BookOpen size={18} />}
          title="No courses yet"
          description="Programs you purchase appear here. Course rooms include topics, recordings, materials and chat."
          action={
            <Link href="/courses" className={buttonClasses({ size: "sm" })}>
              Explore programs
            </Link>
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {items.map((course) => (
            <Card key={course.enrollment_id} className="flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-1.5">
                      <TechLogo nameOrSlug={course.slug} className="h-full w-full" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-semibold text-[var(--ui-text)]">
                        {course.title}
                      </h2>
                      <p className="mt-0.5 text-xs text-[var(--ui-text-subtle)]">
                        {course.duration || "Course"}
                      </p>
                    </div>
                  </div>
                  {course.type === "recorded" ? (
                    course.has_recording ? (
                      <Badge tone="success">Lectures Ready</Badge>
                    ) : (
                      <Badge tone="neutral">Soon</Badge>
                    )
                  ) : (
                    <Badge tone="brand">Group Chat</Badge>
                  )}
                </div>
                {course.access_expires_at ? (
                  <p className="mt-2 text-xs text-[var(--ui-text-subtle)]">
                    Access until {new Date(course.access_expires_at).toLocaleDateString("en-IN")}
                  </p>
                ) : null}
              </div>
              <div className="mt-4 flex items-center justify-end">
                <Link
                  href={`/dashboard/courses/${course.slug}`}
                  className={buttonClasses({ size: "sm" })}
                >
                  {course.type === "recorded" ? (
                    <>
                      <PlayCircle size={14} /> View Lectures <ArrowRight size={14} />
                    </>
                  ) : (
                    <>
                      <MessageSquare size={14} /> View Group <ArrowRight size={14} />
                    </>
                  )}
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
