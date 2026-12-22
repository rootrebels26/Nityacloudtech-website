"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  ErrorState,
  Input,
  SkeletonTable,
  useToast,
} from "@/Components/ui";
import { adminRequest, inr, useAdminApi } from "@/lib/adminApi";
import { TECH_LOGO_OPTIONS, TechLogo } from "@/Components/TechLogos";

type Course = {
  id: number;
  slug: string;
  title: string;
  type: string;
  logo_key?: string | null;
  duration?: string | null;
  validity_days?: number | null;
  validity_months?: number | null;
  level?: string | null;
  category_id?: number | null;
  is_featured?: boolean;
  visibility?: string;
  tags?: string[];
  instructor: string | null;
  instructor_user_id?: number | null;
  price_inr: number;
  discounted_price_inr: number | null;
  charge_price: number;
  is_free_override?: boolean;
  enrolled_students?: number;
  status: string;
  materials: { id: number; title: string; is_public: boolean }[];
};

type CategoryRow = { id: number; slug: string; name: string; sort_order: number; is_active: boolean };
type InstructorRow = { id: number; full_name: string; email: string; role: string };

const BLANK = {
  slug: "",
  title: "",
  short_description: "",
  type: "live",
  logo_key: "fabric",
  duration_label: "",
  validity_days: "",
  validity_months: "",
  level: "",
  category_id: "",
  price_inr: 0,
  discounted_price_inr: "",
  status: "published",
  visibility: "public",
  is_featured: false,
  tags: "",
  instructor_user_id: "",
};

