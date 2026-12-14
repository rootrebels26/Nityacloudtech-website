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

import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Input,
  Textarea,
  useToast,
} from "@/Components/ui";
import { adminRequest, inr, useAdminApi } from "@/lib/adminApi";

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
  const basePath = pathname?.startsWith("/instructor") ? "/instructor" : "/admin";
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
    short_description: course?.short_description ?? "",
    price_inr: String(course?.price_inr ?? 0),
    discounted_price_inr:
      course?.discounted_price_inr !== null && course?.discounted_price_inr !== undefined
        ? String(course.discounted_price_inr)
        : "",
    visibility: course?.visibility ?? "public",
    is_featured: Boolean(course?.is_featured),
  };
  const [editCourseDraft, setEditCourseDraft] = useState<typeof derivedCourse | null>(null);
  const editCourse = editCourseDraft ?? derivedCourse;
  const setEditCourse = (updater: (prev: typeof derivedCourse) => typeof derivedCourse) =>
    setEditCourseDraft((prev) => updater(prev ?? derivedCourse));
  const [savingCourse, setSavingCourse] = useState(false);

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
    visibility_from: "",
  });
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
    const res = await adminRequest(`courses/${courseId}`, "PATCH", {
      title: editCourse.title.trim(),
      short_description: editCourse.short_description.trim() || null,
      price_inr: Number(editCourse.price_inr) || 0,
      discounted_price_inr:
        editCourse.discounted_price_inr === "" ? null : Number(editCourse.discounted_price_inr),
      visibility: editCourse.visibility,
      is_featured: editCourse.is_featured,
    });
    setSavingCourse(false);
    if (!res.ok) {
      toast({ tone: "error", title: "Could not save course", description: res.message });
      return;
    }
    setEditCourseDraft(null);
    toast({ tone: "success", title: "Course details & pricing updated" });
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
        visibility_from: resourceForm.visibility_from
          ? new Date(resourceForm.visibility_from).toISOString()
          : undefined,
      },
    );
    if (!result.ok) {
      toast({ tone: "error", title: "Could not save resource", description: result.message });
      return;
    }
    setResourceForm({ ...resourceForm, title: "", url: "", visibility_from: "" });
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
            Manage course pricing, full PDF syllabus, curriculum modules, Google Drive recordings, classes, and wall announcements.
          </p>
        </div>
        {course ? (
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
        <form onSubmit={saveCourseMetadata} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              placeholder="Course title"
              value={editCourse.title}
              onChange={(e) => setEditCourse((s) => ({ ...s, title: e.target.value }))}
              required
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
              value={editCourse.visibility}
              onChange={(e) => setEditCourse((s) => ({ ...s, visibility: e.target.value }))}
              className={SELECT_CLS}
            >
              <option value="public">Visibility: Public</option>
              <option value="unlisted">Visibility: Unlisted</option>
              <option value="private">Visibility: Private</option>
            </select>
          </div>
          <Input
            placeholder="Short summary for course cards"
            value={editCourse.short_description}
            onChange={(e) => setEditCourse((s) => ({ ...s, short_description: e.target.value }))}
          />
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
              Save course &amp; pricing
            </Button>
          </div>
        </form>
      </Card>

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

      {/* Google Drive Folder & Material Links */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Recordings Folder (Google Drive)"
            description="Encrypted at rest and surfaced only to verified active students."
          />
          <form onSubmit={saveDrive} className="space-y-3">
            <Input
              value={drive}
              onChange={(e) => setDrive(e.target.value)}
              placeholder="https://drive.google.com/drive/folders/…"
            />
            <Button type="submit" size="sm">
              <Link2 size={14} /> Save Drive Folder Link
            </Button>
          </form>
        </Card>

        <Card>
          <CardHeader
            title="Share &amp; Pin Course Google Drive Links"
            description="Attach Drive recordings, slides, PDFs, or assignments directly by HTTPS link."
          />
          <form onSubmit={addDriveMaterial} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                placeholder="Material title (e.g. Week 1 Recording)"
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
                <option value="recording">Drive Video / Recording</option>
                <option value="link">Drive Folder / Link</option>
                <option value="pdf">Drive PDF / Notes</option>
                <option value="assignment">Drive Assignment</option>
              </select>
            </div>
            <Input
              placeholder="https://drive.google.com/file/d/…"
              value={materialLinkForm.external_url}
              onChange={(e) =>
                setMaterialLinkForm({ ...materialLinkForm, external_url: e.target.value })
              }
            />
            <Textarea
              rows={2}
              placeholder="Description / instructions (optional)"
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
                Pin at top of student materials
              </label>
              <Button type="submit" size="sm">
                Share Drive Link
              </Button>
            </div>
          </form>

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
      </div>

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
            title="Class Resources (Google Drive, PDF, Notes)"
            description="Drive links are validated and encrypted at rest."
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
                placeholder="Resource title"
                value={resourceForm.title}
                onChange={(e) => setResourceForm({ ...resourceForm, title: e.target.value })}
              />
              <select
                className={SELECT_CLS}
                value={resourceForm.type}
                onChange={(e) => setResourceForm({ ...resourceForm, type: e.target.value })}
              >
                <option value="recording">Recording</option>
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
              placeholder="https://drive.google.com/file/d/…"
              value={resourceForm.url}
              onChange={(e) => setResourceForm({ ...resourceForm, url: e.target.value })}
            />
            <Button type="submit" size="sm">
              Add Resource
            </Button>
          </form>

          <ul className="mt-4 divide-y divide-[var(--ui-border)] text-xs">
            {classes.flatMap((item) =>
              (item.resources ?? []).map((resource) => (
                <li key={resource.id} className="flex items-center justify-between gap-2 py-2">
                  <div>
                    <p className="font-medium text-[var(--ui-text)]">{resource.title}</p>
                    <p className="text-[11px] text-[var(--ui-text-subtle)]">
                      {resource.type} · {item.title}
                      {resource.visibility_from
                        ? ` · visible ${new Date(resource.visibility_from).toLocaleString("en-IN")}`
                        : " · visible now"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteResource(resource)}
                    className="text-[var(--ui-danger)] hover:underline"
                  >
                    Remove
                  </button>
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
            placeholder="Post an announcement, batch update, or WhatsApp link…"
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
