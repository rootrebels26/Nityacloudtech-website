"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  ListVideo,
  MessageSquare,
  PlayCircle,
} from "lucide-react";

import { parseVideoSource } from "@/lib/bunnyStream";

export type UdemyLecture = {
  id: string;
  title: string;
  url: string;
  description?: string | null;
  section?: string | null;
  meta?: string | null;
};

export function UdemyCoursePlayer({
  courseTitle,
  lectures,
  chatHref = "/dashboard/chat",
  emptyMessage = "No course videos have been added yet.",
}: {
  courseTitle: string;
  lectures: UdemyLecture[];
  chatHref?: string;
  emptyMessage?: string;
}) {
  const [selectedId, setSelectedId] = useState<string>(lectures[0]?.id ?? "");
  const [activeTab, setActiveTab] = useState<"overview" | "resources">("overview");
  const [sidebarOpen, setSidebarOpen] = useState(true);

  if (lectures.length === 0) {
    return (
      <div className="rounded-[var(--ui-radius-lg)] border border-[var(--ui-border)] bg-[var(--ui-surface)] p-8 text-center">
        <ListVideo size={28} className="mx-auto mb-2 text-[var(--ui-text-subtle)]" />
        <p className="text-sm font-semibold text-[var(--ui-text)]">{courseTitle}</p>
        <p className="mt-1 text-xs text-[var(--ui-text-muted)]">{emptyMessage}</p>
      </div>
    );
  }

  const activeIdx = Math.max(
    0,
    lectures.findIndex((l) => l.id === selectedId),
  );
  const current = lectures[activeIdx] ?? lectures[0];
  const source = parseVideoSource(current.url);

  const goPrev = () => {
    if (activeIdx > 0) setSelectedId(lectures[activeIdx - 1].id);
  };
  const goNext = () => {
    if (activeIdx < lectures.length - 1) setSelectedId(lectures[activeIdx + 1].id);
  };

  return (
    <div className="overflow-hidden rounded-[var(--ui-radius-lg)] border border-[var(--ui-border)] bg-[var(--ui-surface)] shadow-sm">
      {/* Top Cinema Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ui-border)] bg-[#0f172a] px-4 py-2.5 text-white">
        <div className="flex min-w-0 items-center gap-2.5">
          <PlayCircle size={17} className="shrink-0 text-emerald-400" />
          <span className="truncate text-sm font-semibold">{courseTitle}</span>
          <span className="hidden rounded bg-white/10 px-2 py-0.5 text-[11px] font-medium text-slate-200 sm:inline-block">
            Lecture {activeIdx + 1} of {lectures.length}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:bg-white/10"
          >
            <ListVideo size={13} />
            {sidebarOpen ? "Hide curriculum" : "Course content"}
          </button>
          <Link
            href={chatHref}
            className="inline-flex items-center gap-1.5 rounded bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-indigo-500"
          >
            <MessageSquare size={13} /> Course Chat
          </Link>
        </div>
      </div>

      {/* Main Udemy Split Layout */}
      <div
        className={`grid ${
          sidebarOpen ? "lg:grid-cols-[1fr_340px]" : "grid-cols-1"
        }`}
      >
        {/* Left: Theater Video + Tabs */}
        <div className="flex min-w-0 flex-col">
          <div className="relative aspect-video w-full bg-black">
            {source && (source.kind === "bunny_iframe" || source.kind === "drive_preview") ? (
              <iframe
                key={current.id}
                src={source.embedUrl}
                title={current.title}
                loading="lazy"
                className="h-full w-full border-0"
                allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            ) : source && source.kind === "direct_video" ? (
              <video
                key={current.id}
                src={source.embedUrl}
                controls
                controlsList="nodownload"
                playsInline
                preload="metadata"
                className="h-full w-full"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-white">
                <PlayCircle size={40} className="text-emerald-400" />
                <p className="text-sm font-medium">{current.title}</p>
                {source ? (
                  <a
                    href={source.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    Open Video Lecture <ExternalLink size={13} />
                  </a>
                ) : (
                  <p className="text-xs text-slate-400">Invalid or unsupported video URL.</p>
                )}
              </div>
            )}
          </div>

          {/* Lecture Navigation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ui-border)] bg-[var(--ui-surface-muted)] px-4 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[var(--ui-text)]">
                {activeIdx + 1}. {current.title}
              </p>
              {current.section || current.meta ? (
                <p className="text-[11px] text-[var(--ui-text-subtle)]">
                  {[current.section, current.meta].filter(Boolean).join(" · ")}
                </p>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goPrev}
                disabled={activeIdx === 0}
                className="inline-flex items-center gap-1 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2.5 py-1 text-xs font-medium text-[var(--ui-text)] disabled:opacity-40"
              >
                <ChevronLeft size={13} /> Prev
              </button>
              <button
                type="button"
                onClick={goNext}
                disabled={activeIdx >= lectures.length - 1}
                className="inline-flex items-center gap-1 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2.5 py-1 text-xs font-medium text-[var(--ui-text)] disabled:opacity-40"
              >
                Next <ChevronRight size={13} />
              </button>
              {source ? (
                <a
                  href={source.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2.5 py-1 text-xs font-medium text-[var(--ui-brand)] hover:underline"
                >
                  Open <ExternalLink size={12} />
                </a>
              ) : null}
            </div>
          </div>

          {/* Udemy-style Lecture Tabs */}
          <div className="border-b border-[var(--ui-border)] px-4">
            <div className="flex gap-5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab("overview")}
                className={`border-b-2 py-2.5 transition ${
                  activeTab === "overview"
                    ? "border-[var(--ui-brand)] text-[var(--ui-brand)]"
                    : "border-transparent text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
                }`}
              >
                Lecture Description &amp; Overview
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("resources")}
                className={`border-b-2 py-2.5 transition ${
                  activeTab === "resources"
                    ? "border-[var(--ui-brand)] text-[var(--ui-brand)]"
                    : "border-transparent text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
                }`}
              >
                Q&amp;A / Course Discussion
              </button>
            </div>
          </div>

          <div className="p-4 text-sm">
            {activeTab === "overview" ? (
              current.description ? (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ui-text-subtle)]">
                    About this lecture
                  </p>
                  <p className="whitespace-pre-wrap leading-relaxed text-[var(--ui-text)]">
                    {current.description}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-[var(--ui-text-muted)]">
                  No description added for this lecture yet.
                </p>
              )
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-3.5">
                <div>
                  <p className="text-xs font-semibold text-[var(--ui-text)]">
                    Have a question about &ldquo;{current.title}&rdquo;?
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--ui-text-muted)]">
                    Ask your instructor and batchmates directly in the Course Group Chat.
                  </p>
                </div>
                <Link
                  href={chatHref}
                  className="inline-flex items-center gap-1.5 rounded-[var(--ui-radius-sm)] bg-[var(--ui-brand)] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <MessageSquare size={13} /> Open Course Chat
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Right: Course Content Sidebar */}
        {sidebarOpen ? (
          <aside className="flex max-h-[620px] flex-col border-t border-[var(--ui-border)] bg-[var(--ui-surface)] lg:border-t-0 lg:border-l">
            <div className="flex items-center justify-between border-b border-[var(--ui-border)] px-4 py-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--ui-text)]">
                  Course content
                </h3>
                <p className="text-[11px] text-[var(--ui-text-subtle)]">
                  {lectures.length} video {lectures.length === 1 ? "lecture" : "lectures"}
                </p>
              </div>
            </div>
            <ul className="divide-y divide-[var(--ui-border)] overflow-y-auto">
              {lectures.map((lec, idx) => {
                const isActive = lec.id === current.id;
                return (
                  <li key={lec.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(lec.id)}
                      className={`flex w-full items-start gap-3 px-4 py-3 text-left transition ${
                        isActive
                          ? "bg-[var(--ui-brand-soft)]"
                          : "hover:bg-[var(--ui-surface-muted)]"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                          isActive
                            ? "bg-[var(--ui-brand)] text-white"
                            : "border border-[var(--ui-border-strong)] text-[var(--ui-text-muted)]"
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-xs font-semibold ${
                            isActive ? "text-[var(--ui-brand)]" : "text-[var(--ui-text)]"
                          }`}
                        >
                          {lec.title}
                        </p>
                        {lec.description ? (
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--ui-text-muted)]">
                            {lec.description}
                          </p>
                        ) : null}
                        <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-[var(--ui-text-subtle)]">
                          <FileText size={10} />
                          {lec.section || "Video Lecture"}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>
        ) : null}
      </div>
    </div>
  );
}
