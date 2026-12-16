"use client";

import { useState } from "react";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  ErrorState,
  Input,
  SkeletonTable,
  useToast,
} from "@/Components/ui";
import { adminRequest, inr, useAdminApi } from "@/lib/adminApi";

type Plan = {
  id: number;
  slug: string;
  name: string;
  price_inr: number;
  promo_price_inr: number | null;
  billing_period: string;
  resume_limit: number | null;
  interview_minutes: number | null;
  trial_enabled: boolean;
  trial_days: number;
  trial_resume_limit: number | null;
  trial_interview_minutes: number | null;
  products: string[];
  status: string;
};

const EMPTY = {
  slug: "",
  name: "",
  price_inr: 0,
  promo_price_inr: "",
  resume_limit: "",
  interview_minutes: "",
  trial_enabled: true,
  trial_days: 7,
  trial_resume_limit: "",
  trial_interview_minutes: "",
  products: "RESUME_BUILDER",
  status: "active",
};

const SELECT_CLS =
  "h-10 w-full rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-sm text-[var(--ui-text)] outline-none focus:border-[var(--ui-brand)]";

export default function AdminPlansPage() {
  const { toast } = useToast();
  const { data, error, loading, reload } = useAdminApi<{ items: Plan[] }>("plans");
  const [form, setForm] = useState({ ...EMPTY });
  const [editing, setEditing] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const num = (value: string) => (value === "" ? undefined : Number(value));

  const payload = () => ({
    slug: form.slug.trim(),
    name: form.name.trim(),
    price_inr: Number(form.price_inr) || 0,
    promo_price_inr: num(form.promo_price_inr),
    resume_limit: num(form.resume_limit),
    interview_minutes: num(form.interview_minutes),
    trial_enabled: form.trial_enabled,
    trial_days: Number(form.trial_days) || 0,
    trial_resume_limit: num(form.trial_resume_limit),
    trial_interview_minutes: num(form.trial_interview_minutes),
    products: form.products
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean),
    status: form.status,
  });

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const result = editing
      ? await adminRequest(`plans/${editing}`, "PATCH", payload())
      : await adminRequest("plans", "POST", payload());
    setBusy(false);
    if (!result.ok) {
      toast({
        tone: "error",
        title: "Could not save plan",
        description: result.message || "Please check the fields and try again.",
      });
      return;
    }
    toast({
      tone: "success",
      title: editing ? "Plan updated" : "Plan created",
      description: `${form.name} is saved.`,
    });
    setForm({ ...EMPTY });
    setEditing(null);
    await reload();
  };

  const edit = (plan: Plan) => {
    setEditing(plan.id);
    setForm({
      slug: plan.slug,
      name: plan.name,
      price_inr: plan.price_inr,
      promo_price_inr: plan.promo_price_inr === null ? "" : String(plan.promo_price_inr),
      resume_limit: plan.resume_limit === null ? "" : String(plan.resume_limit),
      interview_minutes:
        plan.interview_minutes === null ? "" : String(plan.interview_minutes),
      trial_enabled: plan.trial_enabled,
      trial_days: plan.trial_days,
      trial_resume_limit:
        plan.trial_resume_limit === null ? "" : String(plan.trial_resume_limit),
      trial_interview_minutes:
        plan.trial_interview_minutes === null ? "" : String(plan.trial_interview_minutes),
      products: (() => {
        const set = new Set(plan.products.map((p) => p.toUpperCase()));
        const hasResume = set.has("RESUME_BUILDER");
        const hasInterview = set.has("INTERVIEW_COACH");
        if (set.has("COMBO") || (hasResume && hasInterview)) return "RESUME_BUILDER,INTERVIEW_COACH";
        if (hasInterview) return "INTERVIEW_COACH";
        return "RESUME_BUILDER";
      })(),
      status: plan.status,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const archive = async (plan: Plan) => {
    if (!confirm(`Archive "${plan.name}"? Existing subscribers keep their access.`)) return;
    const result = await adminRequest(`plans/${plan.id}/archive`, "POST");
    if (!result.ok) {
      toast({
        tone: "error",
        title: "Could not archive plan",
        description: result.message,
      });
      return;
    }
    toast({ tone: "success", title: `${plan.name} archived` });
    await reload();
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
          Plans &amp; pricing
        </h1>
        <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
          Every price and quota on the website is read from here — nothing is hardcoded.
        </p>
      </header>

      <Card>
        <CardHeader
          title={editing ? `Edit plan: ${form.name || form.slug}` : "Create new plan"}
          description="Configure plan identity, monthly pricing, usage quotas, and free trial limits."
          actions={
            editing ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setEditing(null);
                  setForm({ ...EMPTY });
                }}
              >
                Cancel edit
              </Button>
            ) : null
          }
        />

        <form onSubmit={save} className="space-y-6">
          {/* 1. Identity & Products */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ui-text-subtle)]">
              1. Plan Identity &amp; Included Products
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block space-y-1 text-xs font-medium text-[var(--ui-text-muted)]">
                <span>Plan Name</span>
                <Input
                  placeholder="e.g. Resume Starter"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </label>
              <label className="block space-y-1 text-xs font-medium text-[var(--ui-text-muted)]">
                <span>Plan Slug</span>
                <Input
                  placeholder="e.g. resume-starter"
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  required
                />
              </label>
              <label className="block space-y-1 text-xs font-medium text-[var(--ui-text-muted)]">
                <span>Included Products</span>
                <select
                  className={SELECT_CLS}
                  value={form.products}
                  onChange={(e) => setForm({ ...form, products: e.target.value })}
                >
                  <option value="RESUME_BUILDER">AI Resume Builder only</option>
                  <option value="INTERVIEW_COACH">AI Interview Coach only</option>
                  <option value="RESUME_BUILDER,INTERVIEW_COACH">
                    Both (Resume + Interview Bundle)
                  </option>
                </select>
              </label>
              <label className="block space-y-1 text-xs font-medium text-[var(--ui-text-muted)]">
                <span>Status</span>
                <select
                  className={SELECT_CLS}
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  <option value="active">Active (Visible)</option>
                  <option value="archived">Archived (Hidden)</option>
                </select>
              </label>
            </div>
          </div>

          {/* 2. Pricing & Monthly Quotas */}
          <div className="grid gap-6 border-t border-[var(--ui-border)] pt-5 lg:grid-cols-2">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ui-text-subtle)]">
                2. Monthly Pricing (INR)
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-xs font-medium text-[var(--ui-text-muted)]">
                  <span>Regular Price (₹ / month)</span>
                  <Input
                    type="number"
                    min={0}
                    placeholder="e.g. 100"
                    value={form.price_inr}
                    onChange={(e) => setForm({ ...form, price_inr: Number(e.target.value) })}
                  />
                </label>
                <label className="block space-y-1 text-xs font-medium text-[var(--ui-text-muted)]">
                  <span>Promo Price (₹, optional)</span>
                  <Input
                    type="number"
                    min={0}
                    placeholder="Leave blank if no promo"
                    value={form.promo_price_inr}
                    onChange={(e) => setForm({ ...form, promo_price_inr: e.target.value })}
                  />
                </label>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ui-text-subtle)]">
                3. Monthly Usage Quotas (Blank = Unlimited ∞)
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-xs font-medium text-[var(--ui-text-muted)]">
                  <span>Resumes / month</span>
                  <Input
                    type="number"
                    min={0}
                    placeholder="∞ Unlimited"
                    value={form.resume_limit}
                    onChange={(e) => setForm({ ...form, resume_limit: e.target.value })}
                  />
                </label>
                <label className="block space-y-1 text-xs font-medium text-[var(--ui-text-muted)]">
                  <span>Interview Minutes / month</span>
                  <Input
                    type="number"
                    min={0}
                    placeholder="∞ Unlimited"
                    value={form.interview_minutes}
                    onChange={(e) => setForm({ ...form, interview_minutes: e.target.value })}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* 4. Free Trial Configuration */}
          <div className="space-y-3 border-t border-[var(--ui-border)] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ui-text-subtle)]">
                4. Free Trial Settings
              </p>
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--ui-text)]">
                <input
                  type="checkbox"
                  checked={form.trial_enabled}
                  onChange={(e) => setForm({ ...form, trial_enabled: e.target.checked })}
                  className="h-4 w-4 rounded border-[var(--ui-border-strong)]"
                />
                Enable Free Trial for this plan
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block space-y-1 text-xs font-medium text-[var(--ui-text-muted)]">
                <span>Trial Duration (Days)</span>
                <Input
                  type="number"
                  min={0}
                  disabled={!form.trial_enabled}
                  placeholder="e.g. 7"
                  value={form.trial_days}
                  onChange={(e) => setForm({ ...form, trial_days: Number(e.target.value) })}
                />
              </label>
              <label className="block space-y-1 text-xs font-medium text-[var(--ui-text-muted)]">
                <span>Trial Resumes Limit</span>
                <Input
                  type="number"
                  min={0}
                  disabled={!form.trial_enabled}
                  placeholder="e.g. 3"
                  value={form.trial_resume_limit}
                  onChange={(e) => setForm({ ...form, trial_resume_limit: e.target.value })}
                />
              </label>
              <label className="block space-y-1 text-xs font-medium text-[var(--ui-text-muted)]">
                <span>Trial Interview Minutes</span>
                <Input
                  type="number"
                  min={0}
                  disabled={!form.trial_enabled}
                  placeholder="e.g. 15"
                  value={form.trial_interview_minutes}
                  onChange={(e) =>
                    setForm({ ...form, trial_interview_minutes: e.target.value })
                  }
                />
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-[var(--ui-border)] pt-4">
            <Button type="submit" loading={busy}>
              {editing ? "Update plan" : "Create plan"}
            </Button>
            {editing ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setEditing(null);
                  setForm({ ...EMPTY });
                }}
              >
                Cancel
              </Button>
            ) : null}
          </div>
        </form>
      </Card>

      <Card>
        <CardHeader
          title="Configured plans"
          description="Click Edit to load any plan into the structured editor above."
        />
        {loading ? (
          <SkeletonTable rows={3} />
        ) : error ? (
          <ErrorState description={error} onRetry={reload} />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="border-b border-[var(--ui-border)] text-left text-xs uppercase text-[var(--ui-text-subtle)]">
                <tr>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Products</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Resumes / mo</th>
                  <th className="px-4 py-3">Minutes / mo</th>
                  <th className="px-4 py-3">Free Trial</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ui-border)]">
                {(data?.items ?? []).map((plan) => (
                  <tr key={plan.id} className="hover:bg-[var(--ui-surface-muted)]/50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-[var(--ui-text)]">{plan.name}</p>
                      <p className="font-mono text-xs text-[var(--ui-text-subtle)]">{plan.slug}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--ui-text-muted)]">
                      {plan.products.join(", ") || "—"}
                    </td>
                    <td className="px-4 py-3 text-[var(--ui-text)]">
                      <span className="font-medium">
                        {inr(plan.promo_price_inr ?? plan.price_inr)}
                      </span>
                      {plan.promo_price_inr !== null ? (
                        <span className="ml-1.5 text-xs line-through text-[var(--ui-text-subtle)]">
                          {inr(plan.price_inr)}
                        </span>
                      ) : null}
                      <span className="block text-xs text-[var(--ui-text-subtle)]">
                        /{plan.billing_period}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[var(--ui-text)]">{plan.resume_limit ?? "∞"}</td>
                    <td className="px-4 py-3 text-[var(--ui-text)]">
                      {plan.interview_minutes ?? "∞"}
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--ui-text-muted)]">
                      {plan.trial_enabled
                        ? `${plan.trial_days}d (${plan.trial_resume_limit ?? "∞"} res, ${plan.trial_interview_minutes ?? "∞"} min)`
                        : "Disabled"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={plan.status === "active" ? "success" : "neutral"}>
                        {plan.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => edit(plan)}
                        className="mr-3 text-xs font-medium text-[var(--ui-brand)] hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void archive(plan)}
                        className="text-xs font-medium text-[var(--ui-danger)] hover:underline"
                      >
                        Archive
                      </button>
                    </td>
                  </tr>
                ))}
                {data?.items.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-6 text-center text-[var(--ui-text-subtle)]">
                      No plans yet. Create the first one above.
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
