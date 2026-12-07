"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Bell, X } from "lucide-react";

import { Badge, buttonClasses } from "@/Components/ui";

type TargetedAnnouncement = {
  id: number;
  title: string;
  message: string | null;
  kind: string;
  priority: number;
  cta_text: string | null;
  cta_url: string | null;
  ends_at: string | null;
};

export function TargetedAnnouncementsBanner() {
  const [items, setItems] = useState<TargetedAnnouncement[]>([]);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/user/proxy/lms/me/announcements", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as { items?: TargetedAnnouncement[] };
      setItems(json.items ?? []);
    } catch {
      // silent fallback
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetch("/api/user/proxy/lms/me/announcements", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { items?: TargetedAnnouncement[] } | null) => {
        if (active && json?.items) setItems(json.items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const dismiss = async (id: number) => {
    setItems((prev) => prev.filter((x) => x.id !== id));
    await fetch(`/api/user/proxy/lms/me/announcements/${id}/dismiss`, {
      method: "POST",
    }).catch(() => {});
    void load();
  };

  if (items.length === 0) return null;

  return (
    <div className="space-y-2">
      {items.slice(0, 3).map((item) => (
        <div
          key={item.id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--ui-accent)]/35 bg-[var(--ui-accent)]/10 px-4 py-3 text-sm"
        >
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <Bell size={14} className="text-[var(--ui-accent)]" />
              <span className="font-semibold text-[var(--ui-text)]">{item.title}</span>
              <Badge tone={item.kind === "sale" ? "warning" : "info"} className="text-[10px]">
                {item.kind}
              </Badge>
            </div>
            {item.message ? (
              <p className="text-xs text-[var(--ui-text-muted)]">{item.message}</p>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            {item.cta_url ? (
              <Link
                href={item.cta_url}
                className={buttonClasses({ size: "sm", variant: "secondary" })}
              >
                {item.cta_text || "View"}
              </Link>
            ) : null}
            <button
              type="button"
              onClick={() => void dismiss(item.id)}
              aria-label="Dismiss announcement"
              className="rounded-lg p-1 text-[var(--ui-text-muted)] hover:bg-black/10 hover:text-[var(--ui-text)]"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
