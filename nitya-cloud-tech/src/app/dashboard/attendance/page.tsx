"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarCheck } from "lucide-react";

import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  SkeletonTable,
  StatCard,
} from "@/Components/ui";

type AttendanceRow = {
  id: number;
  course_id: number;
  batch_id: number | null;
  session_date: string;
  status: string;
  notes: string | null;
};

export default function StudentAttendancePage() {
  const [items, setItems] = useState<AttendanceRow[]>([]);
  const [summary, setSummary] = useState({ total: 0, present: 0, rate: 100 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch("/api/user/proxy/lms/attendance", { cache: "no-store" });
      if (!res.ok) {
        setError(true);
        return;
      }
      const json = (await res.json()) as {
        items?: AttendanceRow[];
        summary?: { total: number; present: number; rate: number };
      };
      setItems(json.items ?? []);
      if (json.summary) setSummary(json.summary);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
          Session attendance
        </h1>
        <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
          Live &amp; workshop attendance recorded by your batch instructor.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Attendance rate" value={`${summary.rate}%`} icon={<CalendarCheck size={16} />} />
        <StatCard label="Sessions attended" value={summary.present} />
        <StatCard label="Total recorded" value={summary.total} />
      </div>

      {loading ? (
        <Card>
          <SkeletonTable rows={3} />
        </Card>
      ) : error ? (
        <ErrorState description="Attendance history is unavailable right now." onRetry={load} />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CalendarCheck size={20} />}
            title="No attendance records yet"
            description="Your live session attendance will appear here once marked by an instructor."
          />
        </Card>
      ) : (
        <Card>
          <CardHeader title="Attendance log" />
          <div className="divide-y divide-[var(--ui-border)] text-sm">
            {items.map((row) => (
              <div key={row.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-medium text-[var(--ui-text)]">
                    {new Date(row.session_date).toLocaleDateString("en-IN", {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                  {row.notes ? (
                    <p className="text-xs text-[var(--ui-text-muted)]">{row.notes}</p>
                  ) : null}
                </div>
                <Badge
                  tone={
                    row.status === "present"
                      ? "success"
                      : row.status === "late"
                        ? "warning"
                        : row.status === "excused"
                          ? "info"
                          : "danger"
                  }
                >
                  {row.status}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
