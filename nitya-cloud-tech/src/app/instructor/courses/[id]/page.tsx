"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ExternalLink, FileText, ListVideo, Upload } from "lucide-react";

import { TechLogo } from "@/Components/TechLogos";
import { UdemyCoursePlayer, type UdemyLecture } from "@/Components/courses/UdemyCoursePlayer";
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  SkeletonTable,
  buttonClasses,
} from "@/Components/ui";
import { useAdminApi } from "@/lib/adminApi";

type Material = {
  id: number;
  title: string;
  description: string | null;
  kind: string;
  external_url: string | null;
  has_file?: boolean;
  download_url?: string | null;
  is_pinned: boolean;
};

type Course = {
  id: number;
  slug: string;
  title: string;
  short_description?: string | null;
  logo_key?: string | null;
  status: string;
  materials?: Material[];
};

type Resource = {
  id: number;
  title: string;
  type: string;
  url?: string | null;
  description?: string | null;
};

type CourseClass = {
  id: number;
  title: string;
  description: string | null;
  resources: Resource[];
};

export default function InstructorViewLecturesPage() {
  const params = useParams<{ id: string }>();
  const courseId = Number(params.id);

  const courses = useAdminApi<{ items: Course[] }>("courses");
  const classesApi = useAdminApi<{ items: CourseClass[] }>(
    `courses/${courseId}/classes`,
    [courseId],
  );

  const course = courses.data?.items.find((c) => c.id === courseId) ?? null;
  const classes = classesApi.data?.items ?? [];

  const lectures: UdemyLecture[] = [
    ...(course?.materials ?? [])
      .filter((m) => m.kind === "recording" && Boolean(m.external_url))
      .map((m) => ({
        id: `mat-${m.id}`,
        title: m.title,
        url: m.external_url!,
        description: m.description,
        section: "Course Video",
      })),
    ...classes.flatMap((c) =>
      (c.resources ?? [])
        .filter((r) => r.type === "recording" && Boolean(r.url))
        .map((r) => ({
          id: `res-${r.id}`,
          title: r.title,
          url: r.url!,
          description: r.description || c.description,
          section: c.title,
        })),
    ),
  ];

  const notesMaterials = (course?.materials ?? []).filter(
    (m) => m.kind !== "recording",
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/instructor/courses"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ui-brand)] hover:underline"
          >
            <ArrowLeft size={13} /> Back to Courses
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            {course ? (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-1.5">
                <TechLogo nameOrSlug={course.logo_key || course.slug} className="h-full w-full" />
              </div>
            ) : null}
            <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
              {course?.title || "Course Lectures"}
            </h1>
            {course ? (
              <Badge tone={course.status === "published" ? "success" : "neutral"}>
                {course.status}
              </Badge>
            ) : null}
          </div>
          <p className="text-xs text-[var(--ui-text-muted)]">
            Student-view lecture player for your uploaded videos and descriptions.
          </p>
        </div>

        <Link href="/instructor/upload-lecture" className={buttonClasses({ size: "sm" })}>
          <Upload size={14} /> Upload Lecture
        </Link>
      </header>

      {courses.loading || classesApi.loading ? (
        <Card>
          <SkeletonTable rows={5} />
        </Card>
      ) : courses.error ? (
        <ErrorState description={courses.error} onRetry={courses.reload} />
      ) : !course ? (
        <EmptyState
          title="Course not found"
          description="This course is not assigned to your instructor account."
        />
      ) : lectures.length === 0 ? (
        <Card className="py-12">
          <div className="mx-auto max-w-md text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] text-[var(--ui-text-subtle)]">
              <ListVideo size={22} />
            </div>
            <h2 className="text-base font-semibold text-[var(--ui-text)]">
              No lectures uploaded yet
            </h2>
            <p className="mt-1 text-xs text-[var(--ui-text-muted)]">
              There are currently no video lectures uploaded for {course.title}. Add a lecture link and description to preview it here in Udemy-style student view.
            </p>
            <div className="mt-5">
              <Link href="/instructor/upload-lecture" className={buttonClasses({ size: "sm" })}>
                <Upload size={14} /> Upload First Lecture
              </Link>
            </div>
          </div>
        </Card>
      ) : (
        <UdemyCoursePlayer
          courseTitle={course.title}
          lectures={lectures}
          chatHref="/instructor/chat"
        />
      )}

      {notesMaterials.length > 0 ? (
        <Card>
          <CardHeader
            title="Course Notes &amp; Attachments"
            description="Optional notes links and PDFs shared with students in this course."
          />
          <ul className="divide-y divide-[var(--ui-border)] text-xs">
            {notesMaterials.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <FileText size={13} className="shrink-0 text-[var(--ui-text-muted)]" />
                    <span className="font-semibold text-[var(--ui-text)]">{m.title}</span>
                    <Badge tone="neutral">{m.kind}</Badge>
                  </div>
                  {m.description ? (
                    <p className="mt-0.5 text-[var(--ui-text-muted)]">{m.description}</p>
                  ) : null}
                </div>
                {m.external_url ? (
                  <a
                    href={m.external_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--ui-brand)] hover:underline"
                  >
                    Open <ExternalLink size={12} />
                  </a>
                ) : m.has_file || m.download_url ? (
                  <a
                    href={m.download_url || `/api/user/proxy/courses/${course?.slug}/materials/${m.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--ui-brand)] hover:underline"
                  >
                    Open PDF <ExternalLink size={12} />
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}
