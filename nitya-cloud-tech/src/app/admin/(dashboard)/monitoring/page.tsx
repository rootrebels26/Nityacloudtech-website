"use client";

import { useState } from "react";
import { Activity, AlertTriangle, CheckCircle2, Cpu, RefreshCw, ShieldCheck } from "lucide-react";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  ErrorState,
  Input,
  SkeletonTable,
  StatCard,
} from "@/Components/ui";
import { inr, useAdminApi } from "@/lib/adminApi";

type AiUsageResp = {
  ai_provider: string;
  ai_configured: boolean;
  local_fallback_active: boolean;
  summary: {
    total_calls: number;
    failed_calls: number;
    fallback_calls: number;
    total_tokens: number;
    estimated_cost_inr: number;
    avg_latency_ms: number;
  };
  by_product: Record<string, { calls: number; errors: number; tokens: number; cost_inr: number }>;
  recent_failures: {
    id: number;
    product: string;
    operation: string;
    model: string;
    error: string | null;
    created_at: string;
  }[];
};

type HealthResp = {
  status: string;
  checks: Record<string, boolean>;
  runtime: Record<string, string | number>;
};

type JobsResp = {
  jobs: {
    name: string;
    count: number;
    items: Record<string, unknown>[];
  }[];
};

type ActivityResp = {
  items: {
    id: number;
    action: string;
    entity_type: string | null;
    entity_id: string | null;
    actor_user_id?: number | null;
    actor_email: string | null;
    ip: string | null;
    created_at: string;
  }[];
};

