"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  ClipboardList,
  CreditCard,
  IndianRupee,
  MessageSquare,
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

type Overview = {
  revenue: { total: number; today: number; this_month: number; currency: string };
  counts: Record<string, number>;
  recent_orders: {
    order_ref: string;
    status: string;
    total: number;
    created_at: string;
    customer: string | null;
    email: string | null;
  }[];
  recent_users: { id: number; email: string; full_name: string; created_at: string }[];
};

function statusTone(status: string): "success" | "warning" | "danger" | "neutral" {
  if (status === "paid") return "success";
  if (status === "pending") return "warning";
  if (status === "failed" || status === "cancelled") return "danger";
  return "neutral";
}

type InstructorOverview = {
  role: string;
  courses_count: number;
  batches_count: number;
  students_count: number;
  assignments_count: number;
  pending_submissions: number;
  batches: { id: number; name: string; course_title: string | null; enrolled_students: number }[];
};

export default function AdminOverviewPage() {
  const { data, error, loading, reload } = useAdminApi<Overview>("overview");
  const [instructorData, setInstructorData] = useState<InstructorOverview | null>(null);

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

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
            Business overview
          </h1>
          <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
            Every number is read live from the database — nothing is cached or estimated.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/admin/orders"
            className={buttonClasses({ variant: "secondary", size: "sm" })}
          >
            View orders
          </Link>
          <Link href="/admin/courses" className={buttonClasses({ size: "sm" })}>
            Manage courses
          </Link>
        </div>
      </header>

      {loading ? (
        <Card>
          <SkeletonTable rows={4} />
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
      ) : error || !data ? (
        <ErrorState
          title="Could not load the overview"
          description={error ?? "No data was returned by the API."}
          onRetry={reload}
        />
      ) : (
        <>
          <section aria-label="Revenue" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total revenue"
              value={inr(data.revenue.total)}
              hint={`As of ${new Date().toLocaleDateString("en-IN")}`}
              icon={<IndianRupee size={16} />}
            />
            <StatCard
              label="This month"
              value={inr(data.revenue.this_month)}
              icon={<TrendingUp size={16} />}
            />
            <StatCard
              label="Today"
              value={inr(data.revenue.today)}
              icon={<CreditCard size={16} />}
            />
            <StatCard
              label="Customers"
              value={String((data.counts.users ?? 0) + (data.counts.guest_customers ?? 0))}
              hint={`${data.counts.users ?? 0} registered · ${data.counts.guest_customers ?? 0} guests`}
              icon={<Users size={16} />}
            />
          </section>

          <section aria-label="Platform activity" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Paid orders"
              value={String(data.counts.paid_orders ?? 0)}
              hint={`${data.counts.orders ?? 0} orders in total`}
              icon={<CreditCard size={16} />}
            />
            <StatCard
              label="Pending payments"
              value={String(data.counts.pending_orders ?? 0)}
              hint="Awaiting verified signature"
              icon={<CreditCard size={16} />}
            />
            <StatCard
              label="Active subscriptions"
              value={String(data.counts.active_subscriptions ?? 0)}
              icon={<Users size={16} />}
            />
            <StatCard
              label="Enrollments"
              value={String(data.counts.enrollments ?? 0)}
              icon={<BookOpen size={16} />}
            />
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card padded={false}>
              <div className="p-5 pb-0">
                <CardHeader
                  title="Recent orders"
                  description="Newest purchases across courses and AI plans."
                  actions={
                    <Link
                      href="/admin/orders"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ui-brand)] hover:underline"
                    >
                      All orders <ArrowUpRight size={12} />
                    </Link>
                  }
                />
              </div>
              {data.recent_orders.length === 0 ? (
                <div className="p-5 pt-2">
                  <EmptyState
                    title="No orders yet"
                    description="Orders appear the moment a customer completes a verified payment."
                  />
                </div>
              ) : (
                <ul className="divide-y divide-[var(--ui-border)]">
                  {data.recent_orders.map((order) => (
                    <li
                      key={order.order_ref}
                      className="flex items-center justify-between gap-3 px-5 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--ui-text)]">
                          {order.order_ref}
                        </p>
                        <p className="truncate text-xs text-[var(--ui-text-subtle)]">
                          {order.customer || order.email || "Guest"} ·{" "}
                          {new Date(order.created_at).toLocaleDateString("en-IN")}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <span className="text-sm font-semibold text-[var(--ui-text)]">
                          {inr(order.total)}
                        </span>
                        <Badge tone={statusTone(order.status)}>{order.status}</Badge>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card padded={false}>
              <div className="p-5 pb-0">
                <CardHeader
                  title="New users"
                  description="Latest student registrations."
                  actions={
                    <Link
                      href="/admin/users"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ui-brand)] hover:underline"
                    >
                      All people <ArrowUpRight size={12} />
                    </Link>
                  }
                />
              </div>
              {data.recent_users.length === 0 ? (
                <div className="p-5 pt-2">
                  <EmptyState title="No registered users yet" />
                </div>
              ) : (
                <ul className="divide-y divide-[var(--ui-border)]">
                  {data.recent_users.map((user) => (
                    <li
                      key={user.id}
                      className="flex items-center justify-between gap-3 px-5 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--ui-text)]">
                          {user.full_name}
                        </p>
                        <p className="truncate text-xs text-[var(--ui-text-subtle)]">{user.email}</p>
                      </div>
                      <span className="shrink-0 text-xs text-[var(--ui-text-subtle)]">
                        {new Date(user.created_at).toLocaleDateString("en-IN")}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
