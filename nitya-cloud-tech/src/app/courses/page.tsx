import Link from "next/link";

import Footer from "@/Components/Footer";
import CourseExplorer, { type PublicCourse } from "./course-explorer";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

export const metadata = {
  title: "Training Programs",
  description:
    "Explore Nitya CloudTech training programs in data engineering, analytics, cloud, AI and application development.",
};

export const dynamic = "force-dynamic";

async function loadCourses(): Promise<{ items: PublicCourse[]; error: boolean }> {
  try {
    const response = await fetch(`${BACKEND_URL}/api/v1/public/courses`, {
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return { items: [], error: true };
    const body = (await response.json()) as { items?: PublicCourse[] };
    return { items: body.items ?? [], error: false };
  } catch {
    return { items: [], error: true };
  }
}

export default async function CoursesPage() {
  const { items, error } = await loadCourses();

  return (
    <div className="marketing-surface bg-[#f5f9ff] dark:bg-[#0b1220]">
      <section className="border-b border-slate-200/70 px-6 py-12 dark:border-slate-800 lg:py-16">
        <div className="mx-auto max-w-7xl">
          <nav aria-label="Breadcrumb" className="text-xs text-slate-500 dark:text-slate-400">
            <Link href="/" className="hover:text-blue-800 dark:hover:text-blue-300">
              Home
            </Link>
            <span aria-hidden="true"> / </span>
            <span className="text-slate-700 dark:text-slate-200">Training Programs</span>
          </nav>

          <h1 className="surface-heading mt-4 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 md:text-4xl">
            Training programs built around real projects
          </h1>
          <p className="surface-muted mt-3 max-w-2xl text-base leading-7 text-slate-600 dark:text-slate-300">
            Mentor-led live cohorts and self-paced recorded programs. Browse the catalogue without
            an account — enrolment needs a student login so we can grant the right access.
          </p>
        </div>
      </section>

      <section className="px-6 py-10 lg:py-14">
        <div className="mx-auto max-w-7xl">
          {error ? (
            <div
              role="alert"
              className="rounded-2xl border border-amber-300/60 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
            >
              The program catalogue is temporarily unavailable. Please try again in a moment, or{" "}
              <Link href="/contact" className="underline">
                contact the team
              </Link>
              .
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                No programs are published right now
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                New cohorts are added regularly — talk to the team about the next intake.
              </p>
            </div>
          ) : (
            <CourseExplorer courses={items} />
          )}
        </div>
      </section>

      <Footer />
    </div>
  );
}
