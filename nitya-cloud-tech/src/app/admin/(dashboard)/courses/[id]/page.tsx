"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { adminRequest, useAdminApi } from "@/lib/adminApi";

type CourseMaterialItem = {
  id: number;
  title: string;
  kind: string;
  description: string | null;
  external_url: string | null;
  is_pinned: boolean;
  is_public: boolean;
};
type CourseRow = { id: number; title: string; syllabus_path?: string | null; materials?: CourseMaterialItem[] };
type SyllabusRow = {
  id: number;
  module_title: string;
  lesson_title: string | null;
  topic_title: string | null;
  sort_order: number;
};
type Resource = {
  id: number;
  class_id: number;
  title: string;
  type: string;
  url: string | null;
  description: string | null;
  visibility_from: string | null;
  is_visible: boolean;
};
type Klass = {
  id: number;
  title: string;
  starts_at: string;
  meet_link: string | null;
  resources?: Resource[];
};
type Msg = {
  id: number;
  author: string;
  body: string;
  is_pinned: boolean;
  created_at: string;
  is_deleted?: boolean;
};

const field =
  "w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400";

export default function AdminCourseRoomPage() {
  const params = useParams();
  const courseId = Number(Array.isArray(params.id) ? params.id[0] : params.id);

  const courses = useAdminApi<{ items: CourseRow[] }>("courses");
  const course = courses.data?.items.find((c) => c.id === courseId) ?? null;

  const [drive, setDrive] = useState("");
  const [classes, setClasses] = useState<Klass[]>([]);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [classForm, setClassForm] = useState({
    title: "",
    description: "",
    starts_at: "",
    meet_link: "",
    visibility_from: "",
  });
  const [announcement, setAnnouncement] = useState("");
  const [pin, setPin] = useState(true);
  const [materialLinkForm, setMaterialLinkForm] = useState({
    title: "",
    external_url: "",
    description: "",
    kind: "recording",
    is_pinned: true,
  });
  const [syllabusItems, setSyllabusItems] = useState<SyllabusRow[]>([]);
  const [suggestedSyllabus, setSuggestedSyllabus] = useState<{ module_title: string }[]>([]);
  const [syllabusForm, setSyllabusForm] = useState({
    module_title: "",
    lesson_title: "",
    topic_title: "",
  });
  const [resourceForm, setResourceForm] = useState({
    class_id: 0,
    title: "",
    type: "recording",
    url: "",
    visibility_from: "",
  });

  const load = useCallback(async () => {
    const [c, m, sy] = await Promise.all([
      fetch(`/api/admin/proxy/courses/${courseId}/classes`, { cache: "no-store" }),
      fetch(`/api/admin/proxy/courses/${courseId}/messages`, { cache: "no-store" }),
      fetch(`/api/admin/proxy/courses/${courseId}/syllabus/items`, { cache: "no-store" }),
    ]);
    if (c.ok) setClasses((await c.json()).items ?? []);
    if (m.ok) setMessages((await m.json()).items ?? []);
    if (sy.ok) setSyllabusItems((await sy.json()).items ?? []);
  }, [courseId]);

  useEffect(() => {
    // `load` writes state only after its await resolves (mount fetch).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const timer = setInterval(() => void load(), 30000);
    return () => clearInterval(timer);
  }, [load]);

  const saveDrive = async (event: React.FormEvent) => {
    event.preventDefault();
    const result = await adminRequest(`courses/${courseId}`, "PATCH", {
      recording_drive_link: drive.trim(),
    });
    setMessage(result.ok ? "Drive link saved and encrypted." : result.message || "Failed.");
  };

  const addClass = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!classForm.title || !classForm.starts_at) return;
    const result = await adminRequest(`courses/${courseId}/classes`, "POST", {
      title: classForm.title,
      description: classForm.description || undefined,
      starts_at: new Date(classForm.starts_at).toISOString(),
      duration_minutes: 60,
      meet_link: classForm.meet_link || undefined,
      visibility_from: classForm.visibility_from
        ? new Date(classForm.visibility_from).toISOString()
        : undefined,
    });
    if (!result.ok) return setMessage(result.message || "Could not save the class.");
    setClassForm({ title: "", description: "", starts_at: "", meet_link: "", visibility_from: "" });
    setMessage("Class scheduled.");
    await load();
  };

  const addResource = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!resourceForm.class_id || !resourceForm.title.trim()) {
      return setMessage("Pick a class and give the resource a title.");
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
    if (!result.ok) return setMessage(result.message || "Could not save the resource.");
    setResourceForm({ ...resourceForm, title: "", url: "", visibility_from: "" });
    setMessage("Resource added and encrypted at rest.");
    await load();
  };

  const deleteResource = async (resource: Resource) => {
    const result = await adminRequest(
      `courses/${courseId}/classes/${resource.class_id}/resources/${resource.id}`,
      "DELETE",
    );
    setMessage(result.ok ? "Resource removed." : result.message || "Failed.");
    await load();
  };

  const post = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!announcement.trim()) return;
    const result = await adminRequest(`courses/${courseId}/messages`, "POST", {
      body: announcement.trim(),
      is_pinned: pin,
    });
    if (!result.ok) return setMessage(result.message || "Could not post.");
    setAnnouncement("");
    setMessage(pin ? "Pinned announcement posted." : "Message posted.");
    await load();
  };

  const toggle = async (item: Msg) => {
    await adminRequest(`courses/${courseId}/messages/${item.id}/pin`, "POST");
    await load();
  };

  const addDriveMaterial = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!materialLinkForm.title.trim() || !materialLinkForm.external_url.trim()) {
      return setMessage("Provide a title and an https:// Google Drive link.");
    }
    const result = await adminRequest(`courses/${courseId}/materials/link`, "POST", {
      title: materialLinkForm.title.trim(),
      external_url: materialLinkForm.external_url.trim(),
      description: materialLinkForm.description.trim() || undefined,
      kind: materialLinkForm.kind,
      is_pinned: materialLinkForm.is_pinned,
    });
    if (!result.ok) {
      return setMessage(result.message || "Could not save Google Drive link.");
    }
    setMaterialLinkForm({
      title: "",
      external_url: "",
      description: "",
      kind: "recording",
      is_pinned: true,
    });
    setMessage("Google Drive material link shared.");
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
      setMessage("Syllabus upload failed (valid PDF required).");
      return;
    }
    setMessage("Course syllabus PDF uploaded securely.");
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
      sort_order: syllabusItems.length + 1,
    });
    if (res.ok) {
      setSyllabusForm({ module_title: "", lesson_title: "", topic_title: "" });
      await load();
    }
  };

  const removeSyllabusItem = async (itemId: number) => {
    await adminRequest(`courses/${courseId}/syllabus/items/${itemId}`, "DELETE");
    await load();
  };

  return (
    <div className="space-y-8">
      <header>
        <Link href="/admin/courses" className="text-xs text-slate-400 hover:text-cyan-300">
          ← Courses
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-white">
          {course ? course.title : `Course #${courseId}`}
        </h1>
        <p className="text-sm text-slate-400">
          Deliver the recordings folder, schedule classes and pin the group link.
        </p>
      </header>

      {message ? <p className="text-sm text-cyan-300">{message}</p> : null}

      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">Course Syllabus PDF &amp; Structured Modules</h2>
            <p className="text-xs text-slate-400">
              Upload a complete PDF syllabus, preview or download it, and build Module → Lesson → Topic items.
            </p>
          </div>
          {course?.syllabus_path ? (
            <div className="flex gap-2">
              <a
                href={`/api/admin/proxy/courses/${courseId}/syllabus?inline=1`}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-cyan-300 hover:bg-white/5"
              >
                Preview PDF
              </a>
              <button
                type="button"
                onClick={() => void extractSyllabusSuggestions()}
                className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/5"
              >
                Extract Module Headings
              </button>
            </div>
          ) : null}
        </div>

        <input
          type="file"
          accept=".pdf"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void uploadSyllabusPdf(f);
          }}
          className="text-xs text-slate-300"
        />

        {suggestedSyllabus.length > 0 ? (
          <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3 space-y-2 text-xs">
            <p className="font-semibold text-cyan-300">
              Extracted PDF suggestions (click to add to curriculum):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {suggestedSyllabus.map((sug, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() =>
                    setSyllabusForm((f) => ({ ...f, module_title: sug.module_title }))
                  }
                  className="rounded-md border border-cyan-400/30 px-2 py-1 text-slate-200 hover:bg-cyan-500/20"
                >
                  + {sug.module_title}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <form onSubmit={addSyllabusItem} className="grid gap-2 sm:grid-cols-4">
          <input
            className={field}
            placeholder="Module title (required)"
            value={syllabusForm.module_title}
            onChange={(e) => setSyllabusForm((f) => ({ ...f, module_title: e.target.value }))}
          />
          <input
            className={field}
            placeholder="Lesson title (optional)"
            value={syllabusForm.lesson_title}
            onChange={(e) => setSyllabusForm((f) => ({ ...f, lesson_title: e.target.value }))}
          />
          <input
            className={field}
            placeholder="Topic (optional)"
            value={syllabusForm.topic_title}
            onChange={(e) => setSyllabusForm((f) => ({ ...f, topic_title: e.target.value }))}
          />
          <button
            type="submit"
            className="rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-3 py-2 text-xs font-semibold text-white"
          >
            Add Syllabus Item
          </button>
        </form>

        {syllabusItems.length > 0 ? (
          <ul className="divide-y divide-white/5 text-xs">
            {syllabusItems.map((si) => (
              <li key={si.id} className="flex items-center justify-between py-2">
                <span className="text-slate-200">
                  <strong>{si.module_title}</strong>
                  {si.lesson_title ? ` → ${si.lesson_title}` : ""}
                  {si.topic_title ? ` → ${si.topic_title}` : ""}
                </span>
                <button
                  type="button"
                  onClick={() => void removeSyllabusItem(si.id)}
                  className="text-slate-400 hover:text-red-300"
                >
                  remove
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <form onSubmit={saveDrive} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="mb-3 text-sm font-semibold text-white">Recordings Folder (Google Drive)</h2>
        <input className={field} value={drive} onChange={(e) => setDrive(e.target.value)}
          placeholder="https://drive.google.com/drive/folders/…" />
        <button type="submit"
          className="mt-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-sm font-semibold text-white">
          Save link
        </button>
      </form>

      <form onSubmit={addDriveMaterial} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="mb-1 text-sm font-semibold text-white">Share &amp; Pin Course Google Drive Links</h2>
        <p className="mb-3 text-xs text-slate-400">
          Reference Google Drive videos, slides, or notes by HTTPS link without uploading or zipping video files.
          Students only see links they are enrolled for, and Drive permissions stay in your Google Drive.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <input className={field} placeholder="Material title (e.g. Week 1 Recording & Slides)"
            value={materialLinkForm.title}
            onChange={(e) => setMaterialLinkForm({ ...materialLinkForm, title: e.target.value })} />
          <select className={field} value={materialLinkForm.kind}
            onChange={(e) => setMaterialLinkForm({ ...materialLinkForm, kind: e.target.value })}>
            <option value="recording">Drive Video / Recording</option>
            <option value="link">Drive Folder / Link</option>
            <option value="pdf">Drive PDF / Notes</option>
            <option value="assignment">Drive Assignment</option>
          </select>
        </div>
        <input className={`${field} mt-3`} placeholder="https://drive.google.com/file/d/…"
          value={materialLinkForm.external_url}
          onChange={(e) => setMaterialLinkForm({ ...materialLinkForm, external_url: e.target.value })} />
        <textarea className={`${field} mt-3`} rows={2} placeholder="Description / instructions (optional)"
          value={materialLinkForm.description}
          onChange={(e) => setMaterialLinkForm({ ...materialLinkForm, description: e.target.value })} />
        <label className="mt-2 flex items-center gap-2 text-xs text-slate-300">
          <input type="checkbox" checked={materialLinkForm.is_pinned}
            onChange={(e) => setMaterialLinkForm({ ...materialLinkForm, is_pinned: e.target.checked })} />
          Pin at top of student course materials
        </label>
        <button type="submit"
          className="mt-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-sm font-semibold text-white">
          Share Drive Link
        </button>

        {(course?.materials ?? []).length > 0 ? (
          <ul className="mt-4 space-y-2 text-sm">
            {(course?.materials ?? []).map((mat) => (
              <li key={mat.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-2">
                <div>
                  <p className="text-slate-200">
                    {mat.is_pinned ? "📌 " : ""}{mat.title} <span className="text-xs text-slate-500">({mat.kind})</span>
                  </p>
                  {mat.description ? <p className="text-xs text-slate-400">{mat.description}</p> : null}
                </div>
                <div className="flex items-center gap-3">
                  <button type="button" onClick={() => toggleMaterialPin(mat.id)}
                    className="text-xs text-cyan-300 hover:underline">
                    {mat.is_pinned ? "Unpin" : "Pin"}
                  </button>
                  <button type="button" onClick={() => deleteCourseMaterial(mat.id)}
                    className="text-xs text-slate-400 hover:text-red-300">
                    remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </form>

      <form onSubmit={addClass} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="mb-3 text-sm font-semibold text-white">Schedule a class (topic-wise)</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <input className={field} placeholder="Topic title, e.g. Python Functions"
            value={classForm.title}
            onChange={(e) => setClassForm({ ...classForm, title: e.target.value })} />
          <input className={field} type="datetime-local" value={classForm.starts_at}
            onChange={(e) => setClassForm({ ...classForm, starts_at: e.target.value })} />
          <input className={field} placeholder="Meet / Zoom link" value={classForm.meet_link}
            onChange={(e) => setClassForm({ ...classForm, meet_link: e.target.value })} />
          <label className="text-xs text-slate-400">
            Visible to students from (optional)
            <input className={field} type="datetime-local" value={classForm.visibility_from}
              onChange={(e) => setClassForm({ ...classForm, visibility_from: e.target.value })} />
          </label>
        </div>
        <textarea className={`${field} mt-3`} rows={2} placeholder="What this class covers…"
          value={classForm.description}
          onChange={(e) => setClassForm({ ...classForm, description: e.target.value })} />
        <button type="submit"
          className="mt-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-sm font-semibold text-white">
          Add class
        </button>
        <ul className="mt-4 space-y-2 text-sm">
          {classes.map((item) => (
            <li key={item.id} className="flex flex-wrap justify-between gap-2 border-b border-white/5 pb-2">
              <span className="text-slate-200">{item.title}</span>
              <span className="text-xs text-slate-400">
                {new Date(item.starts_at).toLocaleString("en-IN")}
              </span>
              <span className="text-xs text-cyan-300">
                {item.meet_link ? "link set" : "no link"} · {item.resources?.length ?? 0} resources
              </span>
            </li>
          ))}
        </ul>
      </form>

      <form onSubmit={addResource} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="mb-1 text-sm font-semibold text-white">Class resources (Google Drive, PDF, notes)</h2>
        <p className="mb-3 text-xs text-slate-500">
          Drive links are validated, normalised and encrypted at rest. Sharing permissions
          stay with you in Google Drive — students see a clear message if a file is not shared.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <select className={field} value={resourceForm.class_id}
            onChange={(e) => setResourceForm({ ...resourceForm, class_id: Number(e.target.value) })}>
            <option value={0}>Select a class…</option>
            {classes.map((item) => (
              <option key={item.id} value={item.id}>{item.title}</option>
            ))}
          </select>
          <input className={field} placeholder="Resource title" value={resourceForm.title}
            onChange={(e) => setResourceForm({ ...resourceForm, title: e.target.value })} />
          <select className={field} value={resourceForm.type}
            onChange={(e) => setResourceForm({ ...resourceForm, type: e.target.value })}>
            <option value="recording">Recording</option>
            <option value="pdf">PDF</option>
            <option value="document">Document</option>
            <option value="notes">Notes (text only)</option>
            <option value="assignment">Assignment</option>
            <option value="link">External link</option>
          </select>
          <label className="text-xs text-slate-400">
            Visible from (optional)
            <input className={field} type="datetime-local" value={resourceForm.visibility_from}
              onChange={(e) => setResourceForm({ ...resourceForm, visibility_from: e.target.value })} />
          </label>
        </div>
        <input className={`${field} mt-3`} placeholder="https://drive.google.com/file/d/…"
          value={resourceForm.url}
          onChange={(e) => setResourceForm({ ...resourceForm, url: e.target.value })} />
        <button type="submit"
          className="mt-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-sm font-semibold text-white">
          Add resource
        </button>

        <ul className="mt-4 space-y-2 text-sm">
          {classes.flatMap((item) =>
            (item.resources ?? []).map((resource) => (
              <li key={resource.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-2">
                <div>
                  <p className="text-slate-200">{resource.title}</p>
                  <p className="text-[11px] text-slate-500">
                    {resource.type} · {item.title}
                    {resource.visibility_from
                      ? ` · visible ${new Date(resource.visibility_from).toLocaleString("en-IN")}`
                      : " · visible now"}
                  </p>
                </div>
                <button type="button" onClick={() => deleteResource(resource)}
                  className="text-xs text-slate-400 hover:text-red-300">remove</button>
              </li>
            )),
          )}
        </ul>
      </form>

      <form onSubmit={post} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="mb-3 text-sm font-semibold text-white">Announcement / pinned link</h2>
        <textarea className={field} rows={3} value={announcement}
          placeholder="e.g. Join the WhatsApp group: https://chat.whatsapp.com/…"
          onChange={(e) => setAnnouncement(e.target.value)} />
        <label className="mt-2 flex items-center gap-2 text-xs text-slate-300">
          <input type="checkbox" checked={pin} onChange={(e) => setPin(e.target.checked)} />
          Pin to the top of the course room
        </label>
        <button type="submit"
          className="mt-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-sm font-semibold text-white">
          Post
        </button>
      </form>

      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="mb-3 text-sm font-semibold text-white">Wall</h2>
        <ul className="space-y-3 text-sm">
          {messages.map((item) => (
            <li key={item.id}
              className="flex items-start justify-between gap-3 border-b border-white/5 pb-2">
              <div>
                <p className="text-[11px] text-slate-500">
                  {item.author} · {new Date(item.created_at).toLocaleString("en-IN")}
                </p>
                <p className={item.is_pinned ? "text-cyan-200" : "text-slate-300"}>{item.body}</p>
              </div>
              <button onClick={() => toggle(item)}
                className="text-xs text-slate-400 hover:text-cyan-300">
                {item.is_pinned ? "unpin" : "pin"}
              </button>
            </li>
          ))}
          {messages.length === 0 ? <li className="text-slate-500">Nothing posted yet.</li> : null}
        </ul>
      </section>
    </div>
  );
}
