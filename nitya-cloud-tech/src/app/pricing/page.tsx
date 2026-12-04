import Link from "next/link";

type Plan = {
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

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

export const dynamic = "force-dynamic";

/**
 * Pricing comes from the database (admin-editable), never from this file.
 * If the API is unreachable the page still renders with an honest message
 * instead of stale or invented prices.
 */
async function loadPlans(): Promise<{ plans: Plan[]; error: string | null }> {
  try {
    const response = await fetch(`${BACKEND_URL}/api/v1/public/plans`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      return { plans: [], error: "Pricing is temporarily unavailable." };
    }
    const body = (await response.json()) as { items?: Plan[] };
    return { plans: body.items ?? [], error: null };
  } catch {
    return { plans: [], error: "Pricing is temporarily unavailable." };
  }
}

function inr(value: number): string {
  return `₹${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

function limitLine(label: string, value: number | null): string | null {
  if (value === null || value === undefined) return null;
  return `${value} ${label}`;
}

export default async function PricingPage() {
  const { plans, error } = await loadPlans();

  return (
    <main className="product-scope mx-auto w-full max-w-6xl px-5 py-16">
      <header className="text-center">
        <p className="text-xs uppercase tracking-[0.2em] text-cyan-300">Plans</p>
        <h1 className="mt-3 text-3xl font-bold text-white sm:text-4xl">
          Resume Builder &amp; Interview Coach
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-400">
          Every plan is monthly and can be cancelled anytime. Prices are set by the
          platform administrator and shown here straight from the database.
        </p>
      </header>

      {error ? (
        <div className="mt-10 rounded-2xl border border-amber-400/30 bg-amber-400/5 p-5 text-sm text-amber-200">
          {error} Please try again in a moment — no payment can be started while
          pricing is unavailable.
        </div>
      ) : null}

      {!error && plans.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-sm text-slate-400">
          No plans are active right now. Please check back shortly.
        </div>
      ) : null}

      <section className="mt-10 grid gap-5 md:grid-cols-3">
        {plans.map((plan) => {
          const discounted = plan.promo_price !== null && plan.promo_price < plan.price;
          const limits = [
            limitLine("resume generations", plan.limits.resumes),
            limitLine("interview minutes", plan.limits.interview_minutes),
            limitLine("interview minutes / day", plan.limits.daily_interview_minutes),
          ].filter((line): line is string => Boolean(line));

          return (
            <article
              key={plan.slug}
              className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.03] p-6"
            >
              <h2 className="text-lg font-semibold text-white">{plan.name}</h2>
              {plan.description ? (
                <p className="mt-2 text-sm text-slate-400">{plan.description}</p>
              ) : null}

              <div className="mt-4 flex items-end gap-2">
                <span className="text-3xl font-bold text-white">
                  {inr(plan.effective_price)}
                </span>
                <span className="pb-1 text-xs text-slate-500">
                  / {plan.billing_period} · {plan.validity_days} days
                </span>
              </div>
              {discounted ? (
                <p className="text-xs text-slate-500">
                  <s>{inr(plan.price)}</s> promotional price
                </p>
              ) : null}

              {limits.length > 0 ? (
                <ul className="mt-4 space-y-1 text-sm text-slate-300">
                  {limits.map((line) => (
                    <li key={line}>• {line}</li>
                  ))}
                </ul>
              ) : null}

              {plan.features.length > 0 ? (
                <ul className="mt-3 space-y-1 text-sm text-slate-400">
                  {plan.features.map((feature) => (
                    <li key={feature}>✓ {feature}</li>
                  ))}
                </ul>
              ) : null}

              {plan.trial.enabled ? (
                <p className="mt-4 rounded-xl border border-cyan-400/30 bg-cyan-400/5 p-3 text-xs text-cyan-200">
                  {plan.trial.days}-day trial included
                  {plan.trial.resumes ? ` · ${plan.trial.resumes} resumes` : ""}
                  {plan.trial.interview_minutes
                    ? ` · ${plan.trial.interview_minutes} interview minutes`
                    : ""}
                </p>
              ) : null}

              <Link
                href={`/login?next=${encodeURIComponent(`/dashboard?plan=${plan.slug}`)}`}
                className="mt-6 inline-block rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-center text-sm font-semibold text-white"
              >
                Choose {plan.name}
              </Link>
            </article>
          );
        })}
      </section>

      <p className="mt-10 text-center text-xs text-slate-500">
        Payments are processed by Razorpay. A plan is activated only after the
        signature is verified on the server.
      </p>
    </main>
  );
}

