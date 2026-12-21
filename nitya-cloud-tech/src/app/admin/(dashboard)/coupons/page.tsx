"use client";

import { useCallback, useEffect, useState } from "react";
import { BarChart3, Plus, Power, Tag, Trash2 } from "lucide-react";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Input,
  SkeletonTable,
  useToast,
} from "@/Components/ui";
import { adminRequest, inr } from "@/lib/adminApi";

type CouponRow = {
  id: number;
  code: string;
  scope: string;
  course_id: number | null;
  plan_id: number | null;
  product_code: string | null;
  discount_type: string;
  discount_value: number;
  max_discount_inr: number | null;
  min_order_inr: number | null;
  usage_limit: number | null;
  per_user_limit: number;
  used_count: number;
  is_active: boolean;
  ends_at: string | null;
};

type CouponAnalytics = {
  metrics: {
    total_redemptions: number;
    paid_orders: number;
    discount_impact_inr: number;
    revenue_generated_inr: number;
  };
  redemptions: {
    order_ref: string;
    status: string;
    discount_inr: number;
    total_inr: number;
    created_at: string;
  }[];
};

type CourseOption = { id: number; title: string; type: string; slug: string };

export default function AdminCouponsPage() {
  const { toast } = useToast();
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [plans, setPlans] = useState<{ id: number; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState<{ id: number; data: CouponAnalytics } | null>(null);
  const [courseTypeFilter, setCourseTypeFilter] = useState<"" | "live" | "recorded" | "workshop">("");
  const [form, setForm] = useState({
    code: "",
    scope: "all",
    course_id: "",
    plan_id: "",
    discount_type: "percent",
    discount_value: 20,
    max_discount_inr: "",
    min_order_inr: "",
    usage_limit: "",
    per_user_limit: 1,
    ends_at: "",
  });

  const load = useCallback(async () => {
    const [cp, co, pl] = await Promise.all([
      fetch("/api/admin/proxy/coupons", { cache: "no-store" }),
      fetch("/api/admin/proxy/courses", { cache: "no-store" }),
      fetch("/api/admin/proxy/plans", { cache: "no-store" }),
    ]);
    if (cp.status === 401 || co.status === 401 || pl.status === 401) {
      window.location.href = "/login?next=/admin/coupons";
      return;
    }
    if (cp.ok) setCoupons(((await cp.json()) as { items?: CouponRow[] }).items ?? []);
    if (co.ok) setCourses(((await co.json()) as { items?: CourseOption[] }).items ?? []);
    if (pl.ok) setPlans(((await pl.json()) as { items?: { id: number; name: string }[] }).items ?? []);
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetch("/api/admin/proxy/coupons", { cache: "no-store" }),
      fetch("/api/admin/proxy/courses", { cache: "no-store" }),
      fetch("/api/admin/proxy/plans", { cache: "no-store" }),
    ]).then(async ([cp, co, pl]) => {
      if (!active) return;
      if (cp.status === 401 || co.status === 401 || pl.status === 401) {
        window.location.href = "/login?next=/admin/coupons";
        return;
      }
      setLoading(false);
      if (cp.ok) setCoupons(((await cp.json()) as { items?: CouponRow[] }).items ?? []);
      if (co.ok) setCourses(((await co.json()) as { items?: CourseOption[] }).items ?? []);
      if (pl.ok) setPlans(((await pl.json()) as { items?: { id: number; name: string }[] }).items ?? []);
      if (!cp.ok || !co.ok) {
        toast({
          tone: "error",
          title: "Could not load coupons or courses",
          description: "Please sign in as an admin to manage coupons.",
        });
      }
    });
    return () => {
      active = false;
    };
  }, [toast]);

  const filteredCourses = courseTypeFilter
    ? courses.filter((c) => (c.type || "").toLowerCase() === courseTypeFilter)
    : courses;

  const createCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.scope === "course" && !form.course_id) {
      toast({ tone: "error", title: "Please select a course" });
      return;
    }
    if (form.scope === "plan" && !form.plan_id) {
      toast({ tone: "error", title: "Please select an AI plan" });
      return;
    }
    const res = await adminRequest("coupons", "POST", {
      code: form.code.trim().toUpperCase(),
      scope: form.scope,
      course_id: form.scope === "course" && form.course_id ? Number(form.course_id) : null,
      plan_id: form.scope === "plan" && form.plan_id ? Number(form.plan_id) : null,
      discount_type: form.discount_type,
      discount_value: Number(form.discount_value),
      max_discount_inr: form.max_discount_inr ? Number(form.max_discount_inr) : null,
      min_order_inr: form.min_order_inr ? Number(form.min_order_inr) : null,
      usage_limit: form.usage_limit ? Number(form.usage_limit) : null,
      per_user_limit: Number(form.per_user_limit) || 1,
      ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
      is_active: true,
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Could not create coupon", description: res.message });
      return;
    }
    toast({ tone: "success", title: "Coupon created" });
    setForm((f) => ({ ...f, code: "" }));
    await load();
  };

  const toggleActive = async (c: CouponRow) => {
    const res = await adminRequest(`coupons/${c.id}`, "PATCH", { is_active: !c.is_active });
    if (res.ok) {
      toast({ tone: "success", title: c.is_active ? "Coupon disabled" : "Coupon enabled" });
      await load();
    }
  };

  const deleteCoupon = async (c: CouponRow) => {
    const res = await adminRequest(`coupons/${c.id}`, "DELETE");
    if (!res.ok) {
      toast({ tone: "error", title: "Could not delete coupon", description: res.message });
      return;
    }
    toast({ tone: "success", title: `Coupon ${c.code} deleted` });
    if (analytics?.id === c.id) setAnalytics(null);
    await load();
  };

  const viewAnalytics = async (id: number) => {
    const res = await fetch(`/api/admin/proxy/coupons/${id}/analytics`, { cache: "no-store" });
    if (res.ok) {
      setAnalytics({ id, data: (await res.json()) as CouponAnalytics });
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
          Coupons &amp; Promotional Campaigns
        </h1>
        <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
          Server-validated fixed and percentage coupons scoped globally, by course, or by plan.
          100%-discount coupons use an audited zero-amount checkout flow.
        </p>
      </header>

      <Card>
        <CardHeader title="Create discount coupon" />
        <form onSubmit={createCoupon} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            required
            placeholder="Code (e.g. LAUNCH20)"
            value={form.code}
            onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
          />
          <select
            value={form.discount_type}
            onChange={(e) => setForm((f) => ({ ...f, discount_type: e.target.value }))}
            className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-3 py-2 text-sm text-[var(--ui-text)]"
          >
            <option value="percent">Percentage (%)</option>
            <option value="fixed">Fixed amount (INR)</option>
          </select>
          <Input
            required
            type="number"
            min={0}
            placeholder="Value"
            value={form.discount_value}
            onChange={(e) => setForm((f) => ({ ...f, discount_value: Number(e.target.value) }))}
          />
          <select
            value={form.scope}
            onChange={(e) => setForm((f) => ({ ...f, scope: e.target.value }))}
            className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-3 py-2 text-sm text-[var(--ui-text)]"
          >
            <option value="all">Global campaign (All items)</option>
            <option value="course">Course-specific</option>
            <option value="plan">AI Plan-specific</option>
          </select>
          {form.scope === "course" ? (
            <>
              <select
                value={courseTypeFilter}
                onChange={(e) => {
                  const nextType = e.target.value as "" | "live" | "recorded" | "workshop";
                  setCourseTypeFilter(nextType);
                  setForm((f) => ({ ...f, course_id: "" }));
                }}
                aria-label="Course type"
                className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-3 py-2 text-sm text-[var(--ui-text)]"
              >
                <option value="">All Course Types</option>
                <option value="live">Live Cohort Programs</option>
                <option value="recorded">Recorded Courses</option>
                <option value="workshop">Workshops</option>
              </select>
              <select
                value={form.course_id}
                onChange={(e) => setForm((f) => ({ ...f, course_id: e.target.value }))}
                aria-label="Select course"
                className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-3 py-2 text-sm text-[var(--ui-text)]"
              >
                <option value="">
                  {filteredCourses.length === 0
                    ? `No ${courseTypeFilter || ""} courses found`
                    : "Select course…"}
                </option>
                {filteredCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    [{c.type}] {c.title}
                  </option>
                ))}
              </select>
            </>
          ) : null}
          {form.scope === "plan" ? (
            <select
              value={form.plan_id}
              onChange={(e) => setForm((f) => ({ ...f, plan_id: e.target.value }))}
              className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-3 py-2 text-sm text-[var(--ui-text)]"
            >
              <option value="">Select AI plan…</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          ) : null}
          <Input
            type="number"
            min={0}
            placeholder="Max discount cap (INR)"
            value={form.max_discount_inr}
            onChange={(e) => setForm((f) => ({ ...f, max_discount_inr: e.target.value }))}
          />
          <Input
            type="number"
            min={0}
            placeholder="Min order (INR)"
            value={form.min_order_inr}
            onChange={(e) => setForm((f) => ({ ...f, min_order_inr: e.target.value }))}
          />
          <Input
            type="number"
            min={1}
            placeholder="Max total redemptions"
            value={form.usage_limit}
            onChange={(e) => setForm((f) => ({ ...f, usage_limit: e.target.value }))}
          />
          <Input
            type="datetime-local"
            value={form.ends_at}
            onChange={(e) => setForm((f) => ({ ...f, ends_at: e.target.value }))}
          />
          <Button type="submit">
            <Plus size={14} /> Create Coupon
          </Button>
        </form>
      </Card>

      {loading ? (
        <Card><SkeletonTable rows={3} /></Card>
      ) : coupons.length === 0 ? (
        <Card><EmptyState icon={<Tag size={20} />} title="No coupons configured yet" /></Card>
      ) : (
        <Card>
          <CardHeader title={`Active & archived coupons (${coupons.length})`} />
          <div className="divide-y divide-[var(--ui-border)] text-sm">
            {coupons.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-[var(--ui-text)]">{c.code}</span>
                    <Badge tone={c.is_active ? "success" : "neutral"}>
                      {c.is_active ? "Active" : "Disabled"}
                    </Badge>
                    <Badge tone="info">
                      {c.discount_type === "percent" ? `${c.discount_value}% off` : `${inr(c.discount_value)} off`}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--ui-text-muted)]">
                    Scope: {c.scope} · Used {c.used_count}
                    {c.usage_limit ? ` / ${c.usage_limit}` : ""} · Per user limit: {c.per_user_limit}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => void viewAnalytics(c.id)}>
                    <BarChart3 size={12} /> Impact
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => void toggleActive(c)}>
                    <Power size={12} /> {c.is_active ? "Disable" : "Enable"}
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => void deleteCoupon(c)}>
                    <Trash2 size={12} /> Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {analytics ? (
        <Card className="border-[var(--ui-accent)]/40 space-y-3">
          <CardHeader
            title="Coupon revenue & redemption impact"
            actions={
              <Button size="sm" variant="secondary" onClick={() => setAnalytics(null)}>
                Close
              </Button>
            }
          />
          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-lg border border-[var(--ui-border)] p-3">
              <p className="text-[var(--ui-text-muted)]">Paid orders</p>
              <p className="text-lg font-semibold text-[var(--ui-text)]">
                {analytics.data.metrics.paid_orders}
              </p>
            </div>
            <div className="rounded-lg border border-[var(--ui-border)] p-3">
              <p className="text-[var(--ui-text-muted)]">Discount granted</p>
              <p className="text-lg font-semibold text-[var(--ui-text)]">
                {inr(analytics.data.metrics.discount_impact_inr)}
              </p>
            </div>
            <div className="rounded-lg border border-[var(--ui-border)] p-3">
              <p className="text-[var(--ui-text-muted)]">Net revenue collected</p>
              <p className="text-lg font-semibold text-[var(--ui-text)]">
                {inr(analytics.data.metrics.revenue_generated_inr)}
              </p>
            </div>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
