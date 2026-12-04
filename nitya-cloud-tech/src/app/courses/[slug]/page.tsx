import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Clock, GraduationCap, Video } from "lucide-react";

import Footer from "@/Components/Footer";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";
export const dynamic = "force-dynamic";

type Item = { title?: string; topics?: string[] } | string;
type Course = {
  slug: string;
  title: string;
  short_description: string | null;
  description?: string | null;
  overview?: string | null;
  type: string;
  duration: string | null;
  level: string | null;
  price: number;
  discounted_price: number | null;
  charge_price: number;
  curriculum?: Item[];
  outcomes?: string[];
  highlights?: string[];
};

const inr = (v: number) => `₹${Number(v).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const titleOf = (i: Item) => (typeof i === "string" ? i : i.title ?? "Module");
const topicsOf = (i: Item) => (typeof i === "string" ? [] : i.topics ?? []);

async function load(slug: string, type: string): Promise<Course | null> {
  try {
    const r = await fetch(
      `${BACKEND_URL}/api/v1/public/courses/${encodeURIComponent(slug)}?type=${encodeURIComponent(type)}`,
      { cache: "no-store", signal: AbortSignal.timeout(6000) },
    );
    if (!r.ok) return null;
    const body = (await r.json()) as Course | { item?: Course };
    return "item" in body && body.item ? body.item : (body as Course);
  } catch {
    return null;
  }
}

export default async function CoursePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ type?: string }>;
}) {
  const { slug } = await params;
  const { type } = await searchParams;
  const course = await load(slug, type ?? "live");
  if (!course) notFound();

  const curriculum = course.curriculum ?? [];
  const learn = course.outcomes ?? course.highlights ?? [];
  const discounted = course.discounted_price !== null && course.discounted_price < course.price;

  return (
    <div className="marketing-surface bg-[#f5f9ff] px-6 py-10 dark:bg-[#0b1220] lg:py-14">
      <div className="mx-auto max-w-5xl">
        <nav aria-label="Breadcrumb" className="text-xs text-slate-500 dark:text-slate-400">
          <Link href="/" className="hover:text-blue-800 dark:hover:text-blue-300">
            Home
          </Link>
          <span aria-hidden="true"> / </span>
          <Link href="/courses" className="hover:text-blue-800 dark:hover:text-blue-300">
            Training Programs
          </Link>
          <span aria-hidden="true"> / </span>
          <span className="text-slate-700 dark:text-slate-200">{course.title}</span>
        </nav>

        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 md:text-4xl">
          {course.title}
        </h1>
        {course.short_description ? (
          <p className="mt-3 max-w-3xl text-base leading-7 text-slate-600 dark:text-slate-300">
            {course.short_description}
          </p>
        ) : null}

        <ul className="mt-4 flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-300">
          {course.duration ? (
            <li className="flex items-center gap-1.5">
              <Clock size={14} />
              {course.duration}
            </li>
          ) : null}
          {course.level ? (
            <li className="flex items-center gap-1.5">
              <GraduationCap size={14} />
              {course.level}
            </li>
          ) : null}
          <li className="flex items-center gap-1.5">
            <Video size={14} />
            {course.type === "live" ? "Instructor-led online" : "Recorded lessons"}
          </li>
        </ul>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
          <div className="space-y-6">
            {course.description || course.overview ? (
              <p className="whitespace-pre-wrap text-sm leading-7 text-slate-600 dark:text-slate-300">
                {course.description ?? course.overview}
              </p>
            ) : null}

            {learn.length > 0 ? (
              <ul className="grid gap-2 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2">
                {learn.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-700"
                    />
                    {item}
                  </li>
                ))}
              </ul>
            ) : null}

            <section>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                Program structure
              </h2>
              {curriculum.length === 0 ? (
                <p className="mt-2 rounded-xl border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                  The module breakdown is shared by the mentor at enrolment — curriculum is never
                  invented on this page.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {curriculum.map((item, index) => (
                    <details
                      key={`${titleOf(item)}-${index}`}
                      open={index === 0}
                      className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <summary className="cursor-pointer text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Module {index + 1} — {titleOf(item)}
                      </summary>
                      {topicsOf(item).length > 0 ? (
                        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
                          {topicsOf(item).map((topic) => (
                            <li key={topic}>{topic}</li>
                          ))}
                        </ol>
                      ) : null}
                    </details>
                  ))}
                </div>
              )}
            </section>
          </div>

          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Program fee
              </p>
              <p className="mt-1 text-3xl font-semibold text-slate-900 dark:text-slate-50">
                {inr(course.charge_price)}
              </p>
              {discounted ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  <s>{inr(course.price)}</s> launch price
                </p>
              ) : null}
              <Link
                href={`/signup?course=${encodeURIComponent(course.slug)}`}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-800"
              >
                Enrol now <ArrowRight size={15} />
              </Link>
              <Link
                href={`/login?next=${encodeURIComponent("/dashboard")}`}
                className="mt-3 block text-center text-xs font-medium text-blue-800 hover:underline dark:text-blue-300"
              >
                Already enrolled? Sign in
              </Link>
              <p className="mt-3 border-t border-slate-100 pt-3 text-[11px] leading-5 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Fees come from the course database. Access is granted only after server-side payment
                verification.
              </p>
            </div>
          </aside>
        </div>
      </div>

      <Footer />
    </div>
  );
}

