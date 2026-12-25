"use client";

import { useMemo, useState } from "react";
import PlanActionButton from "./PlanActionButton";

export type KitPlan = {
  slug: string;
  name: string;
  description: string | null;
  price: number;
  promo_price: number | null;
  effective_price: number;
  currency: string;
  billing_period: string;
  validity_days: number;
  products: string[];
  limits: {
    resumes: number | null;
    interview_minutes: number | null;
    daily_interview_minutes: number | null;
  };
  trial: {
    enabled: boolean;
    days: number;
    resumes: number | null;
    interview_minutes: number | null;
  };
  features: string[];
  sort_order: number;
};

type FilterTab = "all" | "interview" | "resume" | "combo";

function classifyPlan(products: string[]): "interview" | "resume" | "combo" {
  const set = new Set(products.map((p) => p.toUpperCase()));
  const hasResume = set.has("RESUME_BUILDER");
  const hasInterview = set.has("INTERVIEW_COACH");
  if (set.has("COMBO") || (hasResume && hasInterview)) return "combo";
  if (hasInterview) return "interview";
  return "resume";
}

function inr(value: number): string {
  return `₹${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

export default function KitPlansBrowser({ plans }: { plans: KitPlan[] }) {
  const [filter, setFilter] = useState<FilterTab>("all");

  const filtered = useMemo(() => {
    if (filter === "all") return plans;
    return plans.filter((p) => classifyPlan(p.products) === filter);
  }, [plans, filter]);

  const counts = useMemo(() => {
    let interview = 0;
    let resume = 0;
    let combo = 0;
    for (const p of plans) {
      const k = classifyPlan(p.products);
      if (k === "combo") combo += 1;
      else if (k === "interview") interview += 1;
      else resume += 1;
    }
    return { all: plans.length, interview, resume, combo };
  }, [plans]);

  const gridCols =
    filtered.length === 1
      ? "max-w-md mx-auto grid-cols-1"
      : filtered.length === 2
        ? "md:grid-cols-2"
        : "md:grid-cols-2 lg:grid-cols-3";

  return (
    <div className="mt-8 space-y-8">
      {plans.length > 1 && (
        <div className="flex flex-wrap justify-center gap-2">
          {(
            [
              { id: "all", label: `All Plans (${counts.all})` },
              ...(counts.interview > 0 ? [{ id: "interview", label: `AI Interview (${counts.interview})` }] : []),
              ...(counts.resume > 0 ? [{ id: "resume", label: `AI Resume (${counts.resume})` }] : []),
              ...(counts.combo > 0 ? [{ id: "combo", label: `Combo Bundle (${counts.combo})` }] : []),
            ] as { id: FilterTab; label: string }[]
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-[#4361EE] bg-[#4361EE] text-white shadow-sm"
                    : "border-[#E5E7EB] bg-white text-[#4A5568] hover:border-[#4361EE]/40 hover:bg-[#EEF2FF] hover:text-[#202658]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      <section className={`grid gap-6 ${gridCols}`}>
        {filtered.map((plan) => {
          const kind = classifyPlan(plan.products);
          const discounted = plan.promo_price !== null && plan.promo_price < plan.price;
          const badgeLabel =
            kind === "combo"
              ? "Combo Bundle"
              : kind === "interview"
                ? "AI Interview"
                : "AI Resume";

          return (
            <article
              key={plan.slug}
              className={`y2k-card flex flex-col justify-between p-7 ${
                kind === "combo" ? "ring-2 ring-[#6D28D9]" : ""
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-jakarta text-xl font-extrabold text-[#111111]">
                    {plan.name}
                  </h2>
                  <span
                    className={`shrink-0 rounded-full border border-[#E5E7EB] px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                      kind === "combo"
                        ? "bg-[#7CFF00] text-[#111111]"
                        : "bg-[#F3ECFF] text-[#111111]"
                    }`}
                  >
                    {badgeLabel}
                  </span>
                </div>

                {plan.description ? (
                  <p className="mt-2 text-sm text-[#4A4A5A]">{plan.description}</p>
                ) : null}

                <div className="mt-5 flex items-end gap-2">
                  <span className="font-jakarta text-3xl font-extrabold text-[#111111]">
                    {inr(plan.effective_price)}
                  </span>
                  <span className="pb-1 text-xs font-medium text-[#4A4A5A]">
                    / {plan.billing_period} · {plan.validity_days} days
                  </span>
                </div>
                {discounted ? (
                  <p className="text-xs text-[#4A4A5A]">
                    <s>{inr(plan.price)}</s> promotional price
                  </p>
                ) : null}

                {(plan.limits.resumes !== null || plan.limits.interview_minutes !== null) && (
                  <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-[#111111]">
                    {plan.limits.resumes !== null && (
                      <span className="rounded-lg border border-[#111111]/20 bg-[#FAF8FF] px-2.5 py-1">
                        {plan.limits.resumes} resume credits
                      </span>
                    )}
                    {plan.limits.interview_minutes !== null && (
                      <span className="rounded-lg border border-[#111111]/20 bg-[#FAF8FF] px-2.5 py-1">
                        {plan.limits.interview_minutes} interview mins
                      </span>
                    )}
                  </div>
                )}

                {plan.features.length > 0 ? (
                  <ul className="mt-4 space-y-2 text-sm text-[#1F2937]">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2">
                        <span className="font-bold text-[#16A34A]">✓</span>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {plan.trial.enabled ? (
                  <p className="mt-5 rounded-xl border border-[#111111] bg-[#F3ECFF] p-3 text-xs font-semibold text-[#111111]">
                    {plan.trial.days}-day trial included
                    {plan.trial.resumes ? ` · ${plan.trial.resumes} resumes` : ""}
                    {plan.trial.interview_minutes
                      ? ` · ${plan.trial.interview_minutes} interview minutes`
                      : ""}
                  </p>
                ) : null}
              </div>

              <PlanActionButton planSlug={plan.slug} planName={plan.name} />
            </article>
          );
        })}
      </section>
    </div>
  );
}