export default function AdminCoursesPage() {
  const pathname = usePathname();
  const isInstructor = Boolean(pathname?.startsWith("/instructor"));
  const basePath = isInstructor ? "/instructor" : "/admin";
  const { toast } = useToast();
  const { data, error, loading, reload } = useAdminApi<{ items: Course[] }>("courses");
  const categories = useAdminApi<{ items: CategoryRow[] }>("courses/categories");
  const instructors = useAdminApi<{ items: InstructorRow[] }>("users?role=INSTRUCTOR");

  const [form, setForm] = useState({ ...BLANK });
  const [catForm, setCatForm] = useState({ slug: "", name: "" });
  const [busy, setBusy] = useState(false);
  const [syllabusFile, setSyllabusFile] = useState<File | null>(null);
  const [catBusy, setCatBusy] = useState(false);
  const [uploadFor, setUploadFor] = useState<number | null>(null);

  const createCategory = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!catForm.name.trim()) return;
    setCatBusy(true);
    const slug = (catForm.slug.trim() || catForm.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-"));
    const res = await adminRequest("courses/categories", "POST", {
      slug,
      name: catForm.name.trim(),
    });
    setCatBusy(false);
    if (!res.ok) {
      toast({ tone: "error", title: "Could not create category", description: res.message });
      return;
    }
    toast({ tone: "success", title: "Category created" });
    setCatForm({ slug: "", name: "" });
    await categories.reload();
  };

  const toggleCategory = async (cat: CategoryRow) => {
    const res = await adminRequest(`courses/categories/${cat.id}`, "PATCH", {
      is_active: !cat.is_active,
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Could not update category", description: res.message });
      return;
    }
    await categories.reload();
  };

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const tags = form.tags
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const result = await adminRequest("courses", "POST", {
      slug: form.slug.trim(),
      title: form.title.trim(),
      short_description: form.short_description.trim() || undefined,
      type: form.type,
      logo_key: form.logo_key || undefined,
      duration_label: form.duration_label.trim() || undefined,
      validity_days: form.validity_days === "" ? undefined : Number(form.validity_days),
      validity_months: form.validity_months === "" ? undefined : Number(form.validity_months),
      level: form.level.trim() || undefined,
      category_id: form.category_id ? Number(form.category_id) : undefined,
      price_inr: Number(form.price_inr) || 0,
      discounted_price_inr:
        form.discounted_price_inr === "" ? undefined : Number(form.discounted_price_inr),
      status: form.status,
      visibility: form.visibility,
      is_featured: form.is_featured,
      tags: tags.length > 0 ? tags : undefined,
      instructor_user_id: form.instructor_user_id ? Number(form.instructor_user_id) : undefined,
    });
    if (!result.ok) {
      setBusy(false);
      toast({ tone: "error", title: "Could not create course", description: result.message });
      return;
    }
    const createdId = (result.data as { id?: number } | null)?.id;
    if (syllabusFile && createdId) {
      const fd = new FormData();
      fd.append("file", syllabusFile);
      const sylRes = await fetch(`/api/admin/proxy/courses/${createdId}/syllabus`, {
        method: "POST",
        body: fd,
      });
      if (!sylRes.ok) {
        toast({
          tone: "error",
          title: "Course created, but syllabus PDF upload failed",
          description: "Please upload the PDF inside the course room.",
        });
      }
    }
    setBusy(false);
    setSyllabusFile(null);
    toast({ tone: "success", title: "Course created" });
    setForm({ ...BLANK });
    await reload();
  };

  const assignInstructor = async (course: Course, instructorId: string) => {
    if (!instructorId) return;
    const res = await adminRequest(`courses/${course.id}`, "PATCH", {
      instructor_user_id: Number(instructorId),
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Could not assign instructor", description: res.message });
      return;
    }
    toast({ tone: "success", title: "Instructor assigned" });
    await reload();
  };

  const setStatus = async (course: Course, status: string) => {
    const result =
      status === "archived"
        ? await adminRequest(`courses/${course.id}/archive`, "POST")
        : await adminRequest(`courses/${course.id}`, "PATCH", { status });
    if (!result.ok) {
      toast({ tone: "error", title: "Update failed", description: result.message });
      return;
    }
    await reload();
  };

  const toggleFreeOverride = async (course: Course) => {
    const action = course.is_free_override ? "restore-price" : "make-free";
    const result = await adminRequest(`courses/${course.id}/${action}`, "POST");
    if (!result.ok) {
      toast({ tone: "error", title: "Pricing update failed", description: result.message });
      return;
    }
    toast({
      tone: "success",
      title: course.is_free_override
        ? `${course.title} restored to paid pricing`
        : `${course.title} marked free (original price preserved)`,
    });
    await reload();
  };

  const upload = async (course: Course, file: File) => {
    const body = new FormData();
    body.append("file", file);
    body.append("title", file.name);
    body.append("kind", "pdf");
    body.append("is_public", "false");
    setBusy(true);
    const result = await adminRequest(`courses/${course.id}/materials`, "POST", body);
    setBusy(false);
    setUploadFor(null);
    if (!result.ok) {
      toast({ tone: "error", title: "Upload failed", description: result.message });
      return;
    }
    toast({ tone: "success", title: `Uploaded to ${course.title}` });
    await reload();
  };

  const deleteCourse = async (course: Course) => {
    if (!window.confirm(`Delete "${course.title}"? This cannot be undone.`)) return;
    const result = await adminRequest(`courses/${course.id}`, "DELETE");
    if (!result.ok) {
      toast({ tone: "error", title: "Could not delete course", description: result.message });
      return;
    }
    toast({ tone: "success", title: `Deleted ${course.title}` });
    await reload();
  };

  const instructorList = instructors.data?.items ?? [];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
          {isInstructor ? "My Assigned Courses" : "Courses & materials"}
        </h1>
        <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
          {isInstructor
            ? "Manage video lectures, descriptions, materials, and group chat for your assigned courses."
            : "Manage courses, assign instructors, upload study materials, and open course rooms."}
        </p>
      </header>

      {!isInstructor ? (
      <Card>
        <CardHeader title="Create a course" />
        <form onSubmit={create} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Course Slug *</span>
              <Input
                placeholder="e.g. fabric-bootcamp"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                required
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Course Title *</span>
              <Input
                placeholder="e.g. Microsoft Fabric Bootcamp"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Price (₹)</span>
              <Input
                type="number"
                min={0}
                placeholder="0"
                value={form.price_inr}
                onChange={(e) => setForm({ ...form, price_inr: Number(e.target.value) })}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Discounted Price (₹, optional)</span>
              <Input
                type="number"
                min={0}
                placeholder="Leave blank if no discount"
                value={form.discounted_price_inr}
                onChange={(e) => setForm({ ...form, discounted_price_inr: e.target.value })}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Course Type</span>
              <select
                aria-label="Program Type"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="h-10 w-full rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-sm text-[var(--ui-text)]"
              >
                <option value="live">Live Cohort Programs</option>
                <option value="self_paced">Self-Paced Course</option>
                <option value="recorded">Recorded Course</option>
                <option value="workshop">Workshop Course</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Publication Status</span>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="h-10 w-full rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-sm text-[var(--ui-text)]"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Category (optional)</span>
              <select
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                className="h-10 w-full rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-sm text-[var(--ui-text)]"
              >
                <option value="">None</option>
                {(categories.data?.items ?? [])
                  .filter((c) => c.is_active)
                  .map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Visibility</span>
              <select
                value={form.visibility}
                onChange={(e) => setForm({ ...form, visibility: e.target.value })}
                className="h-10 w-full rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-sm text-[var(--ui-text)]"
              >
                <option value="public">Public</option>
                <option value="unlisted">Unlisted</option>
                <option value="private">Private</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Tags (comma-separated)</span>
              <Input
                placeholder="e.g. devops, aws, fabric"
                value={form.tags}
                onChange={(e) => setForm({ ...form, tags: e.target.value })}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Duration Label</span>
              <Input
                placeholder="e.g. 6 Weeks Enterprise Training"
                value={form.duration_label}
                onChange={(e) => setForm({ ...form, duration_label: e.target.value })}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Difficulty Level</span>
              <Input
                placeholder="e.g. Beginner to Pro"
                value={form.level}
                onChange={(e) => setForm({ ...form, level: e.target.value })}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Course Technical Logo</span>
              <div className="flex items-center gap-2 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-1">
                  <TechLogo nameOrSlug={form.logo_key || form.slug || "fabric"} className="h-full w-full" />
                </div>
                <select
                  aria-label="Course technical logo"
                  value={form.logo_key}
                  onChange={(e) => setForm({ ...form, logo_key: e.target.value })}
                  className="h-10 w-full bg-transparent text-sm text-[var(--ui-text)] outline-none"
                >
                  {TECH_LOGO_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Access Validity (Calendar Months / Lifetime)</span>
              <select
                value={
                  form.validity_months
                    ? `m:${form.validity_months}`
                    : form.validity_days === ""
                      ? ""
                      : "custom"
                }
                onChange={(e) => {
                  const v = e.target.value;
                  if (v.startsWith("m:")) {
                    setForm({ ...form, validity_months: v.slice(2), validity_days: "" });
                  } else if (v === "") {
                    setForm({ ...form, validity_months: "", validity_days: "" });
                  } else {
                    setForm({ ...form, validity_months: "", validity_days: "180" });
                  }
                }}
                aria-label="Course Access Validity"
                className="h-10 w-full rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-sm text-[var(--ui-text)]"
              >
                <option value="">Lifetime (No Expiry)</option>
                <option value="m:1">1 Calendar Month</option>
                <option value="m:3">3 Calendar Months</option>
                <option value="m:6">6 Calendar Months</option>
                <option value="m:12">12 Calendar Months</option>
                <option value="custom">Custom days…</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--ui-text-muted)]">Custom Validity (Days)</span>
              <Input
                type="number"
                min={0}
                max={3650}
                placeholder="Blank if using calendar months or lifetime"
                value={form.validity_days}
                onChange={(e) => setForm({ ...form, validity_days: e.target.value, validity_months: "" })}
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[var(--ui-text-muted)]">Short Summary (shown on course cards)</span>
            <Input
              placeholder="One-line summary of what students will learn"
              value={form.short_description}
              onChange={(e) => setForm({ ...form, short_description: e.target.value })}
            />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-[var(--ui-text-muted)]">
              Syllabus PDF (optional):
            </label>
            <input
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => setSyllabusFile(e.target.files?.[0] ?? null)}
              className="text-xs text-[var(--ui-text-muted)] file:mr-3 file:rounded-[var(--ui-radius-sm)] file:border file:border-[var(--ui-border-strong)] file:bg-[var(--ui-surface-muted)] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[var(--ui-text)]"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-[var(--ui-text-muted)]">
            <input
              type="checkbox"
              checked={form.is_featured}
              onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
            />
            Feature this course on the homepage &amp; catalog highlights
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {instructorList.length > 0 ? (
              <select
                value={form.instructor_user_id}
                onChange={(e) => setForm({ ...form, instructor_user_id: e.target.value })}
                className="h-9 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-xs text-[var(--ui-text)]"
              >
                <option value="">Assign instructor (optional — defaults to creator)</option>
                {instructorList.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.full_name} ({inst.email})
                  </option>
                ))}
              </select>
            ) : <span />}
            <Button type="submit" size="sm" loading={busy}>
              Create course
            </Button>
          </div>
        </form>
      </Card>
      ) : null}

      {!isInstructor ? (
      <div id="categories">
      <Card>
        <CardHeader
          title="Course categories"
          description="Organize courses in the catalog and admin filters"
        />
        <form onSubmit={createCategory} className="mb-4 flex flex-wrap gap-2">
          <Input
            placeholder="Category name (e.g. Cloud Architecture)"
            value={catForm.name}
            onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
            className="max-w-xs"
            required
          />
          <Input
            placeholder="slug (optional)"
            value={catForm.slug}
            onChange={(e) => setCatForm({ ...catForm, slug: e.target.value })}
            className="max-w-[180px]"
          />
          <Button type="submit" size="sm" variant="secondary" loading={catBusy}>
            Add category
          </Button>
        </form>
        <div className="flex flex-wrap gap-2">
          {(categories.data?.items ?? []).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => void toggleCategory(cat)}
              className={`rounded-full border px-3 py-1 text-xs transition ${
                cat.is_active
                  ? "border-[var(--ui-brand)] bg-[var(--ui-brand-soft)] text-[var(--ui-brand)]"
                  : "border-[var(--ui-border)] bg-[var(--ui-surface-muted)] text-[var(--ui-text-subtle)] line-through"
              }`}
              title="Click to toggle active/inactive"
            >
              {cat.name} ({cat.slug})
            </button>
          ))}
          {(categories.data?.items ?? []).length === 0 ? (
            <span className="text-xs text-[var(--ui-text-subtle)]">
              No course categories created yet.
            </span>
          ) : null}
        </div>
      </Card>
      </div>
      ) : null}

      <Card padded={false}>
        {loading ? (
          <div className="p-5">
            <SkeletonTable rows={4} />
          </div>
        ) : error ? (
          <div className="p-5">
            <ErrorState description={error} onRetry={reload} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="border-b border-[var(--ui-border)] bg-[var(--ui-surface-muted)] text-left text-xs uppercase text-[var(--ui-text-subtle)]">
                <tr>
                  <th className="px-4 py-3">Course</th>
                  <th className="px-4 py-3">{isInstructor ? "Students" : "Price"}</th>
                  {!isInstructor ? <th className="px-4 py-3">Instructor</th> : null}
                  <th className="px-4 py-3">Materials</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ui-border)]">
                {(data?.items ?? []).map((course) => (
                  <tr key={course.id} className="align-top hover:bg-[var(--ui-surface-muted)]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-1.5">
                          <TechLogo nameOrSlug={course.logo_key || course.slug} className="h-full w-full" />
                        </div>
                        <div>
                          <p className="font-medium text-[var(--ui-text)]">{course.title}</p>
                          <p className="text-xs text-[var(--ui-text-subtle)]">
                            {course.slug}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[var(--ui-text)]">
                      {isInstructor ? (
                        <Badge tone="neutral">
                          {course.enrolled_students ?? 0} enrolled
                        </Badge>
                      ) : course.is_free_override ? (
                        <div>
                          <Badge tone="success">Free Override</Badge>
                          <p className="mt-0.5 text-[11px] text-[var(--ui-text-subtle)] line-through">
                            {inr(course.discounted_price_inr ?? course.price_inr)}
                          </p>
                        </div>
                      ) : (
                        inr(course.charge_price)
                      )}
                    </td>
                    {!isInstructor ? (
                    <td className="px-4 py-3">
                      {instructorList.length > 0 ? (
                        <select
                          value={course.instructor_user_id ?? ""}
                          onChange={(e) => void assignInstructor(course, e.target.value)}
                          className="h-8 rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] px-2 text-xs text-[var(--ui-text)]"
                        >
                          <option value="">{course.instructor || "Unassigned"}</option>
                          {instructorList.map((inst) => (
                            <option key={inst.id} value={inst.id}>
                              {inst.full_name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs text-[var(--ui-text-muted)]">
                          {course.instructor || "Platform"}
                        </span>
                      )}
                    </td>
                    ) : null}
                    <td className="px-4 py-3 text-xs text-[var(--ui-text-muted)]">
                      {course.materials.length === 0 ? "—" : null}
                      {course.materials.map((m) => (
                        <span key={m.id} className="mr-2 inline-block">
                          {m.title}
                        </span>
                      ))}
                      {uploadFor === course.id ? (
                        <input
                          type="file"
                          accept=".pdf,.png,.jpg,.jpeg,.webp"
                          className="mt-2 block text-xs"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) void upload(course, file);
                          }}
                        />
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={course.status === "published" ? "success" : "neutral"}>
                        {course.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right text-xs whitespace-nowrap">
                      <Link
                        href={`${basePath}/courses/${course.id}`}
                        className={
                          isInstructor
                            ? "inline-flex items-center rounded-[var(--ui-radius-sm)] bg-[var(--ui-brand)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                            : "mr-3 font-medium text-[var(--ui-brand)] hover:underline"
                        }
                      >
                        {isInstructor ? "View Lectures" : "Manage Room & Syllabus"}
                      </Link>
                      {!isInstructor ? (
                        <>
                          <button
                            type="button"
                            onClick={() => void toggleFreeOverride(course)}
                            className="mr-3 text-amber-500 hover:underline"
                          >
                            {course.is_free_override ? "Restore Price" : "Make Free"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setUploadFor(course.id)}
                            className="mr-3 text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
                          >
                            Upload
                          </button>
                          {course.status === "published" ? (
                            <button
                              type="button"
                              onClick={() => void setStatus(course, "archived")}
                              className="text-[var(--ui-danger)] hover:underline"
                            >
                              Archive
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void setStatus(course, "published")}
                              className="text-[var(--ui-success)] hover:underline"
                            >
                              Publish
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void deleteCourse(course)}
                            className="ml-3 text-[var(--ui-danger)] hover:underline"
                          >
                            Delete
                          </button>
                        </>
                      ) : null}
                    </td>
                  </tr>
                ))}
                {data?.items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-[var(--ui-text-subtle)]">
                      No courses yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
