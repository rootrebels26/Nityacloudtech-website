"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  FileText,
  Gift,
  Link2,
  Pin,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";

import { Badge, Button, Card, CardHeader, Input, Textarea, useToast } from "@/Components/ui";
import { TECH_LOGO_OPTIONS, TechLogo } from "@/Components/TechLogos";
import { CourseVideoPlayer } from "@/Components/courses/CourseVideoPlayer";
import { UdemyCoursePlayer, type UdemyLecture } from "@/Components/courses/UdemyCoursePlayer";
import { adminRequest, inr, useAdminApi } from "@/lib/adminApi";

type RoadmapPhase = {
  phase?: string;
  title?: string;
  topics: string[];
};

type Material = {
  id: number;
  title: string;
  description: string | null;
  kind: string;
  external_url: string | null;
  is_public: boolean;
  is_pinned: boolean;
};

type Course = {
  id: number;
  slug: string;
  title: string;
  short_description: string | null;
  description?: string | null;
  overview?: string | null;
  prerequisites?: string | null;
  duration?: string | null;
  validity_days?: number | null;
  validity_months?: number | null;
  level?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  seats_total?: number | null;
  seats_available?: number | null;
  enrollment_open?: boolean;
  zoom_meeting_link?: string | null;
  logo_key?: string | null;
  tags?: string[];
  learning_objectives?: string[];
  highlights?: string[];
  outcomes?: string[];
  roadmap?: RoadmapPhase[];
  curriculum?: RoadmapPhase[];
  type: string;
  price_inr: number;
  discounted_price_inr: number | null;
  charge_price: number;
  is_free_override?: boolean;
  status: string;
  visibility?: string;
  is_featured?: boolean;
  recording_drive_link: string | null;
  syllabus_path?: string | null;
  materials?: Material[];
};

type Resource = {
  id: number;
  class_id: number;
  title: string;
  type: string;
  url?: string | null;
  description?: string | null;
  visibility_from: string | null;
};

type CourseClass = {
  id: number;
  title: string;
  description: string | null;
  starts_at: string;
  meet_link: string | null;
  resources: Resource[];
};

type Msg = {
  id: number;
  author: string;
  role: string;
  body: string;
  is_pinned: boolean;
  created_at: string;
};

const SELECT_CLS =
  "h-10 w-full rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-sm text-[var(--ui-text)]";

