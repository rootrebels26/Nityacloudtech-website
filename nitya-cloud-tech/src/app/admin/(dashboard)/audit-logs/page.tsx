"use client";

import { useCallback, useEffect, useState } from "react";
import { History, RefreshCw, Search } from "lucide-react";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Input,
  SkeletonTable,
} from "@/Components/ui";

type AuditEntry = {
  id: number;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  actor_email: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  ip: string | null;
  created_at: string;
};

export default function AdminAuditLogsPage() {
  const [items, setItems] = useState<AuditEntry[]>([]);
  const [actionFilter, setActionFilter] = useState("");
  const [entityFilter, setEntityFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (action = "", entity = "") => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (action.trim()) qs.set("action", action.trim());
    if (entity.trim()) qs.set("entity_type", entity.trim());
    const res = await fetch(`/api/admin/proxy/erp/audit-logs?${qs.toString()}`, {
      cache: "no-store",
    });
    setLoading(false);
    if (res.ok) {
      setItems(((await res.json()) as { items?: AuditEntry[] }).items ?? []);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetch("/api/admin/proxy/erp/audit-logs", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { items?: AuditEntry[] } | null) => {
        if (!active) return;
        setLoading(false);
        if (json?.items) setItems(json.items);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
            Admin Audit Logs
          </h1>
          <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
            Immutable activity trail of privileged admin operations (passwords, tokens, and API keys
            are automatically scrubbed).
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => void load(actionFilter, entityFilter)}>
          <RefreshCw size={14} /> Refresh
        </Button>
      </header>

      <Card className="space-y-4">
        <CardHeader
          title="Filter audit records"
          actions={
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void load(actionFilter, entityFilter);
              }}
              className="flex flex-wrap gap-2"
            >
              <div className="relative">
                <Search
                  size={13}
                  className="pointer-events-none absolute left-2.5 top-2.5 text-[var(--ui-text-muted)]"
                />
                <Input
                  placeholder="Action (e.g. grant, refund, coupon)"
                  value={actionFilter}
                  onChange={(e) => setActionFilter(e.target.value)}
                  className="h-8 pl-8 text-xs"
                />
              </div>
              <Input
                placeholder="Entity (e.g. course, order)"
                value={entityFilter}
                onChange={(e) => setEntityFilter(e.target.value)}
                className="h-8 text-xs w-44"
              />
              <Button type="submit" size="sm" variant="secondary">
                Filter
              </Button>
            </form>
          }
        />

        {loading ? (
          <SkeletonTable rows={5} />
        ) : items.length === 0 ? (
          <EmptyState icon={<History size={20} />} title="No matching audit events" />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-xs">
              <thead className="border-b border-[var(--ui-border)] text-left uppercase text-[var(--ui-text-muted)]">
                <tr>
                  <th className="py-2 pr-3">Timestamp</th>
                  <th className="py-2 pr-3">Actor</th>
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2 pr-3">Target</th>
                  <th className="py-2 pr-3">Metadata</th>
                  <th className="py-2">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ui-border)]">
                {items.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pr-3 whitespace-nowrap text-[var(--ui-text-muted)]">
                      {new Date(row.created_at).toLocaleString("en-IN")}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-[var(--ui-text)]">
                      {row.actor_email}
                    </td>
                    <td className="py-2.5 pr-3">
                      <Badge tone="info">{row.action}</Badge>
                    </td>
                    <td className="py-2.5 pr-3 text-[var(--ui-text-muted)]">
                      {row.entity_type} #{row.entity_id ?? "—"}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-[var(--ui-text-muted)] max-w-md truncate">
                      {row.after ? JSON.stringify(row.after) : "—"}
                    </td>
                    <td className="py-2.5 text-[var(--ui-text-muted)]">{row.ip ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
