"use client";

import { ExternalLink, PlayCircle } from "lucide-react";
import { parseVideoSource } from "@/lib/bunnyStream";

export function CourseVideoPlayer({
  url,
  title,
  description,
}: {
  url: string | null | undefined;
  title: string;
  description?: string | null;
}) {
  const source = parseVideoSource(url);
  if (!source) return null;

  return (
    <div className="overflow-hidden rounded-[var(--ui-radius-md)] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)]">
      {source.kind === "bunny_iframe" || source.kind === "drive_preview" ? (
        <div className="relative aspect-video w-full bg-black">
          <iframe
            src={source.embedUrl}
            title={title}
            loading="lazy"
            className="h-full w-full border-0"
            allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : source.kind === "direct_video" ? (
        <div className="relative aspect-video w-full bg-black">
          <video
            src={source.embedUrl}
            controls
            controlsList="nodownload"
            playsInline
            preload="metadata"
            className="h-full w-full"
          />
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-2.5 text-sm font-medium text-[var(--ui-text)]">
            <PlayCircle size={18} className="text-[var(--ui-brand)]" />
            <span>{title}</span>
          </div>
          <a
            href={source.externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ui-brand)] hover:underline"
          >
            Watch Lecture <ExternalLink size={12} />
          </a>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ui-border)] px-3.5 py-2 text-xs">
        <span className="truncate font-medium text-[var(--ui-text)]">
          {title}
          {description ? (
            <span className="ml-2 font-normal text-[var(--ui-text-muted)]">
              — {description}
            </span>
          ) : null}
        </span>
        <a
          href={source.externalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[var(--ui-brand)] hover:underline"
        >
          Open in new tab <ExternalLink size={11} />
        </a>
      </div>
    </div>
  );
}
