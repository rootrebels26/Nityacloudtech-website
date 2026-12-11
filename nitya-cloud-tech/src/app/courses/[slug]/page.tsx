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
    <div className="bg-[#FAF8FF] px-6 py-10 text-[#111111] y2k-artboard-grid lg:py-14">
      <div className="mx-auto max-w-5xl">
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
            {course.type === "live" ? "Instructor-led online" : "Recorded lessons"}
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
                      className="rounded-xl border-[1.5px] border-[#111111] bg-white p-4 shadow-[3px_3px_0_#C9B3FF]"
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
            <div className="y2k-card-lavender p-5">
              <p className="font-y2k-mono text-xs font-bold uppercase tracking-wide text-[#4A4A5A]">
                Program fee
              </p>
              <p className="font-jakarta mt-1 text-3xl font-extrabold text-[#111111]">
                {inr(course.charge_price)}
              </p>
              {discounted ? (
                <p className="text-xs text-[#4A4A5A]">
                  <s>{inr(course.price)}</s> launch price
                </p>
              ) : null}
              <Link
                href={`/signup?course=${encodeURIComponent(course.slug)}`}
                className="y2k-btn-accent mt-5 inline-flex w-full items-center justify-center gap-2 px-5 py-3 text-sm"
              >
                Enrol now <ArrowRight size={15} />
              </Link>
              <Link
                href={`/login?next=${encodeURIComponent("/dashboard")}`}
                className="mt-3 block text-center text-xs font-bold text-[#6D28D9] hover:underline"
              >
                Already enrolled? Sign in
              </Link>
              <p className="mt-3 border-t border-[#111111]/15 pt-3 text-[11px] leading-5 text-[#4A4A5A]">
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

