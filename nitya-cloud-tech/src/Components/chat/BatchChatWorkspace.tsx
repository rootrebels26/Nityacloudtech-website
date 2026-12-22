"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  FileText,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  Paperclip,
  Pin,
  RefreshCw,
  Reply,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Unlock,
  UploadCloud,
  X,
} from "lucide-react";

import { Badge, Button, Card, Input, useToast } from "@/Components/ui";

export type ChatAttachment = {
  id: number;
  original_filename: string;
  mime_type: string;
  extension: string;
  size_bytes: number;
  file_kind: "image" | "document" | string;
  download_url: string;
};

export type ChatRoomItem = {
  id: number;
  slug: string;
  title: string;
  room_type: string;
  course_id: number;
  course_slug: string | null;
  course_title: string | null;
  batch_id: number | null;
  batch_name: string | null;
  is_locked: boolean;
  can_moderate: boolean;
  is_admin?: boolean;
  unread: number;
  last_message: {
    id: number;
    author: string;
    role: string;
    body: string;
    created_at: string;
  } | null;
};

export type ChatMessageItem = {
  id: number;
  room_id: number | null;
  reply_to_id: number | null;
  author: string;
  role: "admin" | "instructor" | "student" | string;
  message_type: string;
  body: string;
  is_pinned: boolean;
  is_deleted: boolean;
  moderated?: boolean;
  is_mine: boolean;
  attachments: ChatAttachment[];
  created_at: string;
  read_by: number;
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function roleBadge(role: string) {
  if (role === "admin") {
    return (
      <Badge tone="info" className="text-[10px] font-semibold">
        Admin
      </Badge>
    );
  }
  if (role === "instructor") {
    return (
      <Badge tone="success" className="text-[10px] font-semibold">
        Instructor
      </Badge>
    );
  }
  return (
    <Badge tone="neutral" className="text-[10px]">
      Student
    </Badge>
  );
}

const ACCEPTED_CHAT_FILES = ".png,.jpg,.jpeg,.webp,.pdf,.docx,.pptx,.xlsx";

export function BatchChatWorkspace({
  initialCourseSlug,
  initialBatchId,
}: {
  initialCourseSlug?: string;
  initialBatchId?: number;
}) {
  const { toast } = useToast();
  const [rooms, setRooms] = useState<ChatRoomItem[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [roomSearch, setRoomSearch] = useState("");
  const [msgSearch, setMsgSearch] = useState("");
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [pinned, setPinned] = useState<ChatMessageItem[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState<ChatMessageItem | null>(null);
  const [isAnnouncement, setIsAnnouncement] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<ChatAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [showPinned, setShowPinned] = useState(true);
  const [lightboxUrl, setLightboxUrl] = useState<{ url: string; name: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const loadRooms = useCallback(async () => {
    setLoadingRooms(true);
    try {
      const qs = new URLSearchParams();
      if (initialCourseSlug) qs.set("course_slug", initialCourseSlug);
      if (initialBatchId) qs.set("batch_id", String(initialBatchId));
      const res = await fetch(`/api/user/proxy/chat/rooms?${qs.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as { items?: ChatRoomItem[] };
      const list = json.items ?? [];
      setRooms(list);
      setSelectedRoomId((prev) => {
        if (prev && list.some((r) => r.id === prev)) return prev;
        return list[0]?.id ?? null;
      });
    } finally {
      setLoadingRooms(false);
    }
  }, [initialBatchId, initialCourseSlug]);

  const loadMessages = useCallback(
    async (roomId: number, query = "", beforeId?: number) => {
      setLoadingMsgs(true);
      try {
        const qs = new URLSearchParams();
        if (query.trim()) qs.set("q", query.trim());
        if (beforeId) qs.set("before_id", String(beforeId));
        const res = await fetch(
          `/api/user/proxy/chat/rooms/${roomId}/messages?${qs.toString()}`,
          { cache: "no-store" },
        );
        if (!res.ok) return;
        const json = (await res.json()) as {
          messages?: ChatMessageItem[];
          pinned?: ChatMessageItem[];
          has_more?: boolean;
          room?: ChatRoomItem;
        };
        if (beforeId) {
          setMessages((prev) => [...(json.messages ?? []), ...prev]);
        } else {
          setMessages(json.messages ?? []);
        }
        setPinned(json.pinned ?? []);
        setHasMore(Boolean(json.has_more));
        if (json.room) {
          setRooms((prev) => prev.map((r) => (r.id === json.room!.id ? json.room! : r)));
        }
      } finally {
        setLoadingMsgs(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadRooms();
  }, [loadRooms]);

  useEffect(() => {
    if (!selectedRoomId) return;
    void loadMessages(selectedRoomId, msgSearch);
    const timer = setInterval(() => {
      void loadMessages(selectedRoomId, msgSearch);
    }, 10_000);
    return () => clearInterval(timer);
  }, [selectedRoomId, msgSearch, loadMessages]);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === selectedRoomId) ?? null,
    [rooms, selectedRoomId],
  );

  const filteredRooms = useMemo(() => {
    const q = roomSearch.trim().toLowerCase();
    if (!q) return rooms;
    return rooms.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        (r.course_title ?? "").toLowerCase().includes(q) ||
        (r.batch_name ?? "").toLowerCase().includes(q),
    );
  }, [rooms, roomSearch]);

  const uploadFiles = async (files: FileList | File[]) => {
    if (!activeRoom || !files.length) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch(
          `/api/user/proxy/chat/rooms/${activeRoom.id}/attachments`,
          { method: "POST", body: fd },
        );
        const json = (await res.json().catch(() => ({}))) as {
          attachment?: ChatAttachment;
          error?: { message?: string };
        };
        if (!res.ok || !json.attachment) {
          toast({
            tone: "error",
            title: `Upload failed: ${file.name}`,
            description: json.error?.message || "Invalid or unsafe file rejected by server.",
          });
          continue;
        }
        setPendingAttachments((prev) => [...prev, json.attachment!]);
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSend = async (event?: React.FormEvent) => {
    if (event) event.preventDefault();
    if (!activeRoom || sending || uploading) return;
    if (!body.trim() && pendingAttachments.length === 0) return;

    setSending(true);
    try {
      const res = await fetch(`/api/user/proxy/chat/rooms/${activeRoom.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: body.trim(),
          attachment_ids: pendingAttachments.map((a) => a.id),
          reply_to_id: replyTo?.id ?? null,
          is_pinned: activeRoom.can_moderate && isAnnouncement,
          message_type: activeRoom.can_moderate && isAnnouncement ? "announcement" : "text",
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        message?: ChatMessageItem;
        error?: { message?: string };
      };
      if (!res.ok || !json.message) {
        toast({
          tone: "error",
          title: "Could not send message",
          description: json.error?.message || "Please try again.",
        });
        return;
      }
      setBody("");
      setPendingAttachments([]);
      setReplyTo(null);
      setIsAnnouncement(false);
      await loadMessages(activeRoom.id, msgSearch);
      setTimeout(() => scrollEndRef.current?.scrollIntoView({ behavior: "smooth" }), 80);
    } finally {
      setSending(false);
    }
  };

  const togglePin = async (msg: ChatMessageItem) => {
    if (!activeRoom?.can_moderate) return;
    const res = await fetch(`/api/user/proxy/chat/messages/${msg.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_pinned: !msg.is_pinned }),
    });
    if (res.ok && activeRoom) {
      await loadMessages(activeRoom.id, msgSearch);
    }
  };

  const deleteMessage = async (msg: ChatMessageItem) => {
    const res = await fetch(`/api/user/proxy/chat/messages/${msg.id}`, {
      method: "DELETE",
    });
    if (res.ok && activeRoom) {
      setMessages((prev) => prev.filter((m) => m.id !== msg.id));
      setPinned((prev) => prev.filter((m) => m.id !== msg.id));
      toast({ tone: "success", title: "Message deleted permanently" });
      await loadMessages(activeRoom.id, msgSearch);
    }
  };

  const clearRoomMessages = async () => {
    if (!activeRoom?.is_admin) return;
    if (!window.confirm(`Permanently delete ALL messages in "${activeRoom.title}" for everyone?`)) {
      return;
    }
    const res = await fetch(`/api/user/proxy/chat/rooms/${activeRoom.id}/messages`, {
      method: "DELETE",
    });
    if (res.ok) {
      setMessages([]);
      setPinned([]);
      toast({ tone: "success", title: "All chat messages deleted permanently" });
      await loadRooms();
    }
  };

  const deleteFullChat = async () => {
    if (!activeRoom?.is_admin) return;
    if (!window.confirm(`Completely delete the chat "${activeRoom.title}" and all its messages?`)) {
      return;
    }
    const res = await fetch(`/api/user/proxy/chat/rooms/${activeRoom.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setMessages([]);
      setPinned([]);
      setSelectedRoomId(null);
      toast({ tone: "success", title: "Chat deleted permanently" });
      await loadRooms();
    }
  };

  const toggleLock = async () => {
    if (!activeRoom?.can_moderate) return;
    const res = await fetch(`/api/user/proxy/chat/rooms/${activeRoom.id}/lock`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_locked: !activeRoom.is_locked }),
    });
    if (res.ok) {
      toast({
        tone: "success",
        title: activeRoom.is_locked ? "Chat unlocked" : "Chat locked (staff-only)",
      });
      await loadRooms();
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
      {/* Room Sidebar */}
      <Card className="flex max-h-[720px] flex-col overflow-hidden !p-0">
        <div className="border-b border-[var(--ui-border)] p-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--ui-text)]">
              Course group chats
            </h2>
            <button
              type="button"
              onClick={() => void loadRooms()}
              className="rounded-md p-1.5 text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)]"
              title="Refresh rooms"
            >
              <RefreshCw size={14} />
            </button>
          </div>
          <div className="relative mt-2">
            <Search
              size={13}
              className="pointer-events-none absolute left-2.5 top-2.5 text-[var(--ui-text-muted)]"
            />
            <Input
              value={roomSearch}
              onChange={(e) => setRoomSearch(e.target.value)}
              placeholder="Search course..."
              className="h-8 pl-8 text-xs"
            />
          </div>
        </div>

        <div className="flex-1 divide-y divide-[var(--ui-border)] overflow-y-auto">
          {loadingRooms ? (
            <p className="p-4 text-xs text-[var(--ui-text-muted)]">Loading rooms…</p>
          ) : filteredRooms.length === 0 ? (
            <div className="p-5 text-center text-xs text-[var(--ui-text-muted)]">
              <MessageSquare className="mx-auto mb-2 h-6 w-6 opacity-50" />
              No active course chat rooms found.
            </div>
          ) : (
            filteredRooms.map((room) => {
              const active = room.id === selectedRoomId;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => {
                    setSelectedRoomId(room.id);
                    setReplyTo(null);
                    setPendingAttachments([]);
                  }}
                  className={`flex w-full flex-col gap-1 px-3.5 py-3 text-left transition-colors ${
                    active
                      ? "bg-[var(--ui-accent)]/10 border-l-2 border-l-[var(--ui-accent)]"
                      : "hover:bg-[var(--ui-surface-2)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-[var(--ui-text)]">
                      {room.course_title || room.title}
                    </span>
                    {room.unread > 0 ? (
                      <Badge tone="info" className="px-1.5 py-0 text-[10px]">
                        {room.unread}
                      </Badge>
                    ) : null}
                  </div>
                  <span className="truncate text-[11px] text-[var(--ui-text-muted)]">
                    {room.course_title || room.title}
                  </span>
                  {room.last_message ? (
                    <span className="truncate text-[11px] text-[var(--ui-text-muted)]">
                      <strong>{room.last_message.author}:</strong> {room.last_message.body}
                    </span>
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      </Card>

      {/* Active Chat Panel */}
      <Card className="flex min-h-[600px] max-h-[720px] flex-col overflow-hidden !p-0">
        {!activeRoom ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <MessageSquare className="h-10 w-10 text-[var(--ui-text-muted)] opacity-50" />
            <p className="mt-3 text-sm font-medium text-[var(--ui-text)]">
              Select a course group chat
            </p>
            <p className="mt-1 text-xs text-[var(--ui-text-muted)]">
              Messages and shared attachments stay strictly isolated inside each course.
            </p>
          </div>
        ) : (
          <>
            {/* Room Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ui-border)] bg-[var(--ui-surface-2)]/60 px-4 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="truncate text-sm font-semibold text-[var(--ui-text)]">
                    {activeRoom.title}
                  </h3>
                  {activeRoom.is_locked ? (
                    <Badge tone="warning" className="text-[10px]">
                      <Lock size={10} /> Locked
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-0.5 text-[11px] text-[var(--ui-text-muted)]">
                  Course-scoped discussion · Verified file uploads &amp; role badges enforced by server
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-44">
                  <Search
                    size={12}
                    className="pointer-events-none absolute left-2.5 top-2.5 text-[var(--ui-text-muted)]"
                  />
                  <Input
                    value={msgSearch}
                    onChange={(e) => setMsgSearch(e.target.value)}
                    placeholder="Search messages…"
                    className="h-8 pl-7 text-xs"
                  />
                </div>
                {pinned.length > 0 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setShowPinned((v) => !v)}
                  >
                    <Pin size={12} /> Pinned ({pinned.length})
                  </Button>
                ) : null}
                {activeRoom.can_moderate ? (
                  <Button type="button" size="sm" variant="secondary" onClick={toggleLock}>
                    {activeRoom.is_locked ? <Unlock size={12} /> : <Lock size={12} />}
                    {activeRoom.is_locked ? "Unlock" : "Lock"}
                  </Button>
                ) : null}
                {activeRoom.is_admin ? (
                  <>
                    <Button type="button" size="sm" variant="secondary" onClick={() => void clearRoomMessages()}>
                      <Trash2 size={12} /> Clear Messages
                    </Button>
                    <Button type="button" size="sm" variant="danger" onClick={() => void deleteFullChat()}>
                      <Trash2 size={12} /> Delete Chat
                    </Button>
                  </>
                ) : null}
              </div>
            </div>

            {/* Pinned Announcements Strip */}
            {showPinned && pinned.length > 0 ? (
              <div className="border-b border-[var(--ui-border)] bg-[var(--ui-accent)]/5 px-4 py-2 text-xs">
                <p className="mb-1 flex items-center gap-1.5 font-semibold text-[var(--ui-accent)]">
                  <Pin size={12} /> Pinned announcement
                </p>
                <div className="space-y-1">
                  {pinned.slice(0, 2).map((p) => (
                    <div key={p.id} className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[var(--ui-text)]">
                        <strong>{p.author}:</strong> {p.body}
                      </span>
                      <span className="shrink-0 text-[10px] text-[var(--ui-text-muted)]">
                        {new Date(p.created_at).toLocaleDateString("en-IN")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Message Feed */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                if (e.dataTransfer.files?.length) {
                  void uploadFiles(e.dataTransfer.files);
                }
              }}
              className={`relative flex-1 space-y-3 overflow-y-auto p-4 ${
                dragOver ? "ring-2 ring-inset ring-[var(--ui-accent)] bg-[var(--ui-accent)]/5" : ""
              }`}
            >
              {hasMore ? (
                <div className="text-center">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={loadingMsgs}
                    onClick={() => {
                      const oldest = messages[0]?.id;
                      if (oldest) void loadMessages(activeRoom.id, msgSearch, oldest);
                    }}
                  >
                    Load earlier messages
                  </Button>
                </div>
              ) : null}

              {messages.length === 0 && !loadingMsgs ? (
                <div className="py-12 text-center text-xs text-[var(--ui-text-muted)]">
                  No messages yet. Start the conversation or drag &amp; drop slides/screenshots here.
                </div>
              ) : (
                messages.map((msg) => {
                  const replyParent = msg.reply_to_id
                    ? messages.find((m) => m.id === msg.reply_to_id)
                    : null;
                  return (
                    <div
                      key={msg.id}
                      className={`group flex flex-col ${msg.is_mine ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl border px-3.5 py-2.5 text-sm shadow-sm sm:max-w-[72%] ${
                          msg.message_type === "announcement"
                            ? "border-[var(--ui-accent)]/40 bg-[var(--ui-accent)]/10"
                            : msg.is_mine
                              ? "border-[var(--ui-accent)]/30 bg-[var(--ui-accent)]/15"
                              : "border-[var(--ui-border)] bg-[var(--ui-surface-2)]"
                        }`}
                      >
                        <div className="mb-1 flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-[var(--ui-text)]">
                            {msg.author}
                          </span>
                          {roleBadge(msg.role)}
                          {msg.is_pinned ? (
                            <Pin size={11} className="text-[var(--ui-accent)]" />
                          ) : null}
                          <span className="ml-auto text-[10px] text-[var(--ui-text-muted)]">
                            {new Date(msg.created_at).toLocaleTimeString("en-IN", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>

                        {replyParent ? (
                          <div className="mb-1.5 rounded-lg border-l-2 border-[var(--ui-accent)] bg-black/10 px-2.5 py-1 text-[11px] text-[var(--ui-text-muted)]">
                            <strong>{replyParent.author}:</strong>{" "}
                            {replyParent.body.slice(0, 80)}
                          </div>
                        ) : null}

                        <p
                          className={`whitespace-pre-wrap break-words text-sm leading-relaxed ${
                            msg.is_deleted
                              ? "italic text-[var(--ui-text-muted)]"
                              : "text-[var(--ui-text)]"
                          }`}
                        >
                          {msg.body}
                        </p>

                        {/* Attachments */}
                        {msg.attachments?.length > 0 && !msg.is_deleted ? (
                          <div className="mt-2 space-y-2">
                            {msg.attachments.map((att) => {
                              const dlUrl = `/api/user/proxy${att.download_url}`;
                              if (att.file_kind === "image") {
                                const inlineUrl = `${dlUrl}?inline=1`;
                                return (
                                  <div
                                    key={att.id}
                                    className="overflow-hidden rounded-xl border border-[var(--ui-border)] bg-black/20"
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={inlineUrl}
                                      alt={att.original_filename}
                                      onClick={() =>
                                        setLightboxUrl({
                                          url: inlineUrl,
                                          name: att.original_filename,
                                        })
                                      }
                                      className="max-h-56 w-auto cursor-pointer object-contain"
                                    />
                                    <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px] text-[var(--ui-text-muted)]">
                                      <span className="flex items-center gap-1 truncate">
                                        <ImageIcon size={12} /> {att.original_filename}
                                      </span>
                                      <a
                                        href={dlUrl}
                                        download={att.original_filename}
                                        className="font-medium text-[var(--ui-accent)] hover:underline"
                                      >
                                        Download
                                      </a>
                                    </div>
                                  </div>
                                );
                              }
                              return (
                                <a
                                  key={att.id}
                                  href={dlUrl}
                                  download={att.original_filename}
                                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2 text-xs hover:border-[var(--ui-accent)]"
                                >
                                  <span className="flex min-w-0 items-center gap-2">
                                    <FileText size={15} className="shrink-0 text-[var(--ui-accent)]" />
                                    <span className="truncate font-medium text-[var(--ui-text)]">
                                      {att.original_filename}
                                    </span>
                                  </span>
                                  <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-[var(--ui-text-muted)]">
                                    {formatBytes(att.size_bytes)}
                                    <Download size={12} />
                                  </span>
                                </a>
                              );
                            })}
                          </div>
                        ) : null}

                        {!msg.is_deleted ? (
                          <div className="mt-1.5 flex items-center justify-end gap-2 text-[10px] text-[var(--ui-text-muted)]">
                            {msg.is_mine && msg.read_by > 0 ? (
                              <span className="text-[var(--ui-accent)]">Seen</span>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => setReplyTo(msg)}
                              className="inline-flex items-center gap-1 hover:text-[var(--ui-text)]"
                            >
                              <Reply size={11} /> Reply
                            </button>
                            {activeRoom.can_moderate ? (
                              <button
                                type="button"
                                onClick={() => void togglePin(msg)}
                                className="inline-flex items-center gap-1 hover:text-[var(--ui-text)]"
                              >
                                <Pin size={11} /> {msg.is_pinned ? "Unpin" : "Pin"}
                              </button>
                            ) : null}
                            {msg.is_mine || activeRoom.can_moderate ? (
                              <button
                                type="button"
                                onClick={() => void deleteMessage(msg)}
                                className="inline-flex items-center gap-1 hover:text-red-400"
                              >
                                <Trash2 size={11} /> Remove
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={scrollEndRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSend}
              className="border-t border-[var(--ui-border)] bg-[var(--ui-surface)] p-3 space-y-2"
            >
              {replyTo ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-3 py-1.5 text-xs">
                  <span className="truncate text-[var(--ui-text-muted)]">
                    Replying to <strong>{replyTo.author}:</strong> {replyTo.body}
                  </span>
                  <button type="button" onClick={() => setReplyTo(null)}>
                    <X size={14} />
                  </button>
                </div>
              ) : null}

              {pendingAttachments.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {pendingAttachments.map((att) => (
                    <span
                      key={att.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ui-accent)]/40 bg-[var(--ui-accent)]/10 px-2.5 py-1 text-xs text-[var(--ui-text)]"
                    >
                      {att.file_kind === "image" ? (
                        <ImageIcon size={12} />
                      ) : (
                        <FileText size={12} />
                      )}
                      <span className="max-w-[160px] truncate">{att.original_filename}</span>
                      <span className="text-[10px] text-[var(--ui-text-muted)]">
                        ({formatBytes(att.size_bytes)})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingAttachments((prev) => prev.filter((x) => x.id !== att.id))
                        }
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}

              {activeRoom.is_locked && !activeRoom.can_moderate ? (
                <p className="rounded-lg bg-[var(--ui-surface-2)] px-3 py-2 text-xs text-[var(--ui-text-muted)]">
                  This course chat is temporarily locked for instructor announcements.
                </p>
              ) : (
                <>
                  <div className="flex items-end gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept={ACCEPTED_CHAT_FILES}
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files?.length) void uploadFiles(e.target.files);
                      }}
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={uploading}
                      onClick={() => fileInputRef.current?.click()}
                      title="Attach image, PDF, DOCX, PPTX, or XLSX (max 10 MB)"
                    >
                      {uploading ? <UploadCloud size={15} className="animate-pulse" /> : <Paperclip size={15} />}
                    </Button>
                    <Input
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      placeholder="Write a message to this course… (or drop PDF/image above)"
                      className="flex-1"
                    />
                    <Button type="submit" disabled={sending || uploading}>
                      <Send size={14} /> {sending ? "Sending" : "Send"}
                    </Button>
                  </div>

                  {activeRoom.can_moderate ? (
                    <div className="flex items-center justify-between text-[11px] text-[var(--ui-text-muted)]">
                      <label className="inline-flex cursor-pointer items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={isAnnouncement}
                          onChange={(e) => setIsAnnouncement(e.target.checked)}
                        />
                        <ShieldCheck size={12} className="text-[var(--ui-accent)]" />
                        Post as pinned announcement
                      </label>
                      <span>Allowed: PNG, JPG, WebP, PDF, DOCX, PPTX, XLSX</span>
                    </div>
                  ) : (
                    <p className="text-[11px] text-[var(--ui-text-muted)]">
                      Allowed uploads: PNG, JPG, WebP, PDF, DOCX, PPTX, XLSX (verified server-side).
                    </p>
                  )}
                </>
              )}
            </form>
          </>
        )}
      </Card>

      {/* Lightbox Modal for Chat Images */}
      {lightboxUrl ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <div
            className="max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl border border-white/15 bg-slate-950 p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between gap-4 text-xs text-slate-300">
              <span className="truncate font-medium">{lightboxUrl.name}</span>
              <button type="button" onClick={() => setLightboxUrl(null)}>
                <X size={16} />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxUrl.url}
              alt={lightboxUrl.name}
              className="max-h-[78vh] w-auto object-contain"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
