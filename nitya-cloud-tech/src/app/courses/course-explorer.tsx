"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Clock, GraduationCap, Search, Video } from "lucide-react";
import { TechLogo } from "@/Components/TechLogos";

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
  "h-10 rounded-xl border-[1.5px] border-[#111111] bg-white px-3 text-sm text-[#111111] outline-none focus:border-[#6D28D9] focus:ring-2 focus:ring-[#C9B3FF]";

const PROGRAM_TYPE_LABELS: Record<string, string> = {
  live: "Live Cohort Programs",
  workshop: "Technical Workshops",
  recorded: "Recorded Courses",
  self_paced: "Self-Paced Courses",
};

const PROGRAM_TYPE_BADGE: Record<string, { label: string; bg: string }> = {
  live: { label: "Live Cohort", bg: "bg-[#FFF7ED]" },
  workshop: { label: "Technical Workshop", bg: "bg-[#EEF2FF]" },
  recorded: { label: "Recorded Course", bg: "bg-[#ECFDF5]" },
  self_paced: { label: "Self-Paced Course", bg: "bg-[#ECFDF5]" },
};

export default function CourseExplorer({
  courses,
  initialType = "all",
}: {
  courses: PublicCourse[];
  initialType?: string;
}) {
  const [query, setQuery] = useState("");
  const [programType, setProgramType] = useState<string>(initialType || "all");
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
      if (programType !== "all" && (course.type || "").toLowerCase() !== programType) return false;
      if (level !== "all" && course.level !== level) return false;
      if (!needle) return true;
      return `${course.title} ${course.short_description ?? ""} ${course.level ?? ""} ${PROGRAM_TYPE_LABELS[course.type] ?? course.type}`
        .toLowerCase()
        .includes(needle);
    });

    const sorted = [...rows];
    if (sort === "price_low") sorted.sort((a, b) => a.charge_price - b.charge_price);
    if (sort === "price_high") sorted.sort((a, b) => b.charge_price - a.charge_price);
    if (sort === "title") sorted.sort((a, b) => a.title.localeCompare(b.title));
    return sorted;
  }, [courses, level, programType, query, sort]);

  return (
    <>
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border-2 border-[#111111] bg-white p-4 shadow-[4px_4px_0_#C9B3FF] md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#4A4A5A]"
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
            aria-label="Program type"
            value={programType}
            onChange={(event) => {
              setProgramType(event.target.value);
              setVisible(9);
            }}
            className={field}
          >
            <option value="all">All Program Types</option>
            <option value="live">Live Cohort Programs</option>
            <option value="workshop">Technical Workshops</option>
            <option value="recorded">Recorded Courses</option>
            <option value="self_paced">Self-Paced Courses</option>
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

      <p className="font-y2k-mono mb-4 text-xs font-semibold text-[#4A4A5A]" role="status">
        {filtered.length} program{filtered.length === 1 ? "" : "s"} available
      </p>

      {filtered.length === 0 ? (
        <div className="y2k-card p-10 text-center">
          <p className="font-jakarta text-sm font-bold text-[#111111]">
            No programs match those filters
          </p>
          <p className="mt-1 text-xs text-[#4A4A5A]">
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
            className="y2k-btn-secondary px-6 py-3 text-sm"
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
  const typeBadge = PROGRAM_TYPE_BADGE[(course.type || "").toLowerCase()] ?? {
    label: "Program",
    bg: "bg-[#F3ECFF]",
  };
  return (
    <article className="y2k-card flex flex-col p-5">
      <div className="flex items-center justify-between gap-2">
        <span className={`rounded-full border border-[#111111] ${typeBadge.bg} px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#111111]`}>
          {typeBadge.label}
        </span>
        {course.enrollment_open ? (
          <span className="rounded-full border border-[#111111] bg-[#7CFF00] px-2.5 py-0.5 text-[11px] font-bold text-[#111111]">
            Enrolment open
          </span>
        ) : null}
      </div>

      <div className="mt-3 flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] p-1.5">
          <TechLogo nameOrSlug={course.slug || course.title} className="h-full w-full" />
        </div>
        <h2 className="text-base font-bold text-[#202658]">
          {course.title}
        </h2>
      </div>
      {course.short_description ? (
        <p className="mt-1.5 line-clamp-3 text-sm leading-6 text-[#4A4A5A]">
          {course.short_description}
        </p>
      ) : null}

      <ul className="mt-3 space-y-1 text-xs text-[#4A4A5A]">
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
          Hands-on curriculum &amp; projects
        </li>
      </ul>

      <div className="mt-4 flex items-end justify-between gap-3 border-t border-[#111111]/15 pt-4">
        <div>
          <p className="font-jakarta text-lg font-extrabold text-[#111111]">
            {inr(course.charge_price)}
          </p>
          {discounted ? (
            <p className="text-[11px] text-[#4A4A5A]">
              <s>{inr(course.price)}</s> launch price
            </p>
          ) : null}
        </div>
        <Link
          href={`/courses/${course.slug}?type=${course.type}`}
          className="y2k-btn-accent inline-flex items-center gap-1.5 px-4 py-2 text-xs"
        >
          Explore program <ArrowRight size={13} />
        </Link>
      </div>
    </article>
  );
}

