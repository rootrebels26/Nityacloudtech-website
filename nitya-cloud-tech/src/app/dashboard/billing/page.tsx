"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Wallet } from "lucide-react";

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
  status: string;
  resumes_used: number;
  resumes_limit: number | null;
  minutes_used: number;
  minutes_limit: number | null;
  resets_on: string;
};

const LABELS: Record<string, string> = {
  RESUME_BUILDER: "AI Resume Builder",
  INTERVIEW_COACH: "AI Interview Coach",
  COMBO: "Career Pro bundle",
};

type Purchase = {
  slug: string;
  title: string;
  enrolled_at: string;
  access_expires_at: string | null;
};

export default function BillingPage() {
  const [usage, setUsage] = useState<Record<string, Usage> | null>(null);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const [usageResponse, enrollmentsResponse] = await Promise.all([
        fetch("/api/user/proxy/usage", { cache: "no-store" }),
        fetch("/api/user/proxy/enrollments", { cache: "no-store" }),
      ]);
      if (usageResponse.status === 401 || enrollmentsResponse.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (usageResponse.ok) setUsage((await usageResponse.json()) as Record<string, Usage>);
      if (enrollmentsResponse.ok) {
        const body = (await enrollmentsResponse.json()) as { items?: Purchase[] };
        setPurchases(body.items ?? []);
      }
      if (!usageResponse.ok && !enrollmentsResponse.ok) setError(true);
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
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
            Billing &amp; usage
          </h1>
          <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
            Quotas are counted on the server. Nothing here is calculated in the browser.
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
          <Card>
            <CardHeader
              title="AI plan usage"
              description="Monthly allowances, reset on the date shown."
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
                description="Resume Builder and Interview Coach plans appear here once activated."
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {Object.entries(usage).map(([code, item]) => (
                  <div
                    key={code}
                    className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-4"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-[var(--ui-text)]">
                        {LABELS[code] ?? code}
                      </p>
                      <Badge tone={item.status === "inactive" ? "neutral" : "success"}>
                        {item.plan ?? item.status}
                      </Badge>
                    </div>
                    <div className="mt-3 space-y-3">
                      <Quota
                        label="Resume generations"
                        used={item.resumes_used}
                        limit={item.resumes_limit}
                      />
                      <Quota
                        label="Interview minutes"
                        used={item.minutes_used}
                        limit={item.minutes_limit}
                      />
                    </div>
                    <p className="mt-2 text-[11px] text-[var(--ui-text-subtle)]">
                      Resets on {new Date(item.resets_on).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Course purchases"
              description="Your enrolments and how long access remains."
            />
            {purchases.length === 0 ? (
              <EmptyState title="No purchases yet" />
            ) : (
              <ul className="divide-y divide-[var(--ui-border)]">
                {purchases.map((purchase) => (
                  <li
                    key={purchase.slug}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <span className="text-sm text-[var(--ui-text)]">{purchase.title}</span>
                    <span className="text-xs text-[var(--ui-text-subtle)]">
                      Purchased {new Date(purchase.enrolled_at).toLocaleDateString("en-IN")}
                      {purchase.access_expires_at
                        ? ` · access until ${new Date(
                            purchase.access_expires_at,
                          ).toLocaleDateString("en-IN")}`
                        : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Alert tone="info" title="Need an invoice or a refund?">
            Payments are processed by Razorpay. Use the{" "}
            <Link href="/contact" className="underline">
              contact page
            </Link>{" "}
            with your order reference and the team will verify it against the server record.
          </Alert>
        </>
      )}
    </div>
  );
}

function Quota({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  return (
    <div>
      <div className="flex items-center justify-between text-xs text-[var(--ui-text-muted)]">
        <span>{label}</span>
        <span className="font-medium text-[var(--ui-text)]">
          {used}
          {limit !== null ? ` / ${limit}` : " / unlimited"}
        </span>
      </div>
      {limit !== null ? <ProgressBar value={limit > 0 ? (used / limit) * 100 : 0} /> : null}
    </div>
  );
}
