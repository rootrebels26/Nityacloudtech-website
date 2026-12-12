"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Activity,
  Award,
  BookOpen,
  ClipboardList,
  CreditCard,
  FileText,
  Gift,
  GraduationCap,
  IndianRupee,
  MessageSquare,
  Mic,
  Sparkles,
  Tag,
  TrendingUp,
  Users,
} from "lucide-react";

import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  SkeletonTable,
  StatCard,
  buttonClasses,
} from "@/Components/ui";
import { inr, useAdminApi } from "@/lib/adminApi";

type ErpDashboard = {
  metrics: {
    total_revenue: number;
    gross_revenue: number;
    net_revenue: number;
    collected_before_refunds: number;
    discounts_total: number;
    month_revenue: number;
    previous_month_revenue: number;
    ytd_revenue: number;
    week_revenue: number;
    today_revenue: number;
    course_sales: number;
    resume_builder_sales: number;
    interview_coach_sales: number;
    total_students: number;
    active_students: number;
    total_instructors: number;
    active_courses: number;
    active_batches: number;
    total_enrollments: number;
    paid_enrollments: number;
    pending_payments: number;
    failed_payments: number;
    successful_payments: number;
    active_coupons: number;
    refunds_count: number;
    refunds_amount: number;
    active_free_trials: number;
    coupon_redemptions: number;
    ai_resume_generations: number;
    ai_resume_downloads: number;
    ai_interview_minutes: number;
    ai_interview_sessions: number;
  };
  charts: {
    revenue_over_time: { date: string; revenue: number; orders: number }[];
    enrollment_trends: { date: string; enrollments: number }[];
    product_usage_trends: { date: string; resumes: number; downloads: number; minutes: number }[];
    course_wise_revenue: { slug: string; title: string; units: number; revenue: number }[];
    popular_courses: { slug: string; title: string; enrollments: number }[];
    trial_conversion: { total_trials: number; converted: number; rate: number };
    coupon_performance: {
      code: string;
      used_count: number;
      discount_total: number;
      revenue_total: number;
    }[];
  };
  recent_activity: {
    id: number;
    action: string;
    entity_type: string | null;
    entity_id: string | null;
    actor_email: string;
    created_at: string;
  }[];
};

type InstructorOverview = {
  role: string;
  courses_count: number;
  batches_count: number;
  students_count: number;
  assignments_count: number;
  pending_submissions: number;
  batches: { id: number; name: string; course_title: string | null; enrolled_students: number }[];
};