export default function AdminMonitoringPage() {
  const [actionFilter, setActionFilter] = useState("");
  const ai = useAdminApi<AiUsageResp>("monitoring/ai-usage?days=30");
  const health = useAdminApi<HealthResp>("monitoring/health");
  const jobs = useAdminApi<JobsResp>("monitoring/jobs");
  const activity = useAdminApi<ActivityResp>(
    actionFilter ? `activity?action=${encodeURIComponent(actionFilter)}&limit=80` : "activity?limit=80",
    [actionFilter],
  );

  const reloadAll = () => {
    void ai.reload();
    void health.reload();
    void jobs.reload();
    void activity.reload();
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
            Monitoring, diagnostics &amp; audit logs
          </h1>
          <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
            AI token consumption, approximate cost, failed requests, system health, background
            tasks, and security audit trail.
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={reloadAll}>
          <RefreshCw size={14} /> Refresh
        </Button>
      </header>

      {/* AI Usage */}
      {ai.loading ? (
        <Card>
          <SkeletonTable rows={3} />
        </Card>
      ) : ai.error ? (
        <ErrorState description={ai.error} onRetry={ai.reload} />
      ) : ai.data ? (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="AI requests (30d)"
              value={String(ai.data.summary.total_calls)}
              hint={`${ai.data.summary.fallback_calls} local fallback · ${ai.data.summary.avg_latency_ms} ms avg`}
              icon={<Cpu size={16} />}
            />
            <StatCard
              label="Tokens used (30d)"
              value={ai.data.summary.total_tokens.toLocaleString("en-IN")}
              hint={`Provider: ${ai.data.ai_provider}`}
              icon={<Activity size={16} />}
            />
            <StatCard
              label="Estimated AI cost (30d)"
              value={inr(ai.data.summary.estimated_cost_inr)}
              hint="Conservative DeepSeek estimate"
              icon={<Activity size={16} />}
            />
            <StatCard
              label="Failed AI requests"
              value={String(ai.data.summary.failed_calls)}
              hint={ai.data.summary.failed_calls > 0 ? "Review failures below" : "All requests healthy"}
              icon={<AlertTriangle size={16} />}
            />
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title="Usage by product" />
              {Object.keys(ai.data.by_product).length === 0 ? (
                <p className="text-xs text-[var(--ui-text-muted)]">No AI calls recorded yet.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {Object.entries(ai.data.by_product).map(([prod, stats]) => (
                    <li
                      key={prod}
                      className="flex items-center justify-between rounded border border-[var(--ui-border)] p-3"
                    >
                      <span className="font-semibold text-[var(--ui-text)]">{prod}</span>
                      <span className="text-[var(--ui-text-muted)]">
                        {stats.calls} calls · {stats.tokens} tokens · {stats.errors} errors · ₹
                        {stats.cost_inr}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <CardHeader title="Recent failed AI requests" />
              {ai.data.recent_failures.length === 0 ? (
                <p className="text-xs text-[var(--ui-text-muted)]">No failures logged.</p>
              ) : (
                <ul className="max-h-56 space-y-2 overflow-y-auto text-xs">
                  {ai.data.recent_failures.map((f) => (
                    <li
                      key={f.id}
                      className="rounded border border-[var(--ui-border)] p-2.5 text-[var(--ui-danger)]"
                    >
                      <p className="font-semibold">
                        {f.product} · {f.operation} ({f.model})
                      </p>
                      <p className="text-[var(--ui-text-muted)]">{f.error || "Unknown error"}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      ) : null}

      {/* Health & Background Jobs */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Application health & diagnostics"
            actions={
              health.data ? (
                <Badge tone={health.data.status === "healthy" ? "success" : "warning"}>
                  {health.data.status}
                </Badge>
              ) : null
            }
          />
          {health.data ? (
            <div className="space-y-2 text-xs">
              {Object.entries(health.data.checks).map(([k, ok]) => (
                <div
                  key={k}
                  className="flex items-center justify-between rounded border border-[var(--ui-border)] px-3 py-2"
                >
                  <span className="font-mono text-[var(--ui-text)]">{k}</span>
                  <span className="inline-flex items-center gap-1">
                    {ok ? (
                      <Badge tone="success">
                        <CheckCircle2 size={11} /> Yes
                      </Badge>
                    ) : (
                      <Badge tone="neutral">No</Badge>
                    )}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </Card>

        <Card>
          <CardHeader title="Background & scheduled jobs" />
          {jobs.data ? (
            <div className="space-y-3 text-xs">
              {jobs.data.jobs.map((job) => (
                <div key={job.name} className="rounded border border-[var(--ui-border)] p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-[var(--ui-text)]">
                      {job.name}
                    </span>
                    <Badge tone="info">{job.count}</Badge>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </Card>
      </div>

      {/* Audit Log */}
      <Card padded={false}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-5 pb-3">
          <CardHeader
            title="Security & admin audit logs"
            description="Every admin mutation is recorded with actor, action, entity, and IP."
            actions={<ShieldCheck size={16} className="text-[var(--ui-brand)]" />}
          />
          <Input
            placeholder="Filter by action (e.g. user, course, testing)…"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="max-w-xs"
          />
        </div>
        {activity.loading ? (
          <div className="p-5 pt-0">
            <SkeletonTable rows={4} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-xs">
              <thead className="border-y border-[var(--ui-border)] bg-[var(--ui-surface-muted)] text-left uppercase text-[var(--ui-text-subtle)]">
                <tr>
                  <th className="px-4 py-2.5">When</th>
                  <th className="px-4 py-2.5">Actor</th>
                  <th className="px-4 py-2.5">Action</th>
                  <th className="px-4 py-2.5">Entity</th>
                  <th className="px-4 py-2.5">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ui-border)]">
                {(activity.data?.items ?? []).map((row) => (
                  <tr key={row.id}>
                    <td className="px-4 py-2.5 text-[var(--ui-text-subtle)]">
                      {new Date(row.created_at).toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-2.5 text-[var(--ui-text)]">
                      {row.actor_email || (row.actor_user_id ? `#${row.actor_user_id}` : "system")}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[var(--ui-brand)]">{row.action}</td>
                    <td className="px-4 py-2.5 text-[var(--ui-text-muted)]">
                      {row.entity_type} {row.entity_id ? `#${row.entity_id}` : ""}
                    </td>
                    <td className="px-4 py-2.5 text-[var(--ui-text-subtle)]">{row.ip || "—"}</td>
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
