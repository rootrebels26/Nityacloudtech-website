"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";

import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  SkeletonTable,
  buttonClasses,
} from "@/Components/ui";

type NotificationItem = {
  id: number;
  kind: string;
  title: string;
  body: string;
  link_url: string | null;
  is_read: boolean;
  created_at: string;
};

export default function StudentNotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch("/api/user/proxy/lms/me/notifications", { cache: "no-store" });
      if (!res.ok) {
        setError(true);
        return;
      }
      const json = (await res.json()) as { unread?: number; items?: NotificationItem[] };
      setItems(json.items ?? []);
      setUnread(json.unread ?? 0);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const markAllRead = async () => {
    await fetch("/api/user/proxy/lms/me/notifications/read-all", { method: "POST" });
    await load();
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
            Notifications ({unread} unread)
          </h1>
          <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
            Updates on AI grants, batch announcements, assignments, and certificates.
          </p>
        </div>
        {unread > 0 ? (
          <Button size="sm" variant="secondary" onClick={markAllRead}>
            <CheckCheck size={14} /> Mark all read
          </Button>
        ) : null}
      </header>

      {loading ? (
        <Card>
          <SkeletonTable rows={4} />
        </Card>
      ) : error ? (
        <ErrorState description="Notifications unavailable right now." onRetry={load} />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Bell size={20} />}
            title="You are all caught up"
            description="No notifications have been sent yet."
          />
        </Card>
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <Card key={n.id} className={n.is_read ? "opacity-80" : "border-[var(--ui-accent)]/40"}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge tone={n.is_read ? "neutral" : "info"}>{n.kind}</Badge>
                    <span className="text-xs text-[var(--ui-text-muted)]">
                      {new Date(n.created_at).toLocaleString("en-IN")}
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-sm font-semibold text-[var(--ui-text)]">{n.title}</h2>
                  <p className="mt-0.5 text-xs text-[var(--ui-text-muted)]">{n.body}</p>
                </div>
                {n.link_url ? (
                  <Link href={n.link_url} className={buttonClasses({ size: "sm", variant: "secondary" })}>
                    Open
                  </Link>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