function MiniBarChart({
  data,
  valueKey,
  labelKey,
  formatVal,
  emptyLabel,
  color = "bg-[var(--ui-brand)]",
}: {
  data: Record<string, string | number>[];
  valueKey: string;
  labelKey: string;
  formatVal?: (n: number) => string;
  emptyLabel: string;
  color?: string;
}) {
  if (!data || data.length === 0) {
    return <p className="py-8 text-center text-xs text-[var(--ui-text-muted)]">{emptyLabel}</p>;
  }
  const max = Math.max(...data.map((d) => Number(d[valueKey] || 0)), 1);
  return (
    <div className="space-y-2">
      <div className="flex h-36 items-end gap-1.5 pt-3">
        {data.slice(-14).map((d, idx) => {
          const val = Number(d[valueKey] || 0);
          const pct = Math.max(4, Math.round((val / max) * 100));
          return (
            <div key={idx} className="group flex flex-1 flex-col items-center gap-1 min-w-0">
              <span className="opacity-0 group-hover:opacity-100 text-[10px] font-medium text-[var(--ui-text)] truncate">
                {formatVal ? formatVal(val) : val}
              </span>
              <div
                className={`w-full rounded-t-md transition-all ${color}`}
                style={{ height: `${pct}%` }}
                title={`${String(d[labelKey])}: ${formatVal ? formatVal(val) : val}`}
              />
              <span className="w-full truncate text-center text-[9px] text-[var(--ui-text-muted)]">
                {String(d[labelKey]).slice(5)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function AdminOverviewPage() {
  const { data, error, loading, reload } = useAdminApi<ErpDashboard>("erp/dashboard");
  const [instructorData, setInstructorData] = useState<InstructorOverview | null>(null);
  const [activityFilter, setActivityFilter] = useState("all");

  useEffect(() => {
    if (!error) return;
    let active = true;
    fetch("/api/user/proxy/lms/instructor/overview", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json) setInstructorData(json as InstructorOverview);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [error]);

  const m = data?.metrics;
  const filteredActivity = (data?.recent_activity ?? []).filter((ev) =>
    activityFilter === "all" ? true : ev.action.toLowerCase().includes(activityFilter),
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
            {instructorData ? "Instructor console" : "Nitya CloudTech — Business Control Center"}
          </h1>
          <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
            {instructorData
              ? "Scoped strictly to your assigned courses, cohorts, and learners."
              : "Live revenue, student cohorts, AI product usage, trials, coupons, and audit activity from the database."}
          </p>
        </div>
        {!instructorData ? (
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/ai-resume-builder"
              className={buttonClasses({ variant: "secondary", size: "sm" })}
            >
              <FileText size={14} /> Resume Studio (∞)
            </Link>
            <Link
              href="/admin/ai-interview-coach"
              className={buttonClasses({ variant: "secondary", size: "sm" })}
            >
              <Mic size={14} /> Interview Coach (∞)
            </Link>
            <Link href="/admin/courses" className={buttonClasses({ size: "sm" })}>
              <BookOpen size={14} /> Manage courses
            </Link>
          </div>
        ) : null}
      </header>

      {loading ? (
        <Card>
          <SkeletonTable rows={5} />
        </Card>
      ) : error && instructorData ? (
        <div className="space-y-4">
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Assigned courses" value={instructorData.courses_count} icon={<BookOpen size={16} />} />
            <StatCard label="Assigned batches" value={instructorData.batches_count} icon={<ClipboardList size={16} />} />
            <StatCard label="Batch students" value={instructorData.students_count} icon={<Users size={16} />} />
            <StatCard label="Pending grading" value={instructorData.pending_submissions} icon={<TrendingUp size={16} />} />
          </section>
          <Card>
            <CardHeader
              title="My assigned batches"
              description="Strictly scoped to the batches and students assigned to you."
              actions={
                <div className="flex gap-2">
                  <Link href="/admin/batches" className={buttonClasses({ size: "sm" })}>
                    <ClipboardList size={14} /> Manage batches &amp; LMS
                  </Link>
                  <Link href="/admin/chat" className={buttonClasses({ variant: "secondary", size: "sm" })}>
                    <MessageSquare size={14} /> Batch chat
                  </Link>
                </div>
              }
            />
            {instructorData.batches.length === 0 ? (
              <EmptyState title="No batches assigned yet" description="Ask an administrator to assign you to a course batch." />
            ) : (
              <div className="divide-y divide-[var(--ui-border)] text-sm">
                {instructorData.batches.map((b) => (
                  <div key={b.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-medium text-[var(--ui-text)]">{b.name}</p>
                      <p className="text-xs text-[var(--ui-text-muted)]">{b.course_title}</p>
                    </div>
                    <Badge tone="neutral">{b.enrolled_students} students</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : error || !m || !data ? (
        <ErrorState
          title="Could not load the business dashboard"
          description={error ?? "No data returned by the ERP API."}
          onRetry={reload}
        />
      ) : (
        <>
          {/* Row 1: Revenue Metrics */}
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Net Collected Revenue"
              value={inr(m.net_revenue ?? m.total_revenue)}
              hint={`Gross ${inr(m.gross_revenue ?? m.total_revenue)} · Discounts ${inr(m.discounts_total ?? 0)}`}
              icon={<IndianRupee size={16} />}
            />
            <StatCard
              label="This Month vs Previous"
              value={inr(m.month_revenue)}
              hint={`Prev month ${inr(m.previous_month_revenue ?? 0)} · YTD ${inr(m.ytd_revenue ?? 0)}`}
              icon={<TrendingUp size={16} />}
            />
            <StatCard
              label="AI Product & Course Sales"
              value={inr(m.resume_builder_sales + m.interview_coach_sales)}
              hint={`Courses ${inr(m.course_sales)} · Week ${inr(m.week_revenue)}`}
              icon={<Sparkles size={16} />}
            />
            <StatCard
              label="Payments & Refunds"
              value={`${m.successful_payments} paid · ${m.failed_payments ?? 0} failed`}
              hint={`${m.pending_payments} pending · ${m.refunds_count} refunds (${inr(m.refunds_amount)})`}
              icon={<CreditCard size={16} />}
            />
          </section>

          {/* Row 2: LMS & Student Engagement Metrics */}
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Students & Paid Seats"
              value={`${m.active_students} / ${m.total_students}`}
              hint={`${m.total_enrollments} active (${m.paid_enrollments ?? 0} paid enrollments)`}
              icon={<Users size={16} />}
            />
            <StatCard
              label="Instructors & Batches"
              value={`${m.total_instructors} instructors`}
              hint={`${m.active_courses} live courses · ${m.active_batches} open batches`}
              icon={<GraduationCap size={16} />}
            />
            <StatCard
              label="Trials & Active Coupons"
              value={`${m.active_free_trials} active trials`}
              hint={`${m.active_coupons ?? 0} live coupons · ${m.coupon_redemptions} redeemed (${data.charts.trial_conversion.rate}% conv)`}
              icon={<Tag size={16} />}
            />
            <StatCard
              label="AI Platform Usage"
              value={`${m.ai_resume_generations} resumes`}
              hint={`${m.ai_resume_downloads} downloads · ${m.ai_interview_minutes} min (${m.ai_interview_sessions} sessions)`}
              icon={<Activity size={16} />}
            />
          </section>

          {/* Row 3: Real Charts */}
          <section className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader title="Revenue over time (INR)" description="Paid orders by day" />
              <MiniBarChart
                data={data.charts.revenue_over_time}
                valueKey="revenue"
                labelKey="date"
                formatVal={(v) => inr(v)}
                emptyLabel="No paid orders recorded yet."
                color="bg-emerald-500/80"
              />
            </Card>
            <Card>
              <CardHeader title="Course enrollment trends" description="New student seats over time" />
              <MiniBarChart
                data={data.charts.enrollment_trends}
                valueKey="enrollments"
                labelKey="date"
                emptyLabel="No enrollments recorded yet."
                color="bg-[var(--ui-brand)]"
              />
            </Card>
            <Card>
              <CardHeader title="AI Interview minutes & Resumes" description="Server-metered daily usage" />
              <MiniBarChart
                data={data.charts.product_usage_trends}
                valueKey="minutes"
                labelKey="date"
                formatVal={(v) => `${v}m`}
                emptyLabel="No metered AI usage recorded yet."
                color="bg-indigo-500/80"
              />
            </Card>
          </section>

          {/* Row 4: Course Revenue + Coupons + Quick ERP Actions */}
          <section className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader
                title="Course-wise revenue"
                actions={
                  <Link href="/admin/analytics" className="text-xs font-medium text-[var(--ui-brand)] hover:underline">
                    Full reports →
                  </Link>
                }
              />
              {data.charts.course_wise_revenue.length === 0 ? (
                <EmptyState title="No course sales yet" description="Verified course orders populate this chart." />
              ) : (
                <div className="space-y-2.5 text-xs">
                  {data.charts.course_wise_revenue.map((c) => {
                    const topRev = Math.max(...data.charts.course_wise_revenue.map((x) => x.revenue), 1);
                    return (
                      <div key={c.slug} className="space-y-1">
                        <div className="flex justify-between gap-2">
                          <span className="truncate font-medium text-[var(--ui-text)]">{c.title}</span>
                          <span className="shrink-0 text-[var(--ui-text-muted)]">
                            {inr(c.revenue)} ({c.units})
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[var(--ui-surface-2)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${Math.max(4, (c.revenue / topRev) * 100)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card>
              <CardHeader
                title="Coupon & Popular Courses"
                actions={
                  <Link href="/admin/coupons" className="text-xs font-medium text-[var(--ui-brand)] hover:underline">
                    Manage coupons →
                  </Link>
                }
              />
              <div className="space-y-3 text-xs">
                <div>
                  <p className="mb-1.5 font-semibold text-[var(--ui-text)]">Top coupons</p>
                  {data.charts.coupon_performance.length === 0 ? (
                    <p className="text-[var(--ui-text-muted)]">No coupons created yet.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {data.charts.coupon_performance.slice(0, 5).map((cp) => (
                        <div key={cp.code} className="flex items-center justify-between">
                          <Badge tone="neutral">{cp.code}</Badge>
                          <span className="text-[var(--ui-text-muted)]">
                            {cp.used_count} uses · {inr(cp.revenue_total)} net
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="border-t border-[var(--ui-border)] pt-2">
                  <p className="mb-1.5 font-semibold text-[var(--ui-text)]">Popular courses</p>
                  {data.charts.popular_courses.length === 0 ? (
                    <p className="text-[var(--ui-text-muted)]">No enrollments yet.</p>
                  ) : (
                    <div className="space-y-1">
                      {data.charts.popular_courses.slice(0, 4).map((p) => (
                        <div key={p.slug} className="flex justify-between">
                          <span className="truncate text-[var(--ui-text)]">{p.title}</span>
                          <span className="text-[var(--ui-text-muted)]">{p.enrollments} enrolled</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </Card>

            <Card>
              <CardHeader title="Quick control shortcuts" />
              <div className="grid gap-2 text-xs">
                <Link href="/admin/ai-products" className="flex items-center justify-between rounded-lg border border-[var(--ui-border)] px-3 py-2 hover:border-[var(--ui-accent)]">
                  <span className="flex items-center gap-2 font-medium text-[var(--ui-text)]"><Gift size={14} /> Free Modes, Trials &amp; Extra Grants</span>
                  <span>→</span>
                </Link>
                <Link href="/admin/instructors" className="flex items-center justify-between rounded-lg border border-[var(--ui-border)] px-3 py-2 hover:border-[var(--ui-accent)]">
                  <span className="flex items-center gap-2 font-medium text-[var(--ui-text)]"><GraduationCap size={14} /> Create / Assign Instructors</span>
                  <span>→</span>
                </Link>
                <Link href="/admin/interview-templates" className="flex items-center justify-between rounded-lg border border-[var(--ui-border)] px-3 py-2 hover:border-[var(--ui-accent)]">
                  <span className="flex items-center gap-2 font-medium text-[var(--ui-text)]"><Award size={14} /> Interview Templates &amp; Packs</span>
                  <span>→</span>
                </Link>
                <Link href="/admin/orders" className="flex items-center justify-between rounded-lg border border-[var(--ui-border)] px-3 py-2 hover:border-[var(--ui-accent)]">
                  <span className="flex items-center gap-2 font-medium text-[var(--ui-text)]"><CreditCard size={14} /> Payments &amp; Issue Refunds</span>
                  <span>→</span>
                </Link>
                <Link href="/admin/popups" className="flex items-center justify-between rounded-lg border border-[var(--ui-border)] px-3 py-2 hover:border-[var(--ui-accent)]">
                  <span className="flex items-center gap-2 font-medium text-[var(--ui-text)]"><MessageSquare size={14} /> Publish Targeted Announcements</span>
                  <span>→</span>
                </Link>
              </div>
            </Card>
          </section>

          {/* Row 5: Audit Activity Stream */}
          <Card>
            <CardHeader
              title="Recent platform activity"
              description="Server-recorded audit trail (secrets & passwords redacted)."
              actions={
                <div className="flex items-center gap-2">
                  <select
                    value={activityFilter}
                    onChange={(e) => setActivityFilter(e.target.value)}
                    className="h-8 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-2 text-xs text-[var(--ui-text)]"
                  >
                    <option value="all">All events</option>
                    <option value="course">Courses &amp; syllabus</option>
                    <option value="instructor">Instructors</option>
                    <option value="coupon">Coupons</option>
                    <option value="entitlement">Grants &amp; policies</option>
                    <option value="order">Orders &amp; refunds</option>
                    <option value="announcement">Announcements</option>
                  </select>
                  <Link href="/admin/audit-logs" className="text-xs font-medium text-[var(--ui-brand)] hover:underline">
                    View all →
                  </Link>
                </div>
              }
            />
            {filteredActivity.length === 0 ? (
              <EmptyState title="No matching events yet" />
            ) : (
              <div className="divide-y divide-[var(--ui-border)] text-xs">
                {filteredActivity.slice(0, 12).map((row) => (
                  <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="info">{row.action}</Badge>
                      <span className="font-medium text-[var(--ui-text)]">{row.actor_email}</span>
                      {row.entity_type ? (
                        <span className="text-[var(--ui-text-muted)]">
                          on {row.entity_type} #{row.entity_id ?? "—"}
                        </span>
                      ) : null}
                    </div>
                    <span className="text-[var(--ui-text-subtle)]">
                      {new Date(row.created_at).toLocaleString("en-IN")}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
