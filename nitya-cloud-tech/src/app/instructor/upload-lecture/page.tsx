"use client";

import Link from "next/link";
import { useState } from "react";
import {
  BookOpen,
  FileText,
  Link2,
  PlayCircle,
  Trash2,
  Upload,
  Users,
} from "lucide-react";

import { TechLogo } from "@/Components/TechLogos";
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
  buttonClasses,
  useToast,
} from "@/Components/ui";
import { adminRequest, useAdminApi } from "@/lib/adminApi";

type Material = {
  id: number;
  title: string;
  description: string | null;
  kind: string;
  external_url: string | null;
  is_pinned: boolean;
};

type AssignedCourse = {
  id: number;
  slug: string;
  title: string;
  logo_key?: string | null;
  status: string;
  enrolled_students?: number;
  materials: Material[];
};

export default function InstructorUploadLecturePage() {
  const { toast } = useToast();
  const { data, error, loading, reload } = useAdminApi<{ items: AssignedCourse[] }>("courses");
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);

  const [lectureTitle, setLectureTitle] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [description, setDescription] = useState("");
  const [notesUrl, setNotesUrl] = useState("");
  const [notesFile, setNotesFile] = useState<File | null>(null);
  const [pinLecture, setPinLecture] = useState(false);
  const [busy, setBusy] = useState(false);

  const courses = data?.items ?? [];
  const activeCourse =
    courses.find((c) => c.id === selectedCourseId) ?? courses[0] ?? null;

  const uploadLecture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourse) return;
    const title = lectureTitle.trim();
    const url = videoUrl.trim();
    if (!title || !url) {
      toast({
        tone: "error",
        title: "Missing lecture details",
        description: "Please provide both a lecture title and a Bunny Stream video link.",
      });
      return;
    }

    setBusy(true);
    const videoRes = await adminRequest(`courses/${activeCourse.id}/materials`, "POST", {
      title,
      kind: "recording",
      external_url: url,
      description: description.trim() || undefined,
      is_public: false,
      is_pinned: pinLecture,
    });

    if (!videoRes.ok) {
      setBusy(false);
      toast({
        tone: "error",
        title: "Could not save lecture",
        description: videoRes.message,
      });
      return;
    }

    // Optional notes link (if provided)
    if (notesUrl.trim()) {
      const notesLinkRes = await adminRequest(
        `courses/${activeCourse.id}/materials`,
        "POST",
        {
          title: `${title} — Notes`,
          kind: "pdf",
          external_url: notesUrl.trim(),
          description: description.trim() || undefined,
          is_public: false,
          is_pinned: false,
        },
      );
      if (!notesLinkRes.ok) {
        toast({
          tone: "error",
          title: "Video saved, but notes link failed",
          description: notesLinkRes.message,
        });
      }
    }

    // Optional notes file upload (if selected)
    if (notesFile) {
      const fd = new FormData();
      fd.append("file", notesFile);
      fd.append("title", `${title} — ${notesFile.name}`);
      fd.append("kind", "pdf");
      fd.append("is_public", "false");
      const fileRes = await adminRequest(`courses/${activeCourse.id}/materials`, "POST", fd);
      if (!fileRes.ok) {
        toast({
          tone: "error",
          title: "Video saved, but notes file upload failed",
          description: fileRes.message,
        });
      }
    }

    setBusy(false);
    setLectureTitle("");
    setVideoUrl("");
    setDescription("");
    setNotesUrl("");
    setNotesFile(null);
    setPinLecture(false);
    toast({
      tone: "success",
      title: `Lecture uploaded to ${activeCourse.title}`,
    });
    await reload();
  };

  const removeMaterial = async (courseId: number, materialId: number) => {
    const res = await adminRequest(`courses/${courseId}/materials/${materialId}`, "DELETE");
    if (!res.ok) {
      toast({ tone: "error", title: "Could not remove lecture", description: res.message });
      return;
    }
    toast({ tone: "success", title: "Lecture removed" });
    await reload();
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
            Upload Lecture
          </h1>
          <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
            Select a course below to upload a Bunny Stream lecture link, description, and optional notes.
          </p>
        </div>
        <Link href="/instructor/courses" className={buttonClasses({ variant: "secondary", size: "sm" })}>
          <BookOpen size={14} /> All My Courses
        </Link>
      </header>

      {loading ? (
        <Card>
          <SkeletonTable rows={4} />
        </Card>
      ) : error ? (
        <ErrorState description={error} onRetry={reload} />
      ) : courses.length === 0 ? (
        <EmptyState
          title="No courses assigned yet"
          description="Ask an administrator to assign you to a course before uploading lectures."
        />
      ) : (
        <>
          {/* Step 1: Course Cards */}
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => {
              const isSelected = activeCourse?.id === course.id;
              const videoCount = course.materials.filter((m) => m.kind === "recording").length;
              return (
                <div
                  key={course.id}
                  className={`flex flex-col justify-between rounded-[var(--ui-radius-lg)] border p-4 transition ${
                    isSelected
                      ? "border-[var(--ui-brand)] bg-[var(--ui-brand-soft)]/40"
                      : "border-[var(--ui-border)] bg-[var(--ui-surface)]"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-1.5">
                      <TechLogo nameOrSlug={course.logo_key || course.slug} className="h-full w-full" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[var(--ui-text)]">
                        {course.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--ui-text-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <PlayCircle size={12} /> {videoCount} lectures
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users size={12} /> {course.enrolled_students ?? 0} students
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={isSelected ? "primary" : "secondary"}
                      onClick={() => setSelectedCourseId(course.id)}
                    >
                      <Upload size={13} /> {isSelected ? "Uploading Here" : "Upload Lecture"}
                    </Button>
                    <Link
                      href={`/instructor/courses/${course.id}`}
                      className={buttonClasses({ variant: "secondary", size: "sm" })}
                    >
                      View Lectures
                    </Link>
                  </div>
                </div>
              );
            })}
          </section>

          {/* Step 2: Upload Lecture Form for Selected Course */}
          {activeCourse ? (
            <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
              <Card>
                <CardHeader
                  title={`Upload Lecture to ${activeCourse.title}`}
                  description="Add a Bunny Stream video link, lecture description, and optional notes link or PDF."
                />
                <form onSubmit={uploadLecture} className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--ui-text-muted)]">
                      Lecture Title *
                    </label>
                    <Input
                      required
                      placeholder="e.g. Module 1: Lakehouse Architecture & OneLake"
                      value={lectureTitle}
                      onChange={(e) => setLectureTitle(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--ui-text-muted)]">
                      Bunny Stream Video Link *
                    </label>
                    <Input
                      required
                      placeholder="https://iframe.mediadelivery.net/embed/..."
                      value={videoUrl}
                      onChange={(e) => setVideoUrl(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--ui-text-muted)]">
                      Lecture Description
                    </label>
                    <Textarea
                      rows={3}
                      placeholder="Describe topics covered, timestamps, and key takeaways..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[var(--ui-text-muted)]">
                        Notes Link (optional)
                      </label>
                      <Input
                        placeholder="https://... (slides, GitHub, or PDF link)"
                        value={notesUrl}
                        onChange={(e) => setNotesUrl(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[var(--ui-text-muted)]">
                        Upload Notes PDF (optional)
                      </label>
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.webp"
                        onChange={(e) => setNotesFile(e.target.files?.[0] ?? null)}
                        className="block w-full rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2.5 py-2 text-xs text-[var(--ui-text)]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="flex items-center gap-2 text-xs text-[var(--ui-text-muted)]">
                      <input
                        type="checkbox"
                        checked={pinLecture}
                        onChange={(e) => setPinLecture(e.target.checked)}
                      />
                      Pin this lecture to the top
                    </label>
                    <Button type="submit" size="sm" loading={busy}>
                      <Upload size={14} /> Upload Lecture
                    </Button>
                  </div>
                </form>
              </Card>

              {/* Existing Lectures for Active Course */}
              <Card>
                <CardHeader
                  title={`Uploaded Lectures (${activeCourse.materials.length})`}
                  description="Students watch these in Udemy-style view."
                  actions={
                    <Link
                      href={`/instructor/courses/${activeCourse.id}`}
                      className={buttonClasses({ variant: "secondary", size: "sm" })}
                    >
                      <PlayCircle size={13} /> View Lectures
                    </Link>
                  }
                />
                {activeCourse.materials.length === 0 ? (
                  <p className="text-xs text-[var(--ui-text-muted)]">
                    No lectures or notes uploaded to this course yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--ui-border)] text-xs">
                    {activeCourse.materials.map((m) => (
                      <li key={m.id} className="flex items-start justify-between gap-3 py-2.5">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {m.kind === "recording" ? (
                              <PlayCircle size={13} className="shrink-0 text-[var(--ui-brand)]" />
                            ) : (
                              <FileText size={13} className="shrink-0 text-[var(--ui-text-muted)]" />
                            )}
                            <span className="font-semibold text-[var(--ui-text)]">{m.title}</span>
                            <Badge tone={m.is_pinned ? "brand" : "neutral"}>{m.kind}</Badge>
                          </div>
                          {m.description ? (
                            <p className="line-clamp-2 text-[var(--ui-text-muted)]">
                              {m.description}
                            </p>
                          ) : null}
                          {m.external_url ? (
                            <a
                              href={m.external_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] text-[var(--ui-brand)] hover:underline"
                            >
                              <Link2 size={11} /> Open link
                            </a>
                          ) : null}
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => void removeMaterial(activeCourse.id, m.id)}
                        >
                          <Trash2 size={12} />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
