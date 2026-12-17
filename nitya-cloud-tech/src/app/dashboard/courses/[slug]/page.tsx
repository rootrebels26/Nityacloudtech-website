"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Pin, PlayCircle, Send, UserCheck } from "lucide-react";

import { Badge, Button, Card, CardHeader, ErrorState, Input } from "@/Components/ui";
import { CourseVideoPlayer } from "@/Components/courses/CourseVideoPlayer";
import { UdemyCoursePlayer, type UdemyLecture } from "@/Components/courses/UdemyCoursePlayer";

type Resource = {
  id: number;
  title: string;
  type: string;
  url: string | null;
  description: string | null;
  visibility_from: string | null;
  is_visible: boolean;
  sharing_note: string | null;
};

type Klass = {
  id: number;
  title: string;
  description: string | null;
  starts_at: string;
  duration_minutes: number;
  meet_link: string | null;
  status: string;
  is_visible: boolean;
  resources?: Resource[];
};

type Message = {
  id: number;
  author: string;
  role: string;
  body: string;
  is_pinned: boolean;
  is_deleted: boolean;
  is_mine: boolean;
  edited_at: string | null;
  created_at: string;
  read_by: number;
};

type CourseMaterial = {
  id: number;
  title: string;
  kind: string;
  description: string | null;
  external_url: string | null;
  download_url: string | null;
  is_pinned: boolean;
  sharing_note: string | null;
};

type Room = {
  course: {
    slug: string;
    title: string;
    type: string;
    duration: string | null;
    instructor_name?: string | null;
  };
  access: {
    recording_drive_link: string | null;
    whatsapp_link: string | null;
    next_meet_link: string | null;
    sharing_note: string | null;
  };
  course_materials?: CourseMaterial[];
  classes: Klass[];
  messages: Message[];
  pinned: Message[];
  unread: number;
  seen_through: number;
  has_more: boolean;
  viewer: { id: number; role: string };
};

const RESOURCE_LABELS: Record<string, string> = {
  recording: "Recording",
  pdf: "PDF",
  document: "Document",
  notes: "Notes",
  assignment: "Assignment",
  link: "Link",
};

