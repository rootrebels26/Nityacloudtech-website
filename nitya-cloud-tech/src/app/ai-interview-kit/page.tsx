import Link from "next/link";
import Footer from "@/Components/Footer";
import KitPlansBrowser, { type KitPlan } from "./KitPlansBrowser";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

export const dynamic = "force-dynamic";

async function loadPlans(): Promise<{ plans: KitPlan[]; error: string | null }> {
  try {
    const res = await fetch(`${BACKEND_URL}/api/v1/public/plans`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      return { plans: [], error: "Plans are temporarily unavailable." };
    }
    const body = (await res.json()) as { items?: KitPlan[] };
    return { plans: body.items ?? [], error: null };
  } catch {
    return { plans: [], error: "Plans are temporarily unavailable." };
  }
}

export default async function AIInterviewKitPage() {
  const { plans, error } = await loadPlans();

  return (
    <div className="bg-[#FAF8FF] text-[#111111] y2k-artboard-grid">
      <main className="mx-auto w-full max-w-6xl px-5 py-16">
        <header className="text-center">
          <p className="font-y2k-mono inline-block rounded-full border border-[#111111] bg-[#7CFF00] px-3.5 py-1 text-xs font-bold uppercase tracking-[0.18em] text-[#111111]">
            AI Interview Kit
          </p>
          <h1 className="font-jakarta mt-4 text-3xl font-extrabold text-[#111111] sm:text-5xl">
            Choose Your AI Career Plan
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-[#4A4A5A]">
            Pick an AI Interview, AI Resume, or Combo plan. All plans, prices, and quotas sync live from the platform admin panel.
          </p>
        </header>

        {error ? (
          <div className="y2k-card mt-10 border-[#D97706] bg-[#FEF3C7] p-5 text-sm text-[#111111]">
            {error} Please try again in a moment.
          </div>
        ) : null}

        {!error && plans.length === 0 ? (
          <div className="y2k-card mt-10 p-6 text-center text-sm text-[#4A4A5A]">
            No plans are active right now. Browse{" "}
            <Link href="/courses" className="font-bold text-[#6D28D9] underline">
              all courses
            </Link>{" "}
            or{" "}
            <Link href="/contact" className="font-bold text-[#6D28D9] underline">
              contact support
            </Link>
            .
          </div>
        ) : null}

        {!error && plans.length > 0 ? <KitPlansBrowser plans={plans} /> : null}
      </main>
      <Footer />
    </div>
  );
}
