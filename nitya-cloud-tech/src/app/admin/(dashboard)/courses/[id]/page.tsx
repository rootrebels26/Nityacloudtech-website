"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Gift,
  Link2,
  Pin,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";

import { Badge, Button, Card, CardHeader, EmptyState, Input, Textarea, useToast } from "@/Components/ui";
import { TECH_LOGO_OPTIONS, TechLogo } from "@/Components/TechLogos";
import { CourseVideoPlayer } from "@/Components/courses/CourseVideoPlayer";
import { UdemyCoursePlayer, type UdemyLecture } from "@/Components/courses/UdemyCoursePlayer";
import { adminRequest, inr, useAdminApi } from "@/lib/adminApi";

type RoadmapPhase = {
  phase: string;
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
  level?: string | null;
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

type SyllabusItem = {
  id: number;
  course_id: number;
  batch_id: number | null;
  module_title: string;
  lesson_title: string | null;
  topic_title: string | null;
  description: string | null;
  sort_order: number;
  is_visible: boolean;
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
  const syllabusApi = useAdminApi<{ items: SyllabusItem[] }>(
    `courses/${courseId}/syllabus/items`,
    [courseId],
  );

  const course = courses.data?.items.find((item) => item.id === courseId) ?? null;
  const classes = classesApi.data?.items ?? [];
  const messages = messagesApi.data?.items ?? [];
  const syllabusItems = syllabusApi.data?.items ?? [];

  const [suggestedSyllabus, setSuggestedSyllabus] = useState<{ module_title: string }[]>([]);
  const [driveDraft, setDriveDraft] = useState<string | null>(null);
  const drive = driveDraft ?? (course?.recording_drive_link ?? "");
  const setDrive = (val: string) => setDriveDraft(val);

  // Course editing + pricing state
  const derivedCourse = {
    title: course?.title ?? "",
    slug: course?.slug ?? "",
    logo_key: course?.logo_key ?? "",
    duration_label: course?.duration ?? "",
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
    status: course?.status ?? "published",
    visibility: course?.visibility ?? "public",
    is_featured: Boolean(course?.is_featured),
  };
  const [editCourseDraft, setEditCourseDraft] = useState<typeof derivedCourse | null>(null);
  const editCourse = editCourseDraft ?? derivedCourse;
  const setEditCourse = (updater: (prev: typeof derivedCourse) => typeof derivedCourse) =>
    setEditCourseDraft((prev) => updater(prev ?? derivedCourse));
  const [savingCourse, setSavingCourse] = useState(false);

  // Learning Roadmap editing state
  const derivedRoadmap: RoadmapPhase[] =
    (course?.roadmap && course.roadmap.length > 0
      ? course.roadmap
      : course?.curriculum) ?? [];
  const [roadmapDraft, setRoadmapDraft] = useState<RoadmapPhase[] | null>(null);
  const roadmapPhases = roadmapDraft ?? derivedRoadmap;
  const [savingRoadmap, setSavingRoadmap] = useState(false);

  // Syllabus editing state
  const [syllabusForm, setSyllabusForm] = useState({
    module_title: "",
    lesson_title: "",
    topic_title: "",
    description: "",
  });
  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [editItemForm, setEditItemForm] = useState({
    module_title: "",
    lesson_title: "",
    topic_title: "",
  });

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
  const [materialLinkForm, setMaterialLinkForm] = useState({
    title: "",
    external_url: "",
    description: "",
    kind: "recording",
    is_pinned: true,
  });
  const [announcement, setAnnouncement] = useState("");
  const [pin, setPin] = useState(true);

  const load = async () => {
    await Promise.all([classesApi.reload(), messagesApi.reload(), syllabusApi.reload()]);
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
    const res = await adminRequest(`courses/${courseId}`, "PATCH", {
      title: editCourse.title.trim(),
      slug: editCourse.slug.trim() || undefined,
      logo_key: editCourse.logo_key || undefined,
      duration_label: editCourse.duration_label.trim() || null,
      level: editCourse.level.trim() || null,
      short_description: editCourse.short_description.trim() || null,
      description: editCourse.description.trim() || null,
      overview: editCourse.overview.trim() || null,
      prerequisites: editCourse.prerequisites.trim() || null,
      tags,
      highlights: lines(editCourse.highlights),
      outcomes: lines(editCourse.outcomes),
      learning_objectives: lines(editCourse.learning_objectives),
      price_inr: Number(editCourse.price_inr) || 0,
      discounted_price_inr:
        editCourse.discounted_price_inr === "" ? null : Number(editCourse.discounted_price_inr),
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
        topics: p.topics.map((t) => t.trim()).filter(Boolean),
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

  const addDriveMaterial = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!materialLinkForm.title.trim() || !materialLinkForm.external_url.trim()) {
      toast({ tone: "error", title: "Provide a title and an HTTPS Google Drive link" });
      return;
    }
    const result = await adminRequest(`courses/${courseId}/materials/link`, "POST", {
      title: materialLinkForm.title.trim(),
      external_url: materialLinkForm.external_url.trim(),
      description: materialLinkForm.description.trim() || undefined,
      kind: materialLinkForm.kind,
      is_pinned: materialLinkForm.is_pinned,
    });
    if (!result.ok) {
      toast({ tone: "error", title: "Drive link rejected", description: result.message });
      return;
    }
    setMaterialLinkForm({
      title: "",
      external_url: "",
      description: "",
      kind: "recording",
      is_pinned: true,
    });
    toast({ tone: "success", title: "Google Drive material shared" });
    await courses.reload();
  };

  const toggleMaterialPin = async (matId: number) => {
    await adminRequest(`courses/${courseId}/materials/${matId}/pin`, "POST");
    await courses.reload();
  };

  const deleteCourseMaterial = async (matId: number) => {
    await adminRequest(`courses/${courseId}/materials/${matId}`, "DELETE");
    await courses.reload();
  };

  const uploadSyllabusPdf = async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(`/api/admin/proxy/courses/${courseId}/syllabus`, {
      method: "POST",
      body: fd,
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Syllabus upload failed", description: "A valid PDF file is required." });
      return;
    }
    toast({ tone: "success", title: "Course syllabus PDF uploaded securely" });
    await courses.reload();
  };

  const extractSyllabusSuggestions = async () => {
    const res = await adminRequest(`courses/${courseId}/syllabus/parse`, "POST");
    if (res.ok) {
      setSuggestedSyllabus(
        ((res.data as { suggested_items?: { module_title: string }[] })?.suggested_items) ?? [],
      );
    }
  };

  const addSyllabusItem = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!syllabusForm.module_title.trim()) return;
    const res = await adminRequest(`courses/${courseId}/syllabus/items`, "POST", {
      module_title: syllabusForm.module_title.trim(),
      lesson_title: syllabusForm.lesson_title.trim() || null,
      topic_title: syllabusForm.topic_title.trim() || null,
      description: syllabusForm.description.trim() || null,
      sort_order: syllabusItems.length,
    });
    if (res.ok) {
      setSyllabusForm({ module_title: "", lesson_title: "", topic_title: "", description: "" });
      toast({ tone: "success", title: "Syllabus item added" });
      await load();
    } else {
      toast({ tone: "error", title: "Could not add item", description: res.message });
    }
  };

  const saveEditSyllabusItem = async (itemId: number) => {
    if (!editItemForm.module_title.trim()) return;
    const res = await adminRequest(`courses/${courseId}/syllabus/items/${itemId}`, "PATCH", {
      module_title: editItemForm.module_title.trim(),
      lesson_title: editItemForm.lesson_title.trim() || null,
      topic_title: editItemForm.topic_title.trim() || null,
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Could not update item", description: res.message });
      return;
    }
    setEditingItemId(null);
    toast({ tone: "success", title: "Syllabus item updated" });
    await load();
  };

  const toggleItemVisibility = async (item: SyllabusItem) => {
    const res = await adminRequest(`courses/${courseId}/syllabus/items/${item.id}`, "PATCH", {
      is_visible: !item.is_visible,
    });
    if (res.ok) await load();
  };

  const moveSyllabusItem = async (idx: number, delta: -1 | 1) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= syllabusItems.length) return;
    const copy = [...syllabusItems];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    const res = await adminRequest(`courses/${courseId}/syllabus/items/reorder`, "POST", {
      item_ids: copy.map((i) => i.id),
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Reorder failed", description: res.message });
    }
    await syllabusApi.reload();
  };

  const removeSyllabusItem = async (itemId: number) => {
    await adminRequest(`courses/${courseId}/syllabus/items/${itemId}`, "DELETE");
    await load();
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
              ? "Add Bunny Stream video lectures with descriptions, manage class topics, preview the Udemy-style player, and post announcements."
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

      {/* Udemy-Style Video Player Preview (identical to Student Portal) */}
      {(() => {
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
            emptyMessage="Add a Bunny Stream video link & description below to preview it here in Udemy-style view."
          />
        );
      })()}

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
            <Input
              placeholder="Course title"
              value={editCourse.title}
              onChange={(e) => setEditCourse((s) => ({ ...s, title: e.target.value }))}
              required
            />
            <Input
              placeholder="Course slug"
              value={editCourse.slug}
              onChange={(e) => setEditCourse((s) => ({ ...s, slug: e.target.value }))}
              required
            />
            <Input
              placeholder="Duration (e.g. 6 Weeks Enterprise Training)"
              value={editCourse.duration_label}
              onChange={(e) => setEditCourse((s) => ({ ...s, duration_label: e.target.value }))}
            />
            <Input
              placeholder="Level (e.g. Intermediate)"
              value={editCourse.level}
              onChange={(e) => setEditCourse((s) => ({ ...s, level: e.target.value }))}
            />
            <Input
              type="number"
              min={0}
              placeholder="Standard Price ₹"
              value={editCourse.price_inr}
              onChange={(e) => setEditCourse((s) => ({ ...s, price_inr: e.target.value }))}
            />
            <Input
              type="number"
              min={0}
              placeholder="Discounted Price ₹ (optional)"
              value={editCourse.discounted_price_inr}
              onChange={(e) =>
                setEditCourse((s) => ({ ...s, discounted_price_inr: e.target.value }))
              }
            />
            <select
              value={editCourse.status}
              onChange={(e) => setEditCourse((s) => ({ ...s, status: e.target.value }))}
              className={SELECT_CLS}
            >
              <option value="published">Status: Published</option>
              <option value="draft">Status: Draft</option>
              <option value="archived">Status: Archived</option>
            </select>
            <select
              value={editCourse.visibility}
              onChange={(e) => setEditCourse((s) => ({ ...s, visibility: e.target.value }))}
              className={SELECT_CLS}
            >
              <option value="public">Visibility: Public</option>
              <option value="unlisted">Visibility: Unlisted</option>
              <option value="private">Visibility: Private</option>
            </select>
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
            <Input
              placeholder="Short summary for course cards"
              value={editCourse.short_description}
              onChange={(e) => setEditCourse((s) => ({ ...s, short_description: e.target.value }))}
            />
            <Input
              placeholder="Tags (comma-separated, e.g. fabric, spark, lakehouse)"
              value={editCourse.tags}
              onChange={(e) => setEditCourse((s) => ({ ...s, tags: e.target.value }))}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Textarea
              rows={3}
              placeholder="Program overview (shown in Overview section)"
              value={editCourse.overview}
              onChange={(e) => setEditCourse((s) => ({ ...s, overview: e.target.value }))}
            />
            <Textarea
              rows={3}
              placeholder="Full description & prerequisites"
              value={editCourse.description}
              onChange={(e) => setEditCourse((s) => ({ ...s, description: e.target.value }))}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Textarea
              rows={3}
              placeholder="Highlights (one per line)"
              value={editCourse.highlights}
              onChange={(e) => setEditCourse((s) => ({ ...s, highlights: e.target.value }))}
            />
            <Textarea
              rows={3}
              placeholder="Career outcomes / target roles (one per line)"
              value={editCourse.outcomes}
              onChange={(e) => setEditCourse((s) => ({ ...s, outcomes: e.target.value }))}
            />
            <Textarea
              rows={3}
              placeholder="Learning objectives (one per line)"
              value={editCourse.learning_objectives}
              onChange={(e) =>
                setEditCourse((s) => ({ ...s, learning_objectives: e.target.value }))
              }
            />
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
                    value={phase.topics.join("\n")}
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

      {/* Course Syllabus PDF & Structured Modules */}
      <Card>
        <CardHeader
          title="Course Syllabus PDF &amp; Structured Curriculum"
          description="Upload a syllabus PDF, extract headings, and manage ordered Module → Lesson → Topic entries."
          actions={
            course?.syllabus_path ? (
              <div className="flex flex-wrap gap-2">
                <a
                  href={`/api/admin/proxy/courses/${courseId}/syllabus?inline=1`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--ui-brand)] hover:bg-[var(--ui-surface-muted)]"
                >
                  <FileText size={13} /> Preview PDF
                </a>
                <Button size="sm" variant="secondary" onClick={() => void extractSyllabusSuggestions()}>
                  Extract Module Headings
                </Button>
              </div>
            ) : null
          }
        />

        <div className="space-y-4">
          <input
            type="file"
            accept=".pdf"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void uploadSyllabusPdf(f);
            }}
            className="text-xs text-[var(--ui-text-muted)]"
          />

          {suggestedSyllabus.length > 0 ? (
            <div className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-brand)]/30 bg-[var(--ui-brand-soft)] p-3 space-y-2 text-xs">
              <p className="font-semibold text-[var(--ui-brand)]">
                Extracted PDF headings (click to pre-fill module form):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {suggestedSyllabus.map((sug, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() =>
                      setSyllabusForm((f) => ({ ...f, module_title: sug.module_title }))
                    }
                    className="rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 py-1 text-[var(--ui-text)] hover:border-[var(--ui-brand)]"
                  >
                    + {sug.module_title}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <form onSubmit={addSyllabusItem} className="grid gap-2 sm:grid-cols-4">
            <Input
              placeholder="Module title (required)"
              value={syllabusForm.module_title}
              onChange={(e) => setSyllabusForm((f) => ({ ...f, module_title: e.target.value }))}
            />
            <Input
              placeholder="Lesson title (optional)"
              value={syllabusForm.lesson_title}
              onChange={(e) => setSyllabusForm((f) => ({ ...f, lesson_title: e.target.value }))}
            />
            <Input
              placeholder="Topic (optional)"
              value={syllabusForm.topic_title}
              onChange={(e) => setSyllabusForm((f) => ({ ...f, topic_title: e.target.value }))}
            />
            <Button type="submit" size="sm">
              <Plus size={14} /> Add Item
            </Button>
          </form>

          {syllabusItems.length === 0 ? (
            <EmptyState
              title="No structured syllabus modules yet"
              description="Upload a PDF above or add Module → Lesson → Topic rows."
            />
          ) : (
            <ul className="divide-y divide-[var(--ui-border)] rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)]">
              {syllabusItems.map((si, idx) => (
                <li
                  key={si.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs"
                >
                  {editingItemId === si.id ? (
                    <div className="flex flex-1 flex-wrap items-center gap-2">
                      <Input
                        value={editItemForm.module_title}
                        onChange={(e) =>
                          setEditItemForm((f) => ({ ...f, module_title: e.target.value }))
                        }
                        placeholder="Module"
                        className="max-w-[200px]"
                      />
                      <Input
                        value={editItemForm.lesson_title}
                        onChange={(e) =>
                          setEditItemForm((f) => ({ ...f, lesson_title: e.target.value }))
                        }
                        placeholder="Lesson"
                        className="max-w-[200px]"
                      />
                      <Input
                        value={editItemForm.topic_title}
                        onChange={(e) =>
                          setEditItemForm((f) => ({ ...f, topic_title: e.target.value }))
                        }
                        placeholder="Topic"
                        className="max-w-[200px]"
                      />
                      <Button size="sm" onClick={() => void saveEditSyllabusItem(si.id)}>
                        <Check size={13} /> Save
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingItemId(null)}>
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <span className="mr-2 font-mono text-[10px] text-[var(--ui-text-subtle)]">
                          #{idx + 1}
                        </span>
                        <strong className={si.is_visible ? "text-[var(--ui-text)]" : "text-[var(--ui-text-subtle)] line-through"}>
                          {si.module_title}
                        </strong>
                        {si.lesson_title ? (
                          <span className="text-[var(--ui-text-muted)]"> → {si.lesson_title}</span>
                        ) : null}
                        {si.topic_title ? (
                          <span className="text-[var(--ui-text-subtle)]"> → {si.topic_title}</span>
                        ) : null}
                        {!si.is_visible ? (
                          <Badge tone="neutral" className="ml-2">
                            Hidden
                          </Badge>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void moveSyllabusItem(idx, -1)}
                          disabled={idx === 0}
                          className="rounded p-1 text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-muted)] disabled:opacity-30"
                          title="Move up"
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void moveSyllabusItem(idx, 1)}
                          disabled={idx === syllabusItems.length - 1}
                          className="rounded p-1 text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-muted)] disabled:opacity-30"
                          title="Move down"
                        >
                          <ArrowDown size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleItemVisibility(si)}
                          className="rounded p-1 text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-muted)]"
                          title={si.is_visible ? "Hide from students" : "Publish to students"}
                        >
                          {si.is_visible ? <Eye size={13} /> : <EyeOff size={13} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItemId(si.id);
                            setEditItemForm({
                              module_title: si.module_title,
                              lesson_title: si.lesson_title ?? "",
                              topic_title: si.topic_title ?? "",
                            });
                          }}
                          className="rounded p-1 text-[var(--ui-brand)] hover:bg-[var(--ui-surface-muted)]"
                          title="Edit"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeSyllabusItem(si.id)}
                          className="rounded p-1 text-[var(--ui-danger)] hover:bg-[var(--ui-surface-muted)]"
                          title="Remove"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>

      {/* Bunny Stream Video Lectures & Notes Links */}
      <Card>
          <CardHeader
            title="Share Bunny Stream Videos &amp; Notes Links"
            description="Add a Bunny Stream embed/play URL (https://iframe.mediadelivery.net/embed/...) or optional notes link with description."
          />
          <form onSubmit={addDriveMaterial} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                placeholder="Lecture / material title (e.g. Module 1: Lakehouse)"
                value={materialLinkForm.title}
                onChange={(e) =>
                  setMaterialLinkForm({ ...materialLinkForm, title: e.target.value })
                }
              />
              <select
                className={SELECT_CLS}
                value={materialLinkForm.kind}
                onChange={(e) =>
                  setMaterialLinkForm({ ...materialLinkForm, kind: e.target.value })
                }
              >
                <option value="recording">Bunny Stream / Video Lecture</option>
                <option value="pdf">Notes / PDF / Slides Link</option>
                <option value="link">External Resource Link</option>
                <option value="assignment">Assignment</option>
              </select>
            </div>
            <Input
              placeholder="https://iframe.mediadelivery.net/embed/... or notes URL"
              value={materialLinkForm.external_url}
              onChange={(e) =>
                setMaterialLinkForm({ ...materialLinkForm, external_url: e.target.value })
              }
            />
            <Textarea
              rows={2}
              placeholder="Lecture description / topics covered for students..."
              value={materialLinkForm.description}
              onChange={(e) =>
                setMaterialLinkForm({ ...materialLinkForm, description: e.target.value })
              }
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs text-[var(--ui-text-muted)]">
                <input
                  type="checkbox"
                  checked={materialLinkForm.is_pinned}
                  onChange={(e) =>
                    setMaterialLinkForm({ ...materialLinkForm, is_pinned: e.target.checked })
                  }
                />
                Pin at top of student lectures
              </label>
              <Button type="submit" size="sm">
                Save Video / Material Link
              </Button>
            </div>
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

          {(course?.materials ?? []).length > 0 ? (
            <ul className="mt-4 divide-y divide-[var(--ui-border)] text-xs">
              {(course?.materials ?? []).map((mat) => (
                <li key={mat.id} className="flex items-center justify-between gap-2 py-2">
                  <div>
                    <p className="font-medium text-[var(--ui-text)]">
                      {mat.is_pinned ? "Pinned · " : ""}
                      {mat.title}{" "}
                      <span className="text-[var(--ui-text-subtle)]">({mat.kind})</span>
                    </p>
                    {mat.description ? (
                      <p className="text-[var(--ui-text-muted)]">{mat.description}</p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-3">
                    {mat.external_url ? (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewVideo({
                            title: mat.title,
                            url: mat.external_url!,
                            description: mat.description,
                          })
                        }
                        className="text-[var(--ui-brand)] hover:underline"
                      >
                        Preview
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void toggleMaterialPin(mat.id)}
                      className="text-[var(--ui-brand)] hover:underline"
                    >
                      {mat.is_pinned ? "Unpin" : "Pin"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteCourseMaterial(mat.id)}
                      className="text-[var(--ui-danger)] hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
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
            title="Class Lectures &amp; Resources (Bunny Stream, PDF, Notes)"
            description="Attach a Bunny Stream video link and lecture description per topic. Links are encrypted at rest."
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
                <option value="recording">Bunny Stream / Video Lecture</option>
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
              placeholder="https://iframe.mediadelivery.net/embed/..."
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
