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
            {room.course.type} · {room.course.duration || "Online"}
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
        const isRecorded = room.course.type === "recorded";
        const udemyLectures: UdemyLecture[] = isRecorded
          ? [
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
            ]
          : [];

        const notesMaterials = (room.course_materials ?? []).filter(
          (m) => m.kind !== "recording",
        );

        return (
          <>
            {isRecorded ? (
              udemyLectures.length > 0 ? (
                <UdemyCoursePlayer
                  courseTitle={room.course.title}
                  lectures={udemyLectures}
                  chatHref="/dashboard/chat"
                />
              ) : (
                <Card className="py-12">
                  <div className="mx-auto max-w-md text-center">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] text-[var(--ui-brand)]">
                      <PlayCircle size={22} />
                    </div>
                    <h2 className="text-base font-semibold text-[var(--ui-text)]">
                      Lectures uploading soon...
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ui-text-muted)]">
                      {room.course.instructor_name
                        ? `${room.course.instructor_name} is preparing the video lectures for ${room.course.title}.`
                        : `Your instructor is preparing the video lectures for ${room.course.title}.`}{" "}
                      Uploaded lectures and notes will appear right here.
                    </p>
                  </div>
                </Card>
              )
            ) : null}

            <Card>
              <CardHeader
                title="Course Group Chat"
                description={
                  isRecorded
                    ? "Discuss recorded lectures, ask questions, and connect with your instructor and peers."
                    : "Group chat for this program — connect with your instructor, ask doubts, and get batch updates."
                }
                actions={
                  <Link
                    href="/dashboard/chat"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ui-brand)] hover:underline"
                  >
                    Open Full Group Chat →
                  </Link>
                }
              />
              <div className="space-y-3">
                {hasMoreOlder ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => void loadOlder()}
                    disabled={loadingOlder}
                  >
                    {loadingOlder ? "Loading older messages..." : "Load older messages"}
                  </Button>
                ) : null}

                {chat.length === 0 ? (
                  <p className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-4 text-xs text-[var(--ui-text-muted)]">
                    No messages yet. Start the conversation with your batch!
                  </p>
                ) : (
                  <ul className="max-h-96 space-y-2 overflow-y-auto pr-1">
                    {chat.map((msg) => (
                      <li
                        key={msg.id}
                        className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ui-text-muted)]">
                          <span className="font-semibold text-[var(--ui-text)]">
                            {msg.author}{" "}
                            <span className="font-normal uppercase text-[var(--ui-text-subtle)]">
                              ({msg.role})
                            </span>
                          </span>
                          <span>
                            {new Date(msg.created_at).toLocaleString("en-IN")}
                            {msg.edited_at ? " · edited" : ""}
                          </span>
                        </div>
                        {editing?.id === msg.id ? (
                          <div className="mt-2 flex gap-2">
                            <Input
                              value={editing.body}
                              onChange={(e) => setEditing({ ...editing, body: e.target.value })}
                              className="flex-1"
                            />
                            <Button type="button" size="sm" onClick={() => void saveEdit()}>
                              Save
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={() => setEditing(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--ui-text)]">
                            {msg.body}
                          </p>
                        )}
                        {msg.is_mine && !msg.is_deleted && editing?.id !== msg.id ? (
                          <div className="mt-1.5 flex gap-3 text-[11px]">
                            <button
                              type="button"
                              onClick={() => setEditing({ id: msg.id, body: msg.body })}
                              className="text-[var(--ui-brand)] hover:underline"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void remove(msg.id)}
                              className="text-red-500 hover:underline"
                            >
                              Delete
                            </button>
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}

                <form onSubmit={send} className="flex gap-2 pt-1">
                  <Input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Write a message to the group..."
                    className="flex-1"
                  />
                  <Button type="submit" disabled={sending || !draft.trim()}>
                    <Send size={14} /> {sending ? "Sending..." : "Send"}
                  </Button>
                </form>
              </div>
            </Card>

            {notesMaterials.length > 0 ? (
              <Card>
                <CardHeader
                  title="Course Notes &amp; Materials"
                  description={room.access.sharing_note ?? undefined}
                />
                <ul className="space-y-3">
                  {notesMaterials.map((mat) => {
                    const ext = safeHref(mat.external_url);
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
                          {ext ? (
                            <a
                              href={ext}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ui-brand)] hover:underline"
                            >
                              Open link <ExternalLink size={12} />
                            </a>
                          ) : mat.download_url ? (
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
                      </li>
                    );
                  })}
                </ul>
              </Card>
            ) : null}
          </>
        );
      })()}
    </div>
  );
}
