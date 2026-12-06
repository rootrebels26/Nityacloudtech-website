"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Gift, History, ShieldCheck, Sparkles, Wallet } from "lucide-react";

import {
  Alert,
  Badge,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  ProgressBar,
  SkeletonTable,
  buttonClasses,
} from "@/Components/ui";

type Usage = {
  product_code: string;
  plan: string | null;
  source: string;
  status: string;
  policy_mode: string;
  is_admin_unlimited?: boolean;
  is_free_mode?: boolean;
  resumes_used: number;
  resumes_limit: number | null;
  resumes_granted_remaining?: number;
  resumes_remaining: number | null;
  downloads_used?: number;
  downloads_limit?: number | null;
  downloads_granted_remaining?: number;
  downloads_remaining?: number | null;
  minutes_used: number;
  minutes_limit: number | null;
  minutes_granted_remaining?: number;
  minutes_remaining: number | null;
  resets_on: string;
  expires_at?: string | null;
};

type GrantRow = {
  id: number;
  product_code: string;
  metric: string;
  quantity: number;
  remaining: number;
  reason: string;
  is_active: boolean;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
};

type LedgerRow = {
  id: number;
  product_code: string;
  metric: string;
  quantity: number;
  event_type: string;
  source: string | null;
  reason: string | null;
  created_at: string;
};

type OrderRow = {
  id: number;
  order_ref: string;
  status: string;
  total_inr: number;
  source: string;
  created_at: string;
  paid_at: string | null;
};

type Purchase = {
  slug: string;
  title: string;
  batch_name?: string | null;
  enrolled_at: string;
  access_expires_at: string | null;
};

const LABELS: Record<string, string> = {
  RESUME_BUILDER: "AI Resume Builder",
  INTERVIEW_COACH: "AI Interview Coach",
  COMBO: "Career Pro bundle",
};

