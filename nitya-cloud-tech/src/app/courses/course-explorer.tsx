"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Clock, GraduationCap, Search, Video } from "lucide-react";

export type PublicCourse = {
  slug: string;
  title: string;
  short_description: string | null;
  type: string;
  duration: string | null;
  level: string | null;
  instructor: string | null;
  price: number;
  discounted_price: number | null;
  charge_price: number;
  thumbnail: string | null;
  enrollment_open: boolean;
};

const inr = (value: number) =>
  `₹${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

type Sort = "recommended" | "price_low" | "price_high" | "title";

const field =
  "h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";

export default function CourseExplorer({ courses }: { courses: PublicCourse[] }) {
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"all" | "live" | "recorded">("all");
  const [level, setLevel] = useState("all");
  const [sort, setSort] = useState<Sort>("recommended");
  const [visible, setVisible] = useState(9);

  const levels = useMemo(
    () => Array.from(new Set(courses.map((course) => course.level).filter(Boolean))) as string[],
    [courses],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const rows = courses.filter((course) => {
      if (mode !== "all" && course.type !== mode) return false;
      if (level !== "all" && course.level !== level) return false;
      if (!needle) return true;
      return `${course.title} ${course.short_description ?? ""} ${course.level ?? ""}`
        .toLowerCase()
        .includes(needle);
    });

    const sorted = [...rows];
    if (sort === "price_low") sorted.sort((a, b) => a.charge_price - b.charge_price);
    if (sort === "price_high") sorted.sort((a, b) => b.charge_price - a.charge_price);
    if (sort === "title") sorted.sort((a, b) => a.title.localeCompare(b.title));
    return sorted;
  }, [courses, level, mode, query, sort]);

  return (
    <>
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search programs…"
            aria-label="Search programs"
            className={`${field} w-full pl-9`}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Delivery mode"
            value={mode}
            onChange={(event) => setMode(event.target.value as typeof mode)}
            className={field}
          >
            <option value="all">All modes</option>
            <option value="live">Live cohort</option>
            <option value="recorded">Recorded</option>
          </select>

          <select
            aria-label="Level"
            value={level}
            onChange={(event) => setLevel(event.target.value)}
            className={field}
          >
            <option value="all">All levels</option>
            {levels.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort programs"
            value={sort}
            onChange={(event) => setSort(event.target.value as Sort)}
            className={field}
          >
            <option value="recommended">Recommended</option>
            <option value="price_low">Price: low to high</option>
            <option value="price_high">Price: high to low</option>
            <option value="title">Title A–Z</option>
          </select>
        </div>
      </div>

      <p className="mb-4 text-xs text-slate-500 dark:text-slate-400" role="status">
        {filtered.length} program{filtered.length === 1 ? "" : "s"} available
      </p>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            No programs match those filters
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Try clearing the search or choosing a different mode.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.slice(0, visible).map((course) => (
            <CourseCard key={`${course.type}-${course.slug}`} course={course} />
          ))}
        </div>
      )}

      {filtered.length > 0 && visible < filtered.length ? (
        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={() => setVisible((value) => value + 9)}
            className="rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-900 transition hover:border-blue-300 hover:text-blue-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            Load more programs
          </button>
        </div>
      ) : null}
    </>
  );
}

function CourseCard({ course }: { course: PublicCourse }) {
  const discounted = course.discounted_price !== null && course.discounted_price < course.price;
  return (
    <article className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-blue-800 dark:bg-blue-500/10 dark:text-blue-300">
          {course.type === "live" ? "Live cohort" : course.type}
        </span>
        {course.enrollment_open ? (
          <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            Enrolment open
          </span>
        ) : null}
      </div>

      <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-50">
        {course.title}
      </h2>
      {course.short_description ? (
        <p className="mt-1.5 line-clamp-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
          {course.short_description}
        </p>
      ) : null}

      <ul className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
        {course.duration ? (
          <li className="flex items-center gap-1.5">
            <Clock size={13} /> {course.duration}
          </li>
        ) : null}
        {course.level ? (
          <li className="flex items-center gap-1.5">
            <GraduationCap size={13} /> {course.level}
          </li>
        ) : null}
        <li className="flex items-center gap-1.5">
          <Video size={13} />{" "}
          {course.type === "live" ? "Instructor-led online" : "Recorded lessons"}
        </li>
      </ul>

      <div className="mt-4 flex items-end justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
        <div>
          <p className="text-lg font-semibold text-slate-900 dark:text-slate-50">
            {inr(course.charge_price)}
          </p>
          {discounted ? (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              <s>{inr(course.price)}</s> launch price
            </p>
          ) : null}
        </div>
        <Link
          href={`/courses/${course.slug}?type=${course.type}`}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-800"
        >
          Explore program <ArrowRight size={13} />
        </Link>
      </div>
    </article>
  );
}