function safeHref(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export default function CourseRoomPage() {
  const params = useParams();
  const slug = Array.isArray(params.slug) ? params.slug[0] : (params.slug as string);

  const [room, setRoom] = useState<Room | null>(null);
  const [olderMessages, setOlderMessages] = useState<Message[]>([]);
  const [hasMoreOlder, setHasMoreOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [editing, setEditing] = useState<{ id: number; body: string } | null>(null);
  const [activeClass, setActiveClass] = useState<number | null>(null);
  const lastMarked = useRef(0);

  const load = useCallback(async () => {
    const response = await fetch(`/api/user/proxy/courses/${slug}`, { cache: "no-store" });
    if (response.status === 401) {
      window.location.href = "/login";
      return;
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError((data as { error?: { message?: string } })?.error?.message || "Could not open this course.");
      return;
    }
    const parsed = data as Room;
    setError(null);
    setRoom(parsed);
    setHasMoreOlder((prev) => (olderMessages.length === 0 ? parsed.has_more : prev));
  }, [olderMessages.length, slug]);

  useEffect(() => {
    const t0 = setTimeout(() => void load(), 0);
    const timer = setInterval(() => void load(), 5000);
    return () => {
      clearTimeout(t0);
      clearInterval(timer);
    };
  }, [load]);

  const allMessages = useMemo(() => {
    if (!room) return [];
    const seen = new Set<number>();
    const combined: Message[] = [];
    for (const m of [...olderMessages, ...room.messages]) {
      if (!seen.has(m.id)) {
        seen.add(m.id);
        combined.push(m);
      }
    }
    return combined;
  }, [olderMessages, room]);

  const newestId = useMemo(() => {
    if (allMessages.length === 0) return 0;
    return allMessages[allMessages.length - 1].id;
  }, [allMessages]);

  useEffect(() => {
    if (newestId === 0 || newestId === lastMarked.current) return;
    lastMarked.current = newestId;
    void fetch(`/api/user/proxy/courses/${slug}/read`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ last_read_message_id: newestId }),
    });
  }, [newestId, slug]);

  const loadOlder = async () => {
    if (!allMessages.length || loadingOlder) return;
    const oldestId = allMessages[0].id;
    setLoadingOlder(true);
    try {
      const res = await fetch(
        `/api/user/proxy/courses/${slug}/messages?before_id=${oldestId}&limit=30`,
        { cache: "no-store" },
      );
      if (res.ok) {
        const body = (await res.json()) as { items: Message[]; has_more: boolean };
        setOlderMessages((prev) => [...body.items, ...prev]);
        setHasMoreOlder(body.has_more);
      }
    } finally {
      setLoadingOlder(false);
    }
  };

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      await fetch(`/api/user/proxy/courses/${slug}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      setDraft("");
      await load();
    } finally {
      setSending(false);
    }
  };

  const saveEdit = async () => {
    if (!editing) return;
    const body = editing.body.trim();
    if (!body) return;
    await fetch(`/api/user/proxy/courses/${slug}/messages/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    });
    setEditing(null);
    await load();
  };

  const remove = async (id: number) => {
    await fetch(`/api/user/proxy/courses/${slug}/messages/${id}`, { method: "DELETE" });
    await load();
  };

  if (error) {
    return <ErrorState title="Could not open course room" description={error} onRetry={load} />;
  }

  if (!room) {
    return (
      <Card>
        <p className="text-sm text-[var(--ui-text-muted)]">Opening your course room…</p>
      </Card>
    );
  }

  const selected = room.classes.find((item) => item.id === activeClass) ?? room.classes[0] ?? null;
  const chat = allMessages.filter((message) => !message.is_pinned);

  const linkCard = (label: string, rawHref: string | null, hint: string) => {
    const href = safeHref(rawHref);
    return (
      <Card>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ui-text-subtle)]">
          {label}
        </p>
        {href ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ui-brand)] hover:underline"
          >
            Open link <ExternalLink size={13} />
          </a>
        ) : (
          <p className="mt-2 text-xs text-[var(--ui-text-muted)]">{hint}</p>
        )}
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <header>
        <Link href="/dashboard" className="text-xs text-[var(--ui-brand)] hover:underline">
          ← Dashboard
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
            {room.course.title}
          </h1>
          {room.unread > 0 ? <Badge tone="brand">{room.unread} new</Badge> : null}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[var(--ui-text-muted)]">
          <span>
            {room.course.type} · {room.course.duration || "self-paced"}
          </span>
          {room.course.instructor_name ? (
            <span className="inline-flex items-center gap-1">
              <UserCheck size={12} className="text-[var(--ui-brand)]" />
              Instructor: {room.course.instructor_name}
            </span>
          ) : null}
        </div>
      </header>

      {room.access.next_meet_link ? (
        <section>
          {linkCard(
            "Next live meeting",
            room.access.next_meet_link,
            "No upcoming live session link set yet.",
          )}
        </section>
      ) : null}

      {room.pinned.length > 0 ? (
        <section className="space-y-2">
          <h2 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--ui-brand)]">
            <Pin size={13} /> Pinned announcements &amp; links
          </h2>
          {room.pinned.map((message) => (
            <Card key={message.id} className="border-[var(--ui-brand)]/30 bg-[var(--ui-brand-soft)]">
              <p className="text-[11px] text-[var(--ui-text-muted)]">
                {message.author} · {new Date(message.created_at).toLocaleString("en-IN")}
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--ui-text)]">
                {message.body}
              </p>
            </Card>
          ))}
        </section>
      ) : null}

      {(() => {
        const udemyLectures: UdemyLecture[] = [
          ...(room.course_materials ?? [])
            .filter((m) => m.kind === "recording" && Boolean(safeHref(m.external_url)))
            .map((m) => ({
              id: `mat-${m.id}`,
              title: m.title,
              url: safeHref(m.external_url)!,
              description: m.description,
              section: "Course Video",
            })),
          ...room.classes.flatMap((c) =>
            (c.resources ?? [])
              .filter((r) => r.type === "recording" && Boolean(safeHref(r.url)))
              .map((r) => ({
                id: `res-${r.id}`,
                title: r.title,
                url: safeHref(r.url)!,
                description: r.description || c.description,
                section: c.title,
              })),
          ),
        ];
        return udemyLectures.length > 0 ? (
          <UdemyCoursePlayer
            courseTitle={room.course.title}
            lectures={udemyLectures}
            chatHref="/dashboard/chat"
          />
        ) : null;
      })()}

      {(room.course_materials ?? []).length > 0 ? (
        <Card>
          <CardHeader
            title="Video Lectures (Bunny Stream) &amp; Course Materials"
            description={room.access.sharing_note ?? undefined}
          />
          <ul className="space-y-3">
            {(room.course_materials ?? []).map((mat) => {
              const ext = safeHref(mat.external_url);
              const isVideo = mat.kind === "recording" && Boolean(ext);
              return (
                <li
                  key={mat.id}
                  className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-[var(--ui-text)]">{mat.title}</p>
                      <Badge tone={mat.is_pinned ? "brand" : "neutral"}>
                        {mat.is_pinned ? `Pinned · ${mat.kind}` : mat.kind}
                      </Badge>
                    </div>
                    {ext && !isVideo ? (
                      <a
                        href={ext}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ui-brand)] hover:underline"
                      >
                        Open link <ExternalLink size={12} />
                      </a>
                    ) : !ext && mat.download_url ? (
                      <a
                        href={`/api/user/proxy/courses/${room.course.slug}/materials/${mat.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ui-brand)] hover:underline"
                      >
                        Download
                      </a>
                    ) : null}
                  </div>
                  {mat.description ? (
                    <p className="mt-1 whitespace-pre-wrap text-xs text-[var(--ui-text-muted)]">
                      {mat.description}
                    </p>
                  ) : null}
                  {isVideo && ext ? (
                    <div className="mt-3">
                      <CourseVideoPlayer url={ext} title={mat.title} description={mat.description} />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}

      <section className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <Card className="h-fit">
          <CardHeader title="Topics & classes" />
          {room.classes.length === 0 ? (
            <p className="text-xs text-[var(--ui-text-muted)]">
              Your instructor has not scheduled a topic yet.
            </p>
          ) : (
            <ul className="space-y-1 text-sm">
              {room.classes.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setActiveClass(item.id)}
                    className={`w-full rounded-[var(--ui-radius-sm)] px-3 py-2.5 text-left text-xs transition-colors ${
                      selected?.id === item.id
                        ? "bg-[var(--ui-brand-soft)] text-[var(--ui-brand)]"
                        : "text-[var(--ui-text)] hover:bg-[var(--ui-surface-muted)]"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 font-semibold">
                      {(item.resources ?? []).some((r) => r.type === "recording" && r.url) ? (
                        <PlayCircle size={13} className="shrink-0" />
                      ) : null}
                      <span className="truncate">{item.title}</span>
                    </span>
                    {item.description ? (
                      <span className="mt-0.5 line-clamp-2 block text-[11px] text-[var(--ui-text-muted)]">
                        {item.description}
                      </span>
                    ) : null}
                    <span className="mt-1 block text-[10px] text-[var(--ui-text-subtle)]">
                      {new Date(item.starts_at).toLocaleDateString("en-IN")} ·{" "}
                      {item.resources?.length ?? 0} materials
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          {selected ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[var(--ui-text)]">
                    {selected.title}
                  </h2>
                  <p className="text-xs text-[var(--ui-text-subtle)]">
                    {new Date(selected.starts_at).toLocaleString("en-IN")} ·{" "}
                    {selected.duration_minutes} min · {selected.status}
                  </p>
                </div>
                {safeHref(selected.meet_link) ? (
                  <a
                    href={safeHref(selected.meet_link)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-[var(--ui-radius-sm)] bg-[var(--ui-brand)] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Join class <ExternalLink size={12} />
                  </a>
                ) : null}
              </div>

              {selected.description ? (
                <p className="mt-3 whitespace-pre-wrap text-sm text-[var(--ui-text-muted)]">
                  {selected.description}
                </p>
              ) : null}

              {(selected.resources ?? [])
                .filter((r) => r.type === "recording" && Boolean(safeHref(r.url)))
                .map((videoRes) => (
                  <div key={videoRes.id} className="mt-4">
                    <CourseVideoPlayer
                      url={videoRes.url}
                      title={videoRes.title}
                      description={videoRes.description}
                    />
                  </div>
                ))}

              <h3 className="mt-5 text-xs font-semibold uppercase tracking-wide text-[var(--ui-text-subtle)]">
                Lecture Videos, Notes &amp; Resources
              </h3>
              {(selected.resources ?? []).length === 0 ? (
                <p className="mt-2 text-xs text-[var(--ui-text-muted)]">
                  No material released for this topic yet.
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {(selected.resources ?? []).map((resource) => {
                    const url = safeHref(resource.url);
                    return (
                      <li
                        key={resource.id}
                        className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-[var(--ui-text)]">
                              {resource.title}
                            </p>
                            <p className="text-[11px] text-[var(--ui-text-subtle)]">
                              {RESOURCE_LABELS[resource.type] ?? resource.type}
                            </p>
                          </div>
                          {url ? (
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ui-brand)] hover:underline"
                            >
                              Open <ExternalLink size={12} />
                            </a>
                          ) : (
                            <span className="text-[11px] text-[var(--ui-text-subtle)]">
                              Notes only
                            </span>
                          )}
                        </div>
                        {resource.description ? (
                          <p className="mt-1 text-xs text-[var(--ui-text-muted)]">
                            {resource.description}
                          </p>
                        ) : null}
                        {resource.sharing_note && url ? (
                          <p className="mt-1 text-[11px] text-[var(--ui-text-subtle)]">
                            {resource.sharing_note}
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          ) : (
            <p className="text-sm text-[var(--ui-text-muted)]">
              Classes appear here once your instructor schedules them.
            </p>
          )}
        </Card>
      </section>

      {/* Course Discussion */}
      <Card padded={false}>
        <div className="flex items-center justify-between border-b border-[var(--ui-border)] px-5 py-3">
          <h2 className="text-sm font-semibold text-[var(--ui-text)]">Course discussion</h2>
          <span className="text-[11px] text-[var(--ui-text-subtle)]">Live sync (5s)</span>
        </div>

        <div className="max-h-96 space-y-3 overflow-y-auto px-5 py-4">
          {hasMoreOlder ? (
            <div className="text-center">
              <Button size="sm" variant="ghost" loading={loadingOlder} onClick={() => void loadOlder()}>
                Load older messages
              </Button>
            </div>
          ) : null}

          {chat.length === 0 ? (
            <p className="text-sm text-[var(--ui-text-muted)]">
              No messages yet — introduce yourself or ask a question.
            </p>
          ) : null}

          {chat.map((message) => (
            <div
              key={message.id}
              className={`rounded-[var(--ui-radius-sm)] border p-3 ${
                message.role === "admin" || message.role === "instructor"
                  ? "border-[var(--ui-brand)]/25 bg-[var(--ui-brand-soft)]"
                  : "border-[var(--ui-border)] bg-[var(--ui-surface-muted)]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ui-text-subtle)]">
                <span>
                  <strong className="text-[var(--ui-text)]">{message.author}</strong> ({message.role})
                  · {new Date(message.created_at).toLocaleString("en-IN")}
                  {message.edited_at ? " · edited" : ""}
                </span>
                {message.is_mine && message.read_by > 0 ? (
                  <span>seen by {message.read_by}</span>
                ) : null}
              </div>

              {editing?.id === message.id ? (
                <div className="mt-2 flex gap-2">
                  <Input
                    value={editing.body}
                    onChange={(e) => setEditing({ ...editing, body: e.target.value })}
                  />
                  <Button type="button" size="sm" onClick={() => void saveEdit()}>
                    Save
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>
                    Cancel
                  </Button>
                </div>
              ) : (
                <p
                  className={
                    message.is_deleted
                      ? "mt-1 whitespace-pre-wrap text-sm italic text-[var(--ui-text-subtle)]"
                      : "mt-1 whitespace-pre-wrap text-sm text-[var(--ui-text)]"
                  }
                >
                  {message.is_deleted ? "This message was deleted." : message.body}
                </p>
              )}

              {message.is_mine && !message.is_deleted && editing?.id !== message.id ? (
                <div className="mt-1.5 flex gap-3 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setEditing({ id: message.id, body: message.body })}
                    className="text-[var(--ui-text-muted)] hover:text-[var(--ui-brand)]"
                  >
                    edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(message.id)}
                    className="text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)]"
                  >
                    delete
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </div>

        <form onSubmit={send} className="flex flex-wrap items-center gap-2 border-t border-[var(--ui-border)] px-5 py-3">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Message your instructor or classmates…"
            maxLength={2000}
            className="flex-1"
          />
          <Button type="submit" size="sm" loading={sending}>
            <Send size={14} /> Send
          </Button>
          <Link
            href="/dashboard/chat"
            className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] px-3 py-1.5 text-xs font-medium text-[var(--ui-text)] hover:border-[var(--ui-brand)]"
          >
            Attachments &amp; Full Chat →
          </Link>
        </form>
      </Card>
    </div>
  );
}