export default function BillingPage() {
  const [usage, setUsage] = useState<Record<string, Usage> | null>(null);
  const [grants, setGrants] = useState<GrantRow[]>([]);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const [entRes, enrRes, ordRes] = await Promise.all([
        fetch("/api/user/proxy/entitlements", { cache: "no-store" }),
        fetch("/api/user/proxy/enrollments", { cache: "no-store" }),
        fetch("/api/user/proxy/lms/me/orders", { cache: "no-store" }),
      ]);
      if (entRes.status === 401 || enrRes.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (entRes.ok) {
        const body = (await entRes.json()) as {
          products?: Record<string, Usage>;
          grants?: GrantRow[];
          ledger?: LedgerRow[];
        };
        setUsage(body.products ?? null);
        setGrants(body.grants ?? []);
        setLedger(body.ledger ?? []);
      }
      if (enrRes.ok) {
        const body = (await enrRes.json()) as { items?: Purchase[] };
        setPurchases(body.items ?? []);
      }
      if (ordRes.ok) {
        const body = (await ordRes.json()) as { items?: OrderRow[] };
        setOrders(body.items ?? []);
      }
      if (!entRes.ok && !enrRes.ok) setError(true);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const anyUnlimited = Object.values(usage ?? {}).some((u) => u.is_admin_unlimited);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
            Billing, quotas &amp; entitlements
          </h1>
          <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
            All AI balances, trials, free access windows, and grants are enforced on the server.
          </p>
        </div>
        <Link href="/pricing" className={buttonClasses({ size: "sm" })}>
          <Wallet size={14} /> View plans
        </Link>
      </header>

      {loading ? (
        <Card>
          <SkeletonTable rows={3} />
        </Card>
      ) : error ? (
        <ErrorState description="Billing information is unavailable right now." onRetry={load} />
      ) : (
        <>
          {anyUnlimited ? (
            <Alert tone="info" title="Admin Unlimited Access Active">
              <div className="flex items-center gap-2 text-xs">
                <ShieldCheck size={15} />
                Your administrator account has unlimited Resume Builder generations, downloads, and
                Interview Coach sessions with zero quota deductions.
              </div>
            </Alert>
          ) : null}

          <Card>
            <CardHeader
              title="AI product allowances"
              description="Purchased quotas, free-trial balances, active free modes, and extra admin grants."
              actions={
                <Link
                  href="/pricing"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ui-brand)] hover:underline"
                >
                  Upgrade <ArrowUpRight size={12} />
                </Link>
              }
            />
            {!usage || Object.keys(usage).length === 0 ? (
              <EmptyState
                title="No AI plan yet"
                description="Resume Builder and Interview Coach balances appear here once activated."
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {Object.entries(usage).map(([code, item]) => (
                  <div
                    key={code}
                    className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[var(--ui-text)]">
                        {LABELS[code] ?? code}
                      </p>
                      <Badge
                        tone={
                          item.is_admin_unlimited
                            ? "info"
                            : item.is_free_mode
                              ? "success"
                              : item.status === "inactive"
                                ? "neutral"
                                : "success"
                        }
                      >
                        {item.is_admin_unlimited
                          ? "Admin Unlimited"
                          : item.is_free_mode
                            ? "Free Mode Active"
                            : item.plan ?? item.status}
                      </Badge>
                    </div>

                    {item.is_free_mode ? (
                      <div className="flex items-center gap-1.5 rounded-lg bg-emerald-500/10 px-2.5 py-1.5 text-xs text-emerald-400">
                        <Sparkles size={13} />
                        <span>
                          Free access active
                          {item.expires_at
                            ? ` until ${new Date(item.expires_at).toLocaleDateString("en-IN")}`
                            : ""}
                        </span>
                      </div>
                    ) : null}

                    {code === "RESUME_BUILDER" ? (
                      <div className="space-y-3">
                        <Quota
                          label="Resume generations / optimizations"
                          used={item.resumes_used}
                          limit={item.resumes_limit}
                          remaining={item.resumes_remaining}
                          extraGranted={item.resumes_granted_remaining}
                        />
                        <Quota
                          label="Resume downloads (PDF / DOCX)"
                          used={item.downloads_used ?? 0}
                          limit={item.downloads_limit ?? null}
                          remaining={item.downloads_remaining ?? null}
                          extraGranted={item.downloads_granted_remaining}
                        />
                      </div>
                    ) : (
                      <Quota
                        label="Interview Coach minutes"
                        used={item.minutes_used}
                        limit={item.minutes_limit}
                        remaining={item.minutes_remaining}
                        extraGranted={item.minutes_granted_remaining}
                      />
                    )}

                    <p className="text-[11px] text-[var(--ui-text-subtle)]">
                      Resets on {new Date(item.resets_on).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {grants.length > 0 ? (
            <Card>
              <CardHeader
                title="Granted bonus credits & minutes"
                description="Additional access issued by administrators."
              />
              <ul className="divide-y divide-[var(--ui-border)] text-xs">
                {grants.map((g) => (
                  <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="flex items-center gap-1.5 font-medium text-[var(--ui-text)]">
                        <Gift size={13} className="text-[var(--ui-accent)]" />
                        +{g.quantity} {g.metric.replace("_", " ")} ({g.remaining} remaining)
                      </p>
                      <p className="text-[var(--ui-text-muted)]">{g.reason}</p>
                    </div>
                    <Badge tone={g.is_active ? "success" : "neutral"}>
                      {g.revoked_at ? "Revoked" : g.is_active ? "Active" : "Consumed/Expired"}
                    </Badge>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="Course enrollments"
                description="Your active course cohorts and batches."
              />
              {purchases.length === 0 ? (
                <EmptyState title="No course enrollments yet" />
              ) : (
                <ul className="divide-y divide-[var(--ui-border)]">
                  {purchases.map((purchase) => (
                    <li
                      key={purchase.slug}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                    >
                      <div>
                        <span className="font-medium text-[var(--ui-text)]">{purchase.title}</span>
                        {purchase.batch_name ? (
                          <span className="ml-2 text-xs text-[var(--ui-accent)]">
                            · {purchase.batch_name}
                          </span>
                        ) : null}
                      </div>
                      <span className="text-xs text-[var(--ui-text-subtle)]">
                        {new Date(purchase.enrolled_at).toLocaleDateString("en-IN")}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <CardHeader title="Payment & order history" description="Verified Razorpay & manual orders." />
              {orders.length === 0 ? (
                <EmptyState title="No orders recorded yet" />
              ) : (
                <ul className="divide-y divide-[var(--ui-border)] text-xs">
                  {orders.map((ord) => (
                    <li key={ord.id} className="flex items-center justify-between gap-2 py-2.5">
                      <div>
                        <p className="font-mono font-medium text-[var(--ui-text)]">{ord.order_ref}</p>
                        <p className="text-[var(--ui-text-muted)]">
                          ₹{ord.total_inr} · {new Date(ord.created_at).toLocaleDateString("en-IN")}
                        </p>
                      </div>
                      <Badge tone={ord.status === "paid" ? "success" : "neutral"}>{ord.status}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          {ledger.length > 0 ? (
            <Card>
              <CardHeader title="Recent usage & grant history" />
              <ul className="divide-y divide-[var(--ui-border)] text-xs">
                {ledger.slice(0, 15).map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-2 py-2">
                    <div>
                      <span className="font-medium text-[var(--ui-text)]">
                        {entry.event_type.replace(/_/g, " ")}
                      </span>{" "}
                      <span className="text-[var(--ui-text-muted)]">
                        · {entry.metric} ({entry.product_code})
                        {entry.reason ? ` — ${entry.reason}` : ""}
                      </span>
                    </div>
                    <Badge tone="neutral">
                      <History size={10} /> {entry.quantity}
                    </Badge>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </>
      )}
    </div>
  );
}

function Quota({
  label,
  used,
  limit,
  remaining,
  extraGranted = 0,
}: {
  label: string;
  used: number;
  limit: number | null;
  remaining: number | null;
  extraGranted?: number;
}) {
  return (
    <div>
      <div className="flex items-center justify-between text-xs text-[var(--ui-text-muted)]">
        <span>{label}</span>
        <span className="font-medium text-[var(--ui-text)]">
          {remaining !== null ? `${remaining} left` : "Unlimited"} ({used} used
          {limit !== null ? ` / ${limit} base` : ""}
          {extraGranted ? ` + ${extraGranted} bonus` : ""})
        </span>
      </div>
      {limit !== null && limit > 0 ? (
        <ProgressBar value={Math.min(100, (used / (limit + extraGranted)) * 100)} />
      ) : null}
    </div>
  );
}
