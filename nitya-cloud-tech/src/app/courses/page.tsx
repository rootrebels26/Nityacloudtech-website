import Link from "next/link";

import Footer from "@/Components/Footer";
import CourseExplorer, { type PublicCourse } from "./course-explorer";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

export const metadata = {
  title: "Training Programs",
  description:
    "Explore Nitya CloudTech training programs in data engineering, analytics, cloud, AI and application development.",
};

export const revalidate = 120; // cached catalogue, refreshed every 2 min

async function loadCourses(): Promise<{ items: PublicCourse[]; error: boolean }> {
  try {
    const response = await fetch(`${BACKEND_URL}/api/v1/public/courses`, {
      next: { revalidate: 120 },
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return { items: [], error: true };
    const body = (await response.json()) as { items?: PublicCourse[] };
    return { items: body.items ?? [], error: false };
  } catch {
    return { items: [], error: true };
  }
}

export default async function CoursesPage({
  searchParams,
}: {
  searchParams?: Promise<{ type?: string }>;
}) {
  const [{ items, error }, resolvedParams] = await Promise.all([
    loadCourses(),
    searchParams ?? Promise.resolve({} as { type?: string }),
  ]);
  const rawType = (resolvedParams?.type || "all").toLowerCase();
  const initialType =
    rawType === "live" || rawType === "workshop" || rawType === "recorded"
      ? rawType
      : "all";

  return (
    <div className="bg-[#FAF8FF] text-[#111111] y2k-artboard-grid">
      <section className="border-b-2 border-[#111111] px-6 py-12 lg:py-16">
        <div className="mx-auto max-w-7xl">
          <nav aria-label="Breadcrumb" className="text-xs text-[#4A4A5A]">
            <Link href="/" className="font-semibold hover:text-[#6D28D9]">
              Home
            </Link>
            <span aria-hidden="true"> / </span>
            <span className="font-semibold text-[#111111]">Training Programs</span>
          </nav>

          <span className="font-y2k-mono mt-4 inline-block rounded-full border border-[#111111] bg-[#7CFF00] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[#111111]">
            Training Catalog
          </span>
          <h1 className="font-jakarta mt-3 text-3xl font-extrabold tracking-tight text-[#111111] md:text-5xl">
            Training programs built around real projects
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-[#4A4A5A]">
            Browse all Nitya CloudTech courses without an account — enrollment uses your student login so we grant the right access.
          </p>
        </div>
      </section>

      <section className="px-6 py-10 lg:py-14">
        <div className="mx-auto max-w-7xl">
          {error ? (
            <div
              role="alert"
              className="y2k-card border-[#D97706] bg-[#FEF3C7] p-5 text-sm text-[#111111]"
            >
              The program catalogue is temporarily unavailable. Please try again in a moment, or{" "}
              <Link href="/contact" className="font-bold underline">
                contact the team
              </Link>
              .
            </div>
          ) : items.length === 0 ? (
            <div className="y2k-card p-10 text-center">
              <p className="font-jakarta text-sm font-bold text-[#111111]">
                No programs are published right now
              </p>
              <p className="mt-1 text-xs text-[#4A4A5A]">
                New cohorts are added regularly — talk to the team about the next intake.
              </p>
            </div>
          ) : (
            <CourseExplorer courses={items} initialType={initialType} />
          )}
        </div>
      </section>

      <Footer />
    </div>
  );
}
