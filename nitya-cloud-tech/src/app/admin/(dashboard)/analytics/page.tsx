"use client";

import { useMemo, useState } from "react";
import {
  Download,
  Filter,
  IndianRupee,
  RefreshCcw,
  RotateCcw,
  Tag,
  TrendingUp,
} from "lucide-react";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Input,
  SkeletonTable,
  StatCard,
  buttonClasses,
} from "@/Components/ui";
import { inr, useAdminApi } from "@/lib/adminApi";

type Granularity = "daily" | "weekly" | "monthly" | "yearly";

type RevenueAnalyticsRes = {
  granularity: Granularity;
  summary: {
    gross_revenue: number;
    discounts_total: number;
    refunds_amount: number;
    net_revenue: number;
    paid_orders: number;
    pending_orders: number;
    failed_orders: number;
    refunded_orders: number;
    avg_order_value: number;
  };
  series: {
    bucket: string;
    label: string;
    gross_revenue: number;
    net_revenue: number;
    discounts: number;
    refunds: number;
    paid_orders: number;
    enrollments: number;
  }[];
  yearly_comparison: {
    year: string;
    gross_revenue: number;
    net_revenue: number;
    refunds: number;
    paid_orders: number;
  }[];
  course_revenue: {
    course_id: number;
    title: string;
    units: number;
    gross_revenue: number;
    net_revenue: number;
  }[];
  product_revenue: { product: string; revenue: number; orders: number }[];
  status_breakdown: { status: string; count: number; amount: number }[];
  coupon_impact: {
    code: string;
    redemptions: number;
    discount_total: number;
    revenue_total: number;
  }[];
  available_filters: {
    years: number[];
    courses: { id: number; title: string }[];
    coupons: string[];
  };
};

type TransactionRow = {
  id: number;
  transaction_id: string;
  order_ref: string;
  user_id: number | null;
  student_name: string;
  student_email: string;
  items_label: string;
  original_amount_inr: number;
  discount_inr: number;
  final_amount_inr: number;
  net_amount_inr: number;
  coupon_code: string | null;
  payment_method: string;
  payment_status: string;
  refund_status: string;
  refunded_inr: number;
  date: string;
};

type TransactionsRes = {
  items: TransactionRow[];
  total: number;
  limit: number;
  offset: number;
};