export default function CourseRoomAdminPage() {
  const pathname = usePathname();
  const isInstructor = Boolean(pathname?.startsWith("/instructor"));
  const basePath = isInstructor ? "/instructor" : "/admin";
  const { toast } = useToast();
  const params = useParams<{ id: string }>();
  const courseId = Number(params.id);

  const courses = useAdminApi<{ items: Course[] }>("courses");
  const classesApi = useAdminApi<{ items: CourseClass[] }>(`courses/${courseId}/classes`, [courseId]);
  const messagesApi = useAdminApi<{ items: Msg[] }>(`courses/${courseId}/messages`, [courseId]);

  const course = courses.data?.items.find((item) => item.id === courseId) ?? null;
  const classes = classesApi.data?.items ?? [];
  const messages = messagesApi.data?.items ?? [];

  const [driveDraft, setDriveDraft] = useState<string | null>(null);
  const drive = driveDraft ?? (course?.recording_drive_link ?? "");
  const setDrive = (val: string) => setDriveDraft(val);

  // Course editing + pricing state
  const derivedCourse = {
    title: course?.title ?? "",
    slug: course?.slug ?? "",
    type: course?.type === "self_paced" ? "recorded" : (course?.type || "live"),
    logo_key: course?.logo_key ?? "",
    duration_label: course?.duration ?? "",
    validity_days:
      course?.validity_days !== null && course?.validity_days !== undefined
        ? String(course.validity_days)
        : "",
    validity_months:
      course?.validity_months !== null && course?.validity_months !== undefined
        ? String(course.validity_months)
        : "",
    start_date: course?.start_date ?? "",
    end_date: course?.end_date ?? "",
    seats_total:
      course?.seats_total !== null && course?.seats_total !== undefined
        ? String(course.seats_total)
        : "",
    seats_available:
      course?.seats_available !== null && course?.seats_available !== undefined
        ? String(course.seats_available)
        : "",
    enrollment_open: course?.enrollment_open ?? true,
    zoom_meeting_link: course?.zoom_meeting_link ?? "",
    level: course?.level ?? "",
    short_description: course?.short_description ?? "",
    description: course?.description ?? "",
    overview: course?.overview ?? "",
    prerequisites: course?.prerequisites ?? "",
    tags: (course?.tags ?? []).join(", "),
    highlights: (course?.highlights ?? []).join("\n"),
    outcomes: (course?.outcomes ?? []).join("\n"),
    learning_objectives: (course?.learning_objectives ?? []).join("\n"),
    price_inr: String(course?.price_inr ?? 0),
    discounted_price_inr:
      course?.discounted_price_inr !== null && course?.discounted_price_inr !== undefined
        ? String(course.discounted_price_inr)
        : "",
    status: course?.status || "published",
    visibility: course?.visibility || "public",
    is_featured: Boolean(course?.is_featured),
  };
  const [editCourseDraft, setEditCourseDraft] = useState<typeof derivedCourse | null>(null);
  const editCourse = editCourseDraft ?? derivedCourse;
  const setEditCourse = (updater: (prev: typeof derivedCourse) => typeof derivedCourse) =>
    setEditCourseDraft((prev) => updater(prev ?? derivedCourse));
  const [savingCourse, setSavingCourse] = useState(false);

  // Learning Roadmap / Program Structure editing state
  const rawRoadmap =
    (course?.roadmap && course.roadmap.length > 0
      ? course.roadmap
      : course?.curriculum) ?? [];
  const derivedRoadmap: { phase: string; topics: string[] }[] = rawRoadmap.map((item) =>
    typeof item === "string"
      ? { phase: item, topics: [] }
      : { phase: item.phase ?? item.title ?? "", topics: item.topics ?? [] },
  );
  const [roadmapDraft, setRoadmapDraft] = useState<{ phase: string; topics: string[] }[] | null>(null);
  const roadmapPhases = roadmapDraft ?? derivedRoadmap;
  const [savingRoadmap, setSavingRoadmap] = useState(false);

  // Syllabus PDF upload state
  const [syllabusPdfFile, setSyllabusPdfFile] = useState<File | null>(null);
  const [uploadingSyllabus, setUploadingSyllabus] = useState(false);

  const [classForm, setClassForm] = useState({
    title: "",
    starts_at: "",
    meet_link: "",
    visibility_from: "",
    description: "",
  });
  const [resourceForm, setResourceForm] = useState({
    class_id: 0,
    title: "",
    type: "recording",
    url: "",
    description: "",
    visibility_from: "",
  });
  const [previewVideo, setPreviewVideo] = useState<{ title: string; url: string; description?: string | null } | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [pin, setPin] = useState(true);

  const load = async () => {
    await Promise.all([classesApi.reload(), messagesApi.reload()]);
  };

  const saveCourseMetadata = async (event: React.FormEvent) => {
    event.preventDefault();
    setSavingCourse(true);
    const lines = (text: string) =>
      text
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
    const tags = editCourse.tags
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const parseNum = (raw: string) => {
      const cleaned = raw.replace(/[,\s₹]/g, "").trim();
      if (!cleaned) return null;
      const n = Number(cleaned);
      return Number.isFinite(n) ? n : NaN;
    };
    const parsedPrice = parseNum(editCourse.price_inr);
    const parsedDiscount = parseNum(editCourse.discounted_price_inr);
    if (parsedPrice === null || Number.isNaN(parsedPrice) || parsedPrice < 0) {
      setSavingCourse(false);
      toast({ tone: "error", title: "Invalid standard price", description: "Enter a valid non-negative number." });
      return;
    }
    if (parsedDiscount !== null && (Number.isNaN(parsedDiscount) || parsedDiscount < 0)) {
      setSavingCourse(false);
      toast({ tone: "error", title: "Invalid discounted price", description: "Enter a valid non-negative number or leave blank." });
      return;
    }
    if (parsedDiscount !== null && parsedDiscount > parsedPrice) {
      setSavingCourse(false);
      toast({ tone: "error", title: "Invalid pricing", description: "Discounted price cannot exceed standard price." });
      return;
    }

    const res = await adminRequest(`courses/${courseId}`, "PATCH", {
      title: editCourse.title.trim(),
      slug: editCourse.slug.trim() || undefined,
      type: editCourse.type,
      logo_key: editCourse.logo_key || undefined,
      duration_label: editCourse.duration_label.trim() || null,
      validity_days:
        editCourse.validity_days === "" ? 0 : Number(editCourse.validity_days),
      validity_months:
        editCourse.validity_months === "" ? 0 : Number(editCourse.validity_months),
      start_date: editCourse.start_date || null,
      end_date: editCourse.end_date || null,
      seats_total: editCourse.seats_total === "" ? null : Number(editCourse.seats_total),
      seats_available: editCourse.seats_available === "" ? null : Number(editCourse.seats_available),
      enrollment_open: editCourse.enrollment_open,
      zoom_meeting_link: editCourse.zoom_meeting_link.trim() || null,
      level: editCourse.level.trim() || null,
      short_description: editCourse.short_description.trim() || null,
      description: editCourse.description.trim() || null,
      overview: editCourse.overview.trim() || null,
      prerequisites: editCourse.prerequisites.trim() || null,
      tags,
      highlights: lines(editCourse.highlights),
      outcomes: lines(editCourse.outcomes),
      learning_objectives: lines(editCourse.learning_objectives),
      price_inr: parsedPrice,
      discounted_price_inr: parsedDiscount,
      status: editCourse.status,
      visibility: editCourse.visibility,
      is_featured: editCourse.is_featured,
    });
    setSavingCourse(false);
    if (!res.ok) {
      toast({ tone: "error", title: "Could not save course", description: res.message });
      return;
    }
    setEditCourseDraft(null);
    toast({ tone: "success", title: "All course details & pricing updated" });
    await courses.reload();
  };

  const saveRoadmap = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = roadmapPhases
      .map((p) => ({
        phase: p.phase.trim(),
        title: p.phase.trim(),
        topics: (p.topics ?? []).map((t) => t.trim()).filter(Boolean),
      }))
      .filter((p) => p.phase.length > 0);
    setSavingRoadmap(true);
    const res = await adminRequest(`courses/${courseId}`, "PATCH", {
      roadmap: cleaned,
      curriculum: cleaned,
    });
    setSavingRoadmap(false);
    if (!res.ok) {
      toast({ tone: "error", title: "Could not save learning roadmap", description: res.message });
      return;
    }
    setRoadmapDraft(null);
    toast({ tone: "success", title: "Learning roadmap saved" });
    await courses.reload();
  };

  const toggleFreeOverride = async () => {
    if (!course) return;
    const action = course.is_free_override ? "restore-price" : "make-free";
    const res = await adminRequest(`courses/${courseId}/${action}`, "POST");
    if (!res.ok) {
      toast({ tone: "error", title: "Pricing action failed", description: res.message });
      return;
    }
    toast({
      tone: "success",
      title: course.is_free_override
        ? "Paid pricing restored cleanly"
        : "Course is now Free (original price preserved safely)",
    });
    await courses.reload();
  };

  const saveDrive = async (event: React.FormEvent) => {
    event.preventDefault();
    const res = await adminRequest(`courses/${courseId}`, "PATCH", {
      recording_drive_link: drive.trim() || null,
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Could not save link", description: res.message });
      return;
    }
    toast({ tone: "success", title: "Recordings folder link saved & encrypted" });
    await courses.reload();
  };

  const addClass = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!classForm.title.trim() || !classForm.starts_at) {
      toast({ tone: "error", title: "Title and start date/time are required" });
      return;
    }
    const result = await adminRequest(`courses/${courseId}/classes`, "POST", {
      title: classForm.title.trim(),
      starts_at: new Date(classForm.starts_at).toISOString(),
      meet_link: classForm.meet_link.trim() || undefined,
      visibility_from: classForm.visibility_from
        ? new Date(classForm.visibility_from).toISOString()
        : undefined,
      description: classForm.description.trim() || undefined,
    });
    if (!result.ok) {
      toast({ tone: "error", title: "Could not schedule class", description: result.message });
      return;
    }
    setClassForm({ title: "", starts_at: "", meet_link: "", visibility_from: "", description: "" });
    toast({ tone: "success", title: "Class scheduled" });
    await load();
  };

  const addResource = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!resourceForm.class_id || !resourceForm.title.trim()) {
      toast({ tone: "error", title: "Pick a class and enter a resource title" });
      return;
    }
    const result = await adminRequest(
      `courses/${courseId}/classes/${resourceForm.class_id}/resources`,
      "POST",
      {
        title: resourceForm.title.trim(),
        resource_type: resourceForm.type,
        url: resourceForm.url.trim() || undefined,
        description: resourceForm.description.trim() || undefined,
        visibility_from: resourceForm.visibility_from
          ? new Date(resourceForm.visibility_from).toISOString()
          : undefined,
      },
    );
    if (!result.ok) {
      toast({ tone: "error", title: "Could not save resource", description: result.message });
      return;
    }
    setResourceForm({ ...resourceForm, title: "", url: "", description: "", visibility_from: "" });
    toast({ tone: "success", title: "Resource added & encrypted at rest" });
    await load();
  };

  const deleteResource = async (resource: Resource) => {
    const result = await adminRequest(
      `courses/${courseId}/classes/${resource.class_id}/resources/${resource.id}`,
      "DELETE",
    );
    if (!result.ok) {
      toast({ tone: "error", title: "Could not delete resource", description: result.message });
      return;
    }
    toast({ tone: "success", title: "Resource removed" });
    await load();
  };

  const post = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!announcement.trim()) return;
    const result = await adminRequest(`courses/${courseId}/messages`, "POST", {
      body: announcement.trim(),
      is_pinned: pin,
    });
    if (!result.ok) {
      toast({ tone: "error", title: "Could not post announcement", description: result.message });
      return;
    }
    setAnnouncement("");
    toast({ tone: "success", title: pin ? "Pinned announcement posted" : "Message posted" });
    await load();
  };

  const toggle = async (item: Msg) => {
    await adminRequest(`courses/${courseId}/messages/${item.id}/pin`, "POST");
    await load();
  };

  const uploadSyllabusPdf = async (file: File) => {
    setUploadingSyllabus(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/admin/proxy/courses/${courseId}/syllabus`, {
        method: "POST",
        body: fd,
      });
      const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Syllabus upload failed",
          description: json.error?.message || "A valid PDF file is required.",
        });
        return;
      }
      setSyllabusPdfFile(null);
      toast({ tone: "success", title: "Course syllabus PDF uploaded securely" });
      await courses.reload();
    } finally {
      setUploadingSyllabus(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href={`${basePath}/courses`} className="text-xs font-medium text-[var(--ui-brand)] hover:underline">
            ← Back to Courses
          </Link>
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
              {course ? course.title : `Course #${courseId}`}
            </h1>
            {course ? (
              <>
                <Badge tone={course.status === "published" ? "success" : "neutral"}>
                  {course.status}
                </Badge>
                {course.is_free_override ? (
                  <Badge tone="success">Free Override Active</Badge>
                ) : null}
              </>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
            {isInstructor
              ? "Add video lectures with descriptions, manage class topics, preview the Udemy-style player, and post announcements."
              : "Manage course pricing, full PDF syllabus, curriculum modules, Google Drive recordings, classes, and wall announcements."}
          </p>
        </div>
        {course && !isInstructor ? (
          <Button
            size="sm"
            variant={course.is_free_override ? "secondary" : "primary"}
            onClick={() => void toggleFreeOverride()}
          >
            {course.is_free_override ? (
              <>
                <RotateCcw size={14} /> Restore Paid Pricing ({inr(course.discounted_price_inr ?? course.price_inr)})
              </>
            ) : (
              <>
                <Gift size={14} /> Make Course Free
              </>
            )}
          </Button>
        ) : null}
      </header>

      {/* Udemy-Style Video Player Preview (Recorded Courses only; Live/Workshop use Group Chat) */}
      {course?.type === "recorded" ? (
        (() => {
          const lectures: UdemyLecture[] = [
            ...(course?.materials ?? [])
              .filter((m) => m.kind === "recording" && m.external_url)
              .map((m) => ({
                id: `mat-${m.id}`,
                title: m.title,
                url: m.external_url!,
                description: m.description,
                section: "Course Video",
              })),
            ...classes.flatMap((c) =>
              (c.resources ?? [])
                .filter((r) => r.type === "recording" && r.url)
                .map((r) => ({
                  id: `res-${r.id}`,
                  title: r.title,
                  url: r.url!,
                  description: r.description || c.description,
                  section: c.title,
                })),
            ),
          ];
          return (
            <UdemyCoursePlayer
              courseTitle={course?.title || "Course Videos"}
              lectures={lectures}
              chatHref={isInstructor ? "/instructor/chat" : "/admin/chat"}
              emptyMessage="Add a video link & description below to preview it here in Udemy-style view."
            />
          );
        })()
      ) : course ? (
        <Card>
          <p className="text-xs text-[var(--ui-text-muted)]">
            <strong className="text-[var(--ui-text)]">Group Chat Mode:</strong> Students enrolled in{" "}
            <span className="uppercase">{course.type}</span> courses access Group Chat only. LMS
            video lectures are exclusively enabled for Recorded Courses.
          </p>
        </Card>
      ) : null}

      {!isInstructor ? (
      <>
      {/* Course Details & Non-Destructive Pricing Policy */}
      <Card>
        <CardHeader
          title="Course Details &amp; Pricing"
          description={
            course?.is_free_override
              ? `Currently FREE to checkout (₹0). Preserved standard price: ${inr(course.price_inr)}${course.discounted_price_inr !== null ? `, discounted: ${inr(course.discounted_price_inr)}` : ""}.`
              : "Update title, pricing, visibility, or toggle non-destructive free course access."
          }
        />
        <form onSubmit={saveCourseMetadata} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Course Title *</span>
              <Input
                placeholder="Course title"
                value={editCourse.title}
                onChange={(e) => setEditCourse((s) => ({ ...s, title: e.target.value }))}
                required
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Course Slug *</span>
              <Input
                placeholder="Course slug"
                value={editCourse.slug}
                onChange={(e) => setEditCourse((s) => ({ ...s, slug: e.target.value }))}
                required
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Course Type</span>
              <select
                value={editCourse.type}
                onChange={(e) => setEditCourse((s) => ({ ...s, type: e.target.value }))}
                className={SELECT_CLS}
              >
                <option value="live">Live Cohort Programs</option>
                <option value="recorded">Recorded Course</option>
                <option value="workshop">Workshop Course</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Duration Label</span>
              <Input
                placeholder="e.g. 6 Weeks Enterprise Training"
                value={editCourse.duration_label}
                onChange={(e) => setEditCourse((s) => ({ ...s, duration_label: e.target.value }))}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Validity (Calendar Months)</span>
              <Input
                type="number"
                min={0}
                max={120}
                placeholder="e.g. 6 (0/blank = use days or lifetime)"
                value={editCourse.validity_months}
                onChange={(e) => setEditCourse((s) => ({ ...s, validity_months: e.target.value }))}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Validity (Custom Days)</span>
              <Input
                type="number"
                min={0}
                max={3650}
                placeholder="e.g. 180 (blank = lifetime)"
                value={editCourse.validity_days}
                onChange={(e) => setEditCourse((s) => ({ ...s, validity_days: e.target.value }))}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Start Date (Workshop / Live)</span>
              <Input
                type="date"
                aria-label="Start date"
                value={editCourse.start_date}
                onChange={(e) => setEditCourse((s) => ({ ...s, start_date: e.target.value }))}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">End Date (Workshop / Live)</span>
              <Input
                type="date"
                aria-label="End date"
                value={editCourse.end_date}
                onChange={(e) => setEditCourse((s) => ({ ...s, end_date: e.target.value }))}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Total Seats (Workshop / Live)</span>
              <Input
                type="number"
                min={0}
                placeholder="Blank = unlimited"
                value={editCourse.seats_total}
                onChange={(e) => setEditCourse((s) => ({ ...s, seats_total: e.target.value }))}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Available Seats</span>
              <Input
                type="number"
                min={0}
                placeholder="Remaining seats"
                value={editCourse.seats_available}
                onChange={(e) => setEditCourse((s) => ({ ...s, seats_available: e.target.value }))}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Zoom / Live Meeting URL</span>
              <Input
                placeholder="https://zoom.us/j/..."
                value={editCourse.zoom_meeting_link}
                onChange={(e) => setEditCourse((s) => ({ ...s, zoom_meeting_link: e.target.value }))}
              />
            </label>
            <label className="flex items-center gap-2 pt-6 text-xs text-[var(--ui-text-muted)]">
              <input
                type="checkbox"
                checked={editCourse.enrollment_open}
                onChange={(e) =>
                  setEditCourse((s) => ({ ...s, enrollment_open: e.target.checked }))
                }
              />
              Enrollment open
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Difficulty Level</span>
              <Input
                placeholder="e.g. Intermediate"
                value={editCourse.level}
                onChange={(e) => setEditCourse((s) => ({ ...s, level: e.target.value }))}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Standard Price (₹)</span>
              <Input
                type="number"
                min={0}
                placeholder="0"
                value={editCourse.price_inr}
                onChange={(e) => setEditCourse((s) => ({ ...s, price_inr: e.target.value }))}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Discounted Price (₹, optional)</span>
              <Input
                type="number"
                min={0}
                placeholder="Optional"
                value={editCourse.discounted_price_inr}
                onChange={(e) =>
                  setEditCourse((s) => ({ ...s, discounted_price_inr: e.target.value }))
                }
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Publication Status</span>
              <select
                value={editCourse.status}
                onChange={(e) => setEditCourse((s) => ({ ...s, status: e.target.value }))}
                className={SELECT_CLS}
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Visibility</span>
              <select
                value={editCourse.visibility}
                onChange={(e) => setEditCourse((s) => ({ ...s, visibility: e.target.value }))}
                className={SELECT_CLS}
              >
                <option value="public">Public</option>
                <option value="unlisted">Unlisted</option>
                <option value="private">Private</option>
              </select>
            </label>
          </div>

          <div className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--ui-text-subtle)]">
              Technical Course Logo (shown on Live Programs &amp; Catalog cards)
            </p>
            <div className="flex flex-wrap gap-2">
              {TECH_LOGO_OPTIONS.map((opt) => {
                const selected = (editCourse.logo_key || course?.slug || "").toLowerCase() === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setEditCourse((s) => ({ ...s, logo_key: opt.key }))}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      selected
                        ? "border-[var(--ui-brand)] bg-[var(--ui-brand-soft)] text-[var(--ui-brand)]"
                        : "border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text-muted)] hover:border-[var(--ui-border-strong)]"
                    }`}
                  >
                    <TechLogo nameOrSlug={opt.key} className="h-4 w-4 shrink-0" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Short Summary (Course Cards)</span>
              <Input
                placeholder="Short summary for course cards"
                value={editCourse.short_description}
                onChange={(e) => setEditCourse((s) => ({ ...s, short_description: e.target.value }))}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Tags (comma-separated)</span>
              <Input
                placeholder="e.g. fabric, spark, lakehouse"
                value={editCourse.tags}
                onChange={(e) => setEditCourse((s) => ({ ...s, tags: e.target.value }))}
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Program Overview</span>
              <Textarea
                rows={3}
                placeholder="Program overview (shown in Overview section)"
                value={editCourse.overview}
                onChange={(e) => setEditCourse((s) => ({ ...s, overview: e.target.value }))}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Full Description &amp; Prerequisites</span>
              <Textarea
                rows={3}
                placeholder="Full description & prerequisites"
                value={editCourse.description}
                onChange={(e) => setEditCourse((s) => ({ ...s, description: e.target.value }))}
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Highlights (one per line)</span>
              <Textarea
                rows={3}
                placeholder="Highlights (one per line)"
                value={editCourse.highlights}
                onChange={(e) => setEditCourse((s) => ({ ...s, highlights: e.target.value }))}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Career Outcomes (one per line)</span>
              <Textarea
                rows={3}
                placeholder="Career outcomes / target roles (one per line)"
                value={editCourse.outcomes}
                onChange={(e) => setEditCourse((s) => ({ ...s, outcomes: e.target.value }))}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Learning Objectives (one per line)</span>
              <Textarea
                rows={3}
                placeholder="Learning objectives (one per line)"
                value={editCourse.learning_objectives}
                onChange={(e) =>
                  setEditCourse((s) => ({ ...s, learning_objectives: e.target.value }))
                }
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs text-[var(--ui-text-muted)]">
              <input
                type="checkbox"
                checked={editCourse.is_featured}
                onChange={(e) => setEditCourse((s) => ({ ...s, is_featured: e.target.checked }))}
              />
              Featured on homepage &amp; catalog
            </label>
            <Button type="submit" size="sm" loading={savingCourse}>
              Save all course details
            </Button>
          </div>
        </form>
      </Card>

      {/* Learning Roadmap Editor */}
      <Card>
        <CardHeader
          title="Learning Roadmap Editor"
          description="Edit the alternating phase-by-phase Learning Roadmap shown on the public course page."
          actions={
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() =>
                setRoadmapDraft([
                  ...roadmapPhases,
                  { phase: `Phase ${roadmapPhases.length + 1}`, topics: [""] },
                ])
              }
            >
              <Plus size={14} /> Add Roadmap Phase
            </Button>
          }
        />
        <form onSubmit={saveRoadmap} className="space-y-3">
          {roadmapPhases.length === 0 ? (
            <p className="text-xs text-[var(--ui-text-muted)]">
              No roadmap phases configured yet. Click &ldquo;Add Roadmap Phase&rdquo; to build this course&apos;s Learning Roadmap.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {roadmapPhases.map((phase, idx) => (
                <div
                  key={idx}
                  className="space-y-2 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ui-brand)]">
                      Phase {idx + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={idx === 0}
                        onClick={() => {
                          const next = [...roadmapPhases];
                          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                          setRoadmapDraft(next);
                        }}
                      >
                        <ArrowUp size={12} />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={idx === roadmapPhases.length - 1}
                        onClick={() => {
                          const next = [...roadmapPhases];
                          [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                          setRoadmapDraft(next);
                        }}
                      >
                        <ArrowDown size={12} />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          setRoadmapDraft(roadmapPhases.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 size={12} />
                      </Button>
                    </div>
                  </div>
                  <Input
                    placeholder="Phase title (e.g. Fabric Foundations)"
                    value={phase.phase}
                    onChange={(e) => {
                      const next = [...roadmapPhases];
                      next[idx] = { ...next[idx], phase: e.target.value };
                      setRoadmapDraft(next);
                    }}
                    required
                  />
                  <Textarea
                    rows={4}
                    placeholder="Topics in this phase (one per line)"
                    value={(phase.topics ?? []).join("\n")}
                    onChange={(e) => {
                      const next = [...roadmapPhases];
                      next[idx] = {
                        ...next[idx],
                        topics: e.target.value.split(/\r?\n/),
                      };
                      setRoadmapDraft(next);
                    }}
                  />
                </div>
              ))}
            </div>
          )}
          <div className="flex justify-end">
            <Button type="submit" size="sm" loading={savingRoadmap}>
              Save Learning Roadmap
            </Button>
          </div>
        </form>
      </Card>
      </>
      ) : null}

      {/* Course Syllabus PDF */}
      <Card>
        <CardHeader
          title="Course Syllabus PDF"
          description="Upload a single syllabus PDF for this course."
          actions={
            course?.syllabus_path ? (
              <a
                href={`/api/admin/proxy/courses/${courseId}/syllabus?inline=1`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--ui-brand)] hover:bg-[var(--ui-surface-muted)]"
              >
                <FileText size={13} /> Preview PDF
              </a>
            ) : null
          }
        />

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="file"
            accept=".pdf,application/pdf"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setSyllabusPdfFile(f);
            }}
            className="text-xs text-[var(--ui-text-muted)] file:mr-3 file:rounded-[var(--ui-radius-sm)] file:border file:border-[var(--ui-border-strong)] file:bg-[var(--ui-surface-muted)] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[var(--ui-text)]"
          />
          <Button
            type="button"
            size="sm"
            variant="secondary"
            loading={uploadingSyllabus}
            disabled={!syllabusPdfFile}
            onClick={() => {
              if (syllabusPdfFile) void uploadSyllabusPdf(syllabusPdfFile);
            }}
          >
            Upload Syllabus PDF
          </Button>
        </div>
      </Card>

      {/* Scheduled Classes & Encrypted Class Resources */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Schedule a Class (Topic-Wise)" />
          <form onSubmit={addClass} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                placeholder="Topic title, e.g. Python Functions"
                value={classForm.title}
                onChange={(e) => setClassForm({ ...classForm, title: e.target.value })}
              />
              <Input
                type="datetime-local"
                value={classForm.starts_at}
                onChange={(e) => setClassForm({ ...classForm, starts_at: e.target.value })}
              />
              <Input
                placeholder="Meet / Zoom link"
                value={classForm.meet_link}
                onChange={(e) => setClassForm({ ...classForm, meet_link: e.target.value })}
              />
              <Input
                type="datetime-local"
                value={classForm.visibility_from}
                onChange={(e) => setClassForm({ ...classForm, visibility_from: e.target.value })}
                aria-label="Visible from"
              />
            </div>
            <Textarea
              rows={2}
              placeholder="What this class covers…"
              value={classForm.description}
              onChange={(e) => setClassForm({ ...classForm, description: e.target.value })}
            />
            <Button type="submit" size="sm">
              Add Class
            </Button>
          </form>

          <ul className="mt-4 divide-y divide-[var(--ui-border)] text-xs">
            {classes.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="font-medium text-[var(--ui-text)]">{item.title}</span>
                <span className="text-[var(--ui-text-muted)]">
                  {new Date(item.starts_at).toLocaleString("en-IN")}
                </span>
                <Badge tone="neutral">
                  {item.meet_link ? "link set" : "no link"} · {item.resources?.length ?? 0} res
                </Badge>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader
            title="Class Lectures &amp; Resources (Video, PDF, Notes)"
            description="Attach a video link and lecture description per topic. Links are encrypted at rest."
          />
          <form onSubmit={addResource} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                className={SELECT_CLS}
                value={resourceForm.class_id}
                onChange={(e) =>
                  setResourceForm({ ...resourceForm, class_id: Number(e.target.value) })
                }
              >
                <option value={0}>Select a class…</option>
                {classes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
              <Input
                placeholder="Lecture / resource title"
                value={resourceForm.title}
                onChange={(e) => setResourceForm({ ...resourceForm, title: e.target.value })}
              />
              <select
                className={SELECT_CLS}
                value={resourceForm.type}
                onChange={(e) => setResourceForm({ ...resourceForm, type: e.target.value })}
              >
                <option value="recording">Video Lecture</option>
                <option value="pdf">PDF</option>
                <option value="document">Document</option>
                <option value="notes">Notes (text only)</option>
                <option value="assignment">Assignment</option>
                <option value="link">External link</option>
              </select>
              <Input
                type="datetime-local"
                value={resourceForm.visibility_from}
                onChange={(e) =>
                  setResourceForm({ ...resourceForm, visibility_from: e.target.value })
                }
                aria-label="Resource visibility"
              />
            </div>
            <Input
              placeholder="https://..."
              value={resourceForm.url}
              onChange={(e) => setResourceForm({ ...resourceForm, url: e.target.value })}
            />
            <Textarea
              rows={2}
              placeholder="Lecture description (topics covered, prerequisites, timestamps)..."
              value={resourceForm.description}
              onChange={(e) => setResourceForm({ ...resourceForm, description: e.target.value })}
            />
            <Button type="submit" size="sm">
              Add Lecture / Resource
            </Button>
          </form>

          {previewVideo ? (
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ui-text)]">Lecture Preview</span>
                <button
                  type="button"
                  onClick={() => setPreviewVideo(null)}
                  className="text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
                >
                  Close preview
                </button>
              </div>
              <CourseVideoPlayer
                url={previewVideo.url}
                title={previewVideo.title}
                description={previewVideo.description}
              />
            </div>
          ) : null}

          <ul className="mt-4 divide-y divide-[var(--ui-border)] text-xs">
            {classes.flatMap((item) =>
              (item.resources ?? []).map((resource) => (
                <li key={resource.id} className="flex items-center justify-between gap-2 py-2">
                  <div>
                    <p className="font-medium text-[var(--ui-text)]">{resource.title}</p>
                    {resource.description ? (
                      <p className="text-[var(--ui-text-muted)]">{resource.description}</p>
                    ) : null}
                    <p className="text-[11px] text-[var(--ui-text-subtle)]">
                      {resource.type} · {item.title}
                      {resource.visibility_from
                        ? ` · visible ${new Date(resource.visibility_from).toLocaleString("en-IN")}`
                        : " · visible now"}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {resource.url ? (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewVideo({
                            title: resource.title,
                            url: resource.url!,
                            description: resource.description,
                          })
                        }
                        className="text-[var(--ui-brand)] hover:underline"
                      >
                        Preview
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void deleteResource(resource)}
                      className="text-[var(--ui-danger)] hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </li>
              )),
            )}
          </ul>
        </Card>
      </div>

      {/* Announcements & Course Wall */}
      <Card>
        <CardHeader title="Course Wall &amp; Pinned Announcements" />
        <form onSubmit={post} className="space-y-3 mb-5">
          <Textarea
            rows={3}
            value={announcement}
            placeholder="Post an announcement, batch update, or pinned resource link…"
            onChange={(e) => setAnnouncement(e.target.value)}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs text-[var(--ui-text-muted)]">
              <input type="checkbox" checked={pin} onChange={(e) => setPin(e.target.checked)} />
              Pin to top of course wall
            </label>
            <Button type="submit" size="sm">
              <Pin size={14} /> Post Announcement
            </Button>
          </div>
        </form>

        <ul className="divide-y divide-[var(--ui-border)] text-xs">
          {messages.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-3 py-2.5">
              <div>
                <p className="text-[11px] text-[var(--ui-text-subtle)]">
                  {item.author} ({item.role}) · {new Date(item.created_at).toLocaleString("en-IN")}
                </p>
                <p className={item.is_pinned ? "mt-0.5 font-medium text-[var(--ui-brand)]" : "mt-0.5 text-[var(--ui-text)]"}>
                  {item.body}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void toggle(item)}
                className="text-[var(--ui-brand)] hover:underline shrink-0"
              >
                {item.is_pinned ? "Unpin" : "Pin"}
              </button>
            </li>
          ))}
          {messages.length === 0 ? (
            <li className="py-4 text-center text-[var(--ui-text-subtle)]">Nothing posted yet.</li>
          ) : null}
        </ul>
      </Card>
    </div>
  );
}
