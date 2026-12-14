import Link from "next/link";
import Footer from "@/Components/Footer";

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

export const revalidate = 120; // cached pricing HTML; admin edits appear within ~2 min

/**
 * Pricing comes from the database (admin-editable), never from this file.
 * If the API is unreachable the page still renders with an honest message
 * instead of stale or invented prices.
 */
async function loadPlans(): Promise<{ plans: Plan[]; error: string | null }> {
  try {
    const response = await fetch(`${BACKEND_URL}/api/v1/public/plans`, {
      next: { revalidate: 120 },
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
    <div className="bg-[#FAF8FF] text-[#111111] y2k-artboard-grid">
      <main className="mx-auto w-full max-w-6xl px-5 py-16">
        <header className="text-center">
          <p className="font-y2k-mono inline-block rounded-full border border-[#111111] bg-[#7CFF00] px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] text-[#111111]">
            Training &amp; Membership Plans
          </p>
          <h1 className="font-jakarta mt-4 text-3xl font-extrabold text-[#111111] sm:text-5xl">
            Platform Access &amp; Student Plans
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-[#4A4A5A]">
            Every plan is configured by the platform administrator and shown here directly from the
            database.
          </p>
        </header>

        {error ? (
          <div className="y2k-card mt-10 border-[#D97706] bg-[#FEF3C7] p-5 text-sm text-[#111111]">
            {error} Please try again in a moment — no payment can be started while
            pricing is unavailable.
          </div>
        ) : null}

        {!error && plans.length === 0 ? (
          <div className="y2k-card mt-10 p-6 text-center text-sm text-[#4A4A5A]">
            No plans are active right now. Browse{" "}
            <Link href="/programs/live" className="font-bold text-[#6D28D9] underline">
              live training cohorts
            </Link>{" "}
            or{" "}
            <Link href="/contact" className="font-bold text-[#6D28D9] underline">
              contact our team
            </Link>
            .
          </div>
        ) : null}

        <section className="mt-10 grid gap-6 md:grid-cols-3">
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
                className="y2k-card flex flex-col p-6"
              >
                <h2 className="font-jakarta text-lg font-extrabold text-[#111111]">{plan.name}</h2>
                {plan.description ? (
                  <p className="mt-2 text-sm text-[#4A4A5A]">{plan.description}</p>
                ) : null}

                <div className="mt-4 flex items-end gap-2">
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

                {limits.length > 0 ? (
                  <ul className="mt-4 space-y-1 text-sm text-[#111111]">
                    {limits.map((line) => (
                      <li key={line}>• {line}</li>
                    ))}
                  </ul>
                ) : null}

                {plan.features.length > 0 ? (
                  <ul className="mt-3 space-y-1 text-sm text-[#4A4A5A]">
                    {plan.features.map((feature) => (
                      <li key={feature}>✓ {feature}</li>
                    ))}
                  </ul>
                ) : null}

                {plan.trial.enabled ? (
                  <p className="mt-4 rounded-xl border border-[#111111] bg-[#F3ECFF] p-3 text-xs font-semibold text-[#111111]">
                    {plan.trial.days}-day trial included
                    {plan.trial.resumes ? ` · ${plan.trial.resumes} resumes` : ""}
                    {plan.trial.interview_minutes
                      ? ` · ${plan.trial.interview_minutes} interview minutes`
                      : ""}
                  </p>
                ) : null}

                <Link
                  href={`/login?next=${encodeURIComponent(`/dashboard?plan=${plan.slug}`)}`}
                  className="y2k-btn-accent mt-6 inline-block px-4 py-2.5 text-center text-sm"
                >
                  Choose {plan.name}
                </Link>
              </article>
            );
          })}
        </section>

        <p className="mt-10 text-center text-xs text-[#4A4A5A]">
          Payments are processed by Razorpay. A plan is activated only after the
          signature is verified on the server.
        </p>
      </main>
      <Footer />
    </div>
  );
}