const MONTHS = [
  { value: "", label: "All months" },
  { value: "1", label: "January" },
  { value: "2", label: "February" },
  { value: "3", label: "March" },
  { value: "4", label: "April" },
  { value: "5", label: "May" },
  { value: "6", label: "June" },
  { value: "7", label: "July" },
  { value: "8", label: "August" },
  { value: "9", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

const STATUS_TONE: Record<string, "success" | "warning" | "danger" | "neutral"> = {
  paid: "success",
  pending: "warning",
  failed: "danger",
  cancelled: "neutral",
  refunded: "danger",
  partially_refunded: "warning",
};

export default function AdminAnalyticsPage() {
  const [granularity, setGranularity] = useState<Granularity>("monthly");
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [courseId, setCourseId] = useState("");
  const [productCode, setProductCode] = useState("all");
  const [status, setStatus] = useState("all");
  const [couponCode, setCouponCode] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const pageSize = 25;

  const queryString = useMemo(() => {
    const p = new URLSearchParams();
    p.set("granularity", granularity);
    if (year) p.set("year", year);
    if (month) p.set("month", month);
    if (startDate) p.set("start_date", startDate);
    if (endDate) p.set("end_date", endDate);
    if (courseId) p.set("course_id", courseId);
    if (productCode && productCode !== "all") p.set("product_code", productCode);
    if (status && status !== "all") p.set("status", status);
    if (couponCode) p.set("coupon_code", couponCode);
    return p.toString();
  }, [granularity, year, month, startDate, endDate, courseId, productCode, status, couponCode]);

  const txQueryString = useMemo(() => {
    const p = new URLSearchParams(queryString);
    p.delete("granularity");
    if (search.trim()) p.set("search", search.trim());
    p.set("limit", String(pageSize));
    p.set("offset", String(page * pageSize));
    return p.toString();
  }, [queryString, search, page]);

  const exportUrl = useMemo(() => {
    const p = new URLSearchParams(queryString);
    p.delete("granularity");
    if (search.trim()) p.set("search", search.trim());
    p.set("export", "csv");
    return `/api/admin/proxy/erp/transactions?${p.toString()}`;
  }, [queryString, search]);

  const analytics = useAdminApi<RevenueAnalyticsRes>(
    `erp/revenue-analytics?${queryString}`,
    [queryString],
  );
  const transactions = useAdminApi<TransactionsRes>(
    `erp/transactions?${txQueryString}`,
    [txQueryString],
  );

  const resetFilters = () => {
    setYear("");
    setMonth("");
    setStartDate("");
    setEndDate("");
    setCourseId("");
    setProductCode("all");
    setStatus("all");
    setCouponCode("");
    setSearch("");
    setPage(0);
  };

  const s = analytics.data?.summary;
  const series = analytics.data?.series ?? [];
  const maxSeriesNet = Math.max(...series.map((d) => Math.max(d.gross_revenue, d.net_revenue)), 1);
  const maxEnroll = Math.max(...series.map((d) => d.enrollments), 1);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
            Revenue Analytics &amp; Financial Reconciliation
          </h1>
          <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
            Month-wise, year-wise, course-wise, and coupon-adjusted revenue derived strictly from verified payment records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              void analytics.reload();
              void transactions.reload();
            }}
          >
            <RefreshCcw size={14} /> Refresh
          </Button>
          <a
            href={exportUrl}
            className={buttonClasses({ size: "sm" })}
          >
            <Download size={14} /> Export CSV
          </a>
        </div>
      </header>

      {/* Filter & Granularity Toolbar */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ui-border)] pb-3 mb-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--ui-text)]">
            <Filter size={14} className="text-[var(--ui-brand)]" /> Time Granularity &amp; Ledger Filters
          </div>
          <div className="inline-flex rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] p-0.5 bg-[var(--ui-surface-muted)]">
            {(["daily", "weekly", "monthly", "yearly"] as Granularity[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGranularity(g)}
                className={`rounded-[4px] px-3 py-1 text-xs font-medium capitalize transition ${
                  granularity === g
                    ? "bg-[var(--ui-brand)] text-white shadow-sm"
                    : "text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
          <select
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
              setPage(0);
            }}
            className="h-9 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-xs text-[var(--ui-text)]"
          >
            <option value="">All years</option>
            {(analytics.data?.available_filters.years ?? [2026, 2025]).map((y) => (
              <option key={y} value={String(y)}>
                Year {y}
              </option>
            ))}
          </select>

          <select
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              if (e.target.value && !year) {
                setYear(String(new Date().getFullYear()));
              }
              setPage(0);
            }}
            className="h-9 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-xs text-[var(--ui-text)]"
          >
            {MONTHS.map((m) => (
              <option key={m.value || "all"} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>

          <select
            value={courseId}
            onChange={(e) => {
              setCourseId(e.target.value);
              setPage(0);
            }}
            className="h-9 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-xs text-[var(--ui-text)]"
          >
            <option value="">All courses</option>
            {(analytics.data?.available_filters.courses ?? []).map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.title}
              </option>
            ))}
          </select>

          <select
            value={productCode}
            onChange={(e) => {
              setProductCode(e.target.value);
              setPage(0);
            }}
            className="h-9 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-xs text-[var(--ui-text)]"
          >
            <option value="all">All products &amp; courses</option>
            <option value="COURSE">Courses only</option>
            <option value="RESUME_BUILDER">AI Resume Builder</option>
            <option value="INTERVIEW_COACH">AI Interview Coach</option>
          </select>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(0);
            }}
            className="h-9 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-xs text-[var(--ui-text)]"
          >
            <option value="all">All payment statuses</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="partially_refunded">Partially Refunded</option>
            <option value="refunded">Refunded</option>
          </select>

          <select
            value={couponCode}
            onChange={(e) => {
              setCouponCode(e.target.value);
              setPage(0);
            }}
            className="h-9 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-xs text-[var(--ui-text)]"
          >
            <option value="">All coupons</option>
            {(analytics.data?.available_filters.coupons ?? []).map((code) => (
              <option key={code} value={code}>
                Coupon: {code}
              </option>
            ))}
          </select>

          <Input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(0);
            }}
            aria-label="Start date"
          />
          <Input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(0);
            }}
            aria-label="End date"
          />

          <Input
            placeholder="Search student, email, order…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />

          <Button type="button" size="sm" variant="ghost" onClick={resetFilters}>
            <RotateCcw size={13} /> Clear filters
          </Button>
        </div>
      </Card>

      {analytics.loading ? (
        <Card>
          <SkeletonTable rows={5} />
        </Card>
      ) : analytics.error || !s || !analytics.data ? (
        <ErrorState description={analytics.error ?? "Analytics unavailable."} onRetry={analytics.reload} />
      ) : (
        <>
          {/* Summary KPI Row */}
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Net Collected Revenue"
              value={inr(s.net_revenue)}
              hint={`${s.paid_orders} paid · Avg order ${inr(s.avg_order_value)}`}
              icon={<IndianRupee size={16} />}
            />
            <StatCard
              label="Gross Billed Revenue"
              value={inr(s.gross_revenue)}
              hint={`Before ${inr(s.discounts_total)} discounts`}
              icon={<TrendingUp size={16} />}
            />
            <StatCard
              label="Coupon Discounts Given"
              value={inr(s.discounts_total)}
              hint={`${analytics.data.coupon_impact.length} active coupon codes matched`}
              icon={<Tag size={16} />}
            />
            <StatCard
              label="Refunds & Non-Collected"
              value={inr(s.refunds_amount)}
              hint={`${s.refunded_orders} refunded · ${s.pending_orders} pending · ${s.failed_orders} failed (excluded)`}
            />
          </section>

          {/* Revenue Trend & Enrollment Comparison */}
          <section className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader
                title={`Revenue Trend (${granularity})`}
                description="Net collected revenue (brand bar) vs Gross billed & Refunds deducted"
              />
              {series.length === 0 ? (
                <EmptyState
                  title="No orders match these filters"
                  description="Adjust year, month, date range, or course filters."
                />
              ) : (
                <div className="space-y-3">
                  <div className="flex h-48 items-end gap-2 pt-4">
                    {series.slice(-16).map((b) => {
                      const netPct = Math.max(4, Math.round((b.net_revenue / maxSeriesNet) * 100));
                      return (
                        <div key={b.bucket} className="group flex flex-1 flex-col items-center gap-1 min-w-0">
                          <span className="text-[10px] font-medium text-[var(--ui-text)] truncate">
                            {inr(b.net_revenue)}
                          </span>
                          <div
                            className="w-full rounded-t-md bg-emerald-500/85 transition-all group-hover:bg-emerald-400"
                            style={{ height: `${netPct}%` }}
                            title={`${b.label}: Net ${inr(b.net_revenue)} | Gross ${inr(b.gross_revenue)} | Refunds ${inr(b.refunds)} | ${b.paid_orders} orders`}
                          />
                          <span className="w-full truncate text-center text-[10px] text-[var(--ui-text-muted)]">
                            {b.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </Card>

            <Card>
              <CardHeader
                title="Enrollments & Yearly Comparison"
                description="Active student seats & year-by-year net revenue"
              />
              {analytics.data.yearly_comparison.length === 0 ? (
                <EmptyState title="No yearly data yet" description="Verified orders appear by year here." />
              ) : (
                <div className="space-y-3 text-xs">
                  {analytics.data.yearly_comparison.map((yr) => (
                    <div
                      key={yr.year}
                      className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-2.5"
                    >
                      <div className="flex items-center justify-between font-semibold text-[var(--ui-text)]">
                        <span>FY {yr.year}</span>
                        <span>{inr(yr.net_revenue)} net</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--ui-text-muted)]">
                        Gross {inr(yr.gross_revenue)} · Refunds {inr(yr.refunds)} · {yr.paid_orders} orders
                      </p>
                    </div>
                  ))}
                  {series.length > 0 ? (
                    <div className="pt-2 border-t border-[var(--ui-border)]">
                      <p className="mb-1.5 font-medium text-[var(--ui-text)]">Enrollments by period</p>
                      <div className="space-y-1.5">
                        {series.slice(-6).map((b) => (
                          <div key={b.bucket} className="space-y-0.5">
                            <div className="flex justify-between text-[11px]">
                              <span className="text-[var(--ui-text-muted)]">{b.label}</span>
                              <span className="font-medium text-[var(--ui-text)]">{b.enrollments}</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[var(--ui-surface-muted)] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[var(--ui-brand)]"
                                style={{ width: `${Math.round((b.enrollments / maxEnroll) * 100)}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </Card>
          </section>

          {/* Breakdown Row: Course Revenue, Product Revenue, Coupon Impact, Payment Status */}
          <section className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader title="Course-wise Net Revenue" />
              {analytics.data.course_revenue.length === 0 ? (
                <EmptyState title="No course revenue" description="Course orders matching filters appear here." />
              ) : (
                <div className="space-y-2.5 text-xs">
                  {analytics.data.course_revenue.map((c) => {
                    const top = Math.max(...analytics.data!.course_revenue.map((x) => x.net_revenue), 1);
                    return (
                      <div key={c.course_id} className="space-y-1">
                        <div className="flex justify-between gap-2">
                          <span className="truncate font-medium text-[var(--ui-text)]">{c.title}</span>
                          <span className="shrink-0 text-[var(--ui-text-muted)]">
                            {inr(c.net_revenue)} ({c.units})
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[var(--ui-surface-muted)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${Math.round((c.net_revenue / top) * 100)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card>
              <CardHeader title="Coupon Discount Impact" />
              {analytics.data.coupon_impact.length === 0 ? (
                <EmptyState title="No coupon redemptions" description="Paid orders using coupons appear here." />
              ) : (
                <div className="space-y-2 text-xs">
                  {analytics.data.coupon_impact.map((cp) => (
                    <div
                      key={cp.code}
                      className="flex items-center justify-between rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] px-3 py-2"
                    >
                      <div>
                        <span className="font-mono font-semibold text-[var(--ui-brand)]">{cp.code}</span>
                        <p className="text-[11px] text-[var(--ui-text-muted)]">{cp.redemptions} redemptions</p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-[var(--ui-text)]">{inr(cp.revenue_total)} net</p>
                        <p className="text-[11px] text-amber-500">-{inr(cp.discount_total)} off</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <CardHeader title="Revenue by Product &amp; Status" />
              <div className="space-y-4 text-xs">
                <div className="space-y-1.5">
                  <p className="font-medium text-[var(--ui-text)]">By Product Line</p>
                  {analytics.data.product_revenue.length === 0 ? (
                    <p className="text-[var(--ui-text-subtle)]">No product revenue recorded.</p>
                  ) : (
                    analytics.data.product_revenue.map((p) => (
                      <div key={p.product} className="flex items-center justify-between py-1 border-b border-[var(--ui-border)] last:border-0">
                        <span className="text-[var(--ui-text)]">{p.product}</span>
                        <span className="font-medium text-[var(--ui-text)]">
                          {inr(p.revenue)} <span className="text-[var(--ui-text-subtle)]">({p.orders})</span>
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-1.5 pt-2 border-t border-[var(--ui-border)]">
                  <p className="font-medium text-[var(--ui-text)]">Order Status Breakdown</p>
                  {analytics.data.status_breakdown.map((sb) => (
                    <div key={sb.status} className="flex items-center justify-between">
                      <Badge tone={STATUS_TONE[sb.status] ?? "neutral"}>{sb.status}</Badge>
                      <span className="text-[var(--ui-text-muted)]">
                        {sb.count} orders · {inr(sb.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </section>
        </>
      )}

      {/* Paginated Transaction Reconciliation Table */}
      <Card padded={false}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ui-border)] px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--ui-text)]">
              Filtered Transaction Ledger ({transactions.data?.total ?? 0})
            </h2>
            <p className="text-xs text-[var(--ui-text-muted)]">
              Server-side filtered &amp; paginated. Export CSV downloads the complete filtered result set.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Button
              size="sm"
              variant="secondary"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              Prev
            </Button>
            <span className="text-[var(--ui-text-muted)]">
              Page {page + 1} / {Math.max(1, Math.ceil((transactions.data?.total ?? 0) / pageSize))}
            </span>
            <Button
              size="sm"
              variant="secondary"
              disabled={(page + 1) * pageSize >= (transactions.data?.total ?? 0)}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>

        {transactions.loading ? (
          <div className="p-4">
            <SkeletonTable rows={5} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-xs">
              <thead className="border-b border-[var(--ui-border)] bg-[var(--ui-surface-muted)] text-left uppercase text-[var(--ui-text-subtle)]">
                <tr>
                  <th className="px-4 py-3">Transaction / Ref</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Product / Course</th>
                  <th className="px-4 py-3">Original</th>
                  <th className="px-4 py-3">Discount</th>
                  <th className="px-4 py-3">Final</th>
                  <th className="px-4 py-3">Coupon</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ui-border)]">
                {(transactions.data?.items ?? []).map((tx) => (
                  <tr key={tx.id} className="hover:bg-[var(--ui-surface-muted)]">
                    <td className="px-4 py-2.5 font-mono text-[var(--ui-text)]">
                      <div>{tx.transaction_id}</div>
                      <div className="text-[10px] text-[var(--ui-text-subtle)]">{tx.order_ref}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      <p className="font-medium text-[var(--ui-text)]">{tx.student_name}</p>
                      <p className="text-[11px] text-[var(--ui-text-muted)]">{tx.student_email || "—"}</p>
                    </td>
                    <td className="px-4 py-2.5 text-[var(--ui-text)] max-w-[220px] truncate">
                      {tx.items_label}
                    </td>
                    <td className="px-4 py-2.5 text-[var(--ui-text-muted)]">{inr(tx.original_amount_inr)}</td>
                    <td className="px-4 py-2.5 text-amber-500">
                      {tx.discount_inr > 0 ? `-${inr(tx.discount_inr)}` : "—"}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-[var(--ui-text)]">
                      {inr(tx.final_amount_inr)}
                      {tx.refunded_inr > 0 ? (
                        <div className="text-[10px] text-[var(--ui-danger)]">
                          Refunded {inr(tx.refunded_inr)}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[var(--ui-brand)]">
                      {tx.coupon_code ?? "—"}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={STATUS_TONE[tx.payment_status] ?? "neutral"}>
                        {tx.payment_status}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-[var(--ui-text-subtle)] whitespace-nowrap">
                      {new Date(tx.date).toLocaleString("en-IN")}
                    </td>
                  </tr>
                ))}
                {(transactions.data?.items ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-[var(--ui-text-subtle)]">
                      No transactions match these filters.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
