"use client";

import { useState } from "react";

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

const field =
  "w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400";

export default function AdminPlansPage() {
  const { data, error, loading, reload } = useAdminApi<{ items: Plan[] }>("plans");
  const [form, setForm] = useState({ ...EMPTY });
  const [editing, setEditing] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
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
    products: form.products.split(",").map((p) => p.trim()).filter(Boolean),
    status: form.status,
  });

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    const result = editing
      ? await adminRequest(`plans/${editing}`, "PATCH", payload())
      : await adminRequest("plans", "POST", payload());
    setBusy(false);
    if (!result.ok) {
      setMessage(result.message || "Could not save the plan.");
      return;
    }
    setMessage(editing ? "Plan updated." : "Plan created.");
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
      products: plan.products.join(","),
      status: plan.status,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const archive = async (plan: Plan) => {
    if (!confirm(`Archive "${plan.name}"? Existing subscribers keep their access.`)) return;
    const result = await adminRequest(`plans/${plan.id}/archive`, "POST");
    if (!result.ok) setMessage(result.message || "Could not archive the plan.");
    await reload();
  };

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-white">Plans &amp; pricing</h1>
        <p className="mt-1 text-sm text-slate-400">
          Every price and quota on the website is read from here — nothing is hardcoded.
        </p>
      </header>

      <form onSubmit={save} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="mb-4 text-sm font-semibold text-white">
          {editing ? "Edit plan" : "Create plan"}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <input className={field} placeholder="slug" value={form.slug}
            onChange={(e) => setForm({ ...form, slug: e.target.value })} required />
          <input className={field} placeholder="Plan name" value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <input className={field} type="number" min={0} placeholder="Price ₹" value={form.price_inr}
            onChange={(e) => setForm({ ...form, price_inr: Number(e.target.value) })} />
          <input className={field} type="number" min={0} placeholder="Promo ₹"
            value={form.promo_price_inr}
            onChange={(e) => setForm({ ...form, promo_price_inr: e.target.value })} />
          <input className={field} type="number" min={0} placeholder="Resumes / month"
            value={form.resume_limit}
            onChange={(e) => setForm({ ...form, resume_limit: e.target.value })} />
          <input className={field} type="number" min={0} placeholder="Minutes / month"
            value={form.interview_minutes}
            onChange={(e) => setForm({ ...form, interview_minutes: e.target.value })} />
          <input className={field} placeholder="Products (comma separated)" value={form.products}
            onChange={(e) => setForm({ ...form, products: e.target.value })} />
          <select className={field} value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="active">active</option>
            <option value="archived">archived</option>
          </select>
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input type="checkbox" checked={form.trial_enabled}
              onChange={(e) => setForm({ ...form, trial_enabled: e.target.checked })} />
            Free trial
          </label>
          <input className={field} type="number" min={0} placeholder="Trial days"
            value={form.trial_days}
            onChange={(e) => setForm({ ...form, trial_days: Number(e.target.value) })} />
          <input className={field} type="number" min={0} placeholder="Trial resumes"
            value={form.trial_resume_limit}
            onChange={(e) => setForm({ ...form, trial_resume_limit: e.target.value })} />
          <input className={field} type="number" min={0} placeholder="Trial minutes"
            value={form.trial_interview_minutes}
            onChange={(e) => setForm({ ...form, trial_interview_minutes: e.target.value })} />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy}
            className="rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
            {busy ? "Saving…" : editing ? "Update plan" : "Create plan"}
          </button>
          {editing ? (
            <button type="button" onClick={() => { setEditing(null); setForm({ ...EMPTY }); }}
              className="rounded-xl border border-white/10 px-4 py-2 text-sm text-slate-300">
              Cancel
            </button>
          ) : null}
          {message ? <span className="text-sm text-cyan-300">{message}</span> : null}
        </div>
      </form>

      {loading ? <p className="text-sm text-slate-400">Loading plans…</p> : null}
      {error ? <p className="text-sm text-red-400">{error}</p> : null}

      {data ? (
        <div className="overflow-x-auto rounded-2xl border border-white/10">
          <table className="min-w-full text-sm">
            <thead className="bg-white/[0.04] text-left text-xs uppercase text-slate-400">
              <tr>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Resumes</th>
                <th className="px-4 py-3">Minutes</th>
                <th className="px-4 py-3">Trial</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {data.items.map((plan) => (
                <tr key={plan.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <p className="font-medium text-white">{plan.name}</p>
                    <p className="text-xs text-slate-500">{plan.slug}</p>
                  </td>
                  <td className="px-4 py-3 text-white">
                    {inr(plan.promo_price_inr ?? plan.price_inr)}
                    <span className="block text-xs text-slate-500">/{plan.billing_period}</span>
                  </td>
                  <td className="px-4 py-3">{plan.resume_limit ?? "∞"}</td>
                  <td className="px-4 py-3">{plan.interview_minutes ?? "∞"}</td>
                  <td className="px-4 py-3">
                    {plan.trial_enabled ? `${plan.trial_days} days` : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={plan.status === "active" ? "text-emerald-400" : "text-slate-500"}
                    >
                      {plan.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => edit(plan)}
                      className="mr-3 text-cyan-300 hover:underline">Edit</button>
                    <button onClick={() => archive(plan)}
                      className="text-slate-400 hover:text-red-400">Archive</button>
                  </td>
                </tr>
              ))}
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                    No plans yet. Create the first one above.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}