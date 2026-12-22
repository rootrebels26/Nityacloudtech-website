import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock, FileText, GraduationCap, Video } from "lucide-react";

import Footer from "@/Components/Footer";
import CourseEnrollAction from "./CourseEnrollAction";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";
export const dynamic = "force-dynamic";

type Item = { title?: string; phase?: string; topics?: string[] } | string;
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
  has_syllabus?: boolean;
  curriculum?: Item[];
  outcomes?: string[];
  highlights?: string[];
};

const inr = (v: number) => `₹${Number(v).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const titleOf = (i: Item) => (typeof i === "string" ? i : i.title ?? i.phase ?? "Module");
const topicsOf = (i: Item) => (typeof i === "string" ? [] : i.topics ?? []);

async function load(slug: string, type: string): Promise<Course | null> {
  let cleanSlug = slug;
  try {
    cleanSlug = decodeURIComponent(slug);
  } catch {
    // keep raw slug if malformed
  }
  try {
    const r = await fetch(
      `${BACKEND_URL}/api/v1/public/courses/${encodeURIComponent(cleanSlug)}?type=${encodeURIComponent(type)}`,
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
    <div className="min-h-screen bg-[#FAF8FF] text-[#111111]">
      <main className="mx-auto max-w-5xl px-6 pt-10 pb-20 lg:pt-14 lg:pb-24">
        <nav aria-label="Breadcrumb" className="text-xs text-[#4A4A5A]">
          <Link href="/" className="font-semibold hover:text-[#6D28D9]">
            Home
          </Link>
          <span aria-hidden="true"> / </span>
          <Link href="/courses" className="font-semibold hover:text-[#6D28D9]">
            Training Programs
          </Link>
          <span aria-hidden="true"> / </span>
          <span className="font-semibold text-[#111111]">{course.title}</span>
        </nav>

        <h1 className="font-jakarta mt-4 text-3xl font-extrabold tracking-tight text-[#111111] md:text-4xl">
          {course.title}
        </h1>
        {course.short_description ? (
          <p className="mt-3 max-w-3xl text-base leading-7 text-[#4A4A5A]">
            {course.short_description}
          </p>
        ) : null}

        <ul className="mt-4 flex flex-wrap gap-4 text-xs font-medium text-[#4A4A5A]">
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
            Hands-on curriculum &amp; projects
          </li>
        </ul>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
          <div className="space-y-6">
            {course.description || course.overview ? (
              <p className="whitespace-pre-wrap text-sm leading-7 text-[#4A4A5A]">
                {course.description ?? course.overview}
              </p>
            ) : null}

            {learn.length > 0 ? (
              <ul className="y2k-card grid gap-2 p-5 sm:grid-cols-2">
                {learn.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-sm text-[#4A4A5A]"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-2 w-2 shrink-0 rounded-full border border-[#111111] bg-[#7CFF00]"
                    />
                    {item}
                  </li>
                ))}
              </ul>
            ) : null}

            <section>
              <h2 className="font-jakarta text-lg font-extrabold text-[#111111]">
                Program structure
              </h2>
              {curriculum.length === 0 ? (
                <p className="y2k-card mt-2 p-4 text-sm text-[#4A4A5A]">
                  The module breakdown is shared by the mentor at enrolment — curriculum is never
                  invented on this page.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {curriculum.map((item, index) => (
                    <details
                      key={`${titleOf(item)}-${index}`}
                      open={index === 0}
                      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <summary className="cursor-pointer font-jakarta text-sm font-bold text-[#111111]">
                        Module {index + 1} — {titleOf(item)}
                      </summary>
                      {topicsOf(item).length > 0 ? (
                        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-[#4A4A5A]">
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
            <div className="rounded-2xl border border-indigo-200/80 bg-[#F5F3FF] p-6 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Program fee
              </p>
              <p className="font-jakarta mt-1 text-3xl font-extrabold text-[#111111]">
                {inr(course.charge_price)}
              </p>
              {discounted ? (
                <p className="text-xs text-slate-500">
                  <s>{inr(course.price)}</s> launch price
                </p>
              ) : null}
              <CourseEnrollAction courseSlug={course.slug} courseType={course.type} />
              {course.has_syllabus ? (
                <a
                  href={`/api/public/courses/${encodeURIComponent(course.slug)}/syllabus?type=${encodeURIComponent(course.type)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50"
                >
                  <FileText size={16} /> View Syllabus PDF
                </a>
              ) : null}
              <p className="mt-4 border-t border-indigo-200/70 pt-3 text-[11px] leading-5 text-slate-500">
                Fees come from the course database. Access is granted only after server-side payment
                verification.
              </p>
            </div>
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  );
}

