import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  CalendarClock,
  FileText,
  GraduationCap,
  Mic,
  Sparkles,
} from "lucide-react";

const pillars = [
  {
    title: "Technology Training",
    detail: "Mentor-led programs with practical, project-first delivery.",
    icon: GraduationCap,
  },
  {
    title: "AI Career Tools",
    detail: "Resume optimisation and intelligent interview practice.",
    icon: Sparkles,
  },
  {
    title: "Business Solutions",
    detail: "Consulting, implementation and hiring-ready talent support.",
    icon: BadgeCheck,
  },
];

/* Decorative product preview — labels only, no invented metrics. */
const previewTopics = [
  { label: "Topic 01 · Live class", icon: CalendarClock },
  { label: "Topic 02 · Recording", icon: BookOpen },
  { label: "Topic 03 · PDF notes", icon: FileText },
];

export default function HomeHero() {
  return (
    <section className="marketing-surface relative overflow-hidden bg-[#f5f9ff] px-6 pb-16 pt-14 lg:pb-24 lg:pt-20">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-10 h-64 w-64 rounded-full bg-blue-200/40 blur-3xl dark:bg-blue-500/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 bottom-0 h-72 w-72 rounded-full bg-cyan-200/40 blur-3xl dark:bg-cyan-500/10"
      />

      <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="animate-fade-up">
          <p className="inline-flex items-center gap-2 rounded-full border border-blue-200/70 bg-white px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-blue-800 shadow-sm dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200">
            Training · AI · Consulting · Career growth
          </p>

          <h1 className="surface-heading mt-6 text-[2.1rem] font-semibold leading-[1.1] tracking-tight text-slate-900 sm:text-5xl">
            Build Skills. Create Solutions.{" "}
            <span className="text-blue-800 dark:text-blue-300">Accelerate Your Future.</span>
          </h1>

          <p className="surface-muted mt-5 max-w-xl text-base leading-7 text-slate-600">
            Nitya CloudTech connects practical technology training, AI-powered career tools,
            business consulting and talent solutions in one connected ecosystem.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/programs"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-6 py-3.5 text-sm font-semibold text-white shadow-[0_14px_30px_rgba(29,78,216,0.22)] transition hover:-translate-y-0.5 hover:bg-blue-800"
            >
              Explore Programs <ArrowRight size={16} />
            </Link>
            <Link
              href="/dashboard/ai-resume-builder"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-900 transition hover:-translate-y-0.5 hover:border-blue-300 hover:text-blue-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-blue-500"
            >
              <Sparkles size={16} /> Explore AI Tools
            </Link>
            <Link
              href="/contact?type=consulting"
              className="inline-flex items-center gap-1.5 px-2 py-3 text-sm font-semibold text-slate-600 underline-offset-4 hover:text-blue-800 hover:underline dark:text-slate-300 dark:hover:text-blue-300"
            >
              Talk to our team
            </Link>
          </div>

          <dl className="surface-divide mt-10 grid gap-5 border-t border-slate-200 pt-6 sm:grid-cols-3">
            {pillars.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div key={pillar.title}>
                  <dt className="surface-heading flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Icon size={16} className="text-blue-800 dark:text-blue-300" aria-hidden="true" />
                    {pillar.title}
                  </dt>
                  <dd className="surface-muted mt-1.5 text-xs leading-6 text-slate-600">
                    {pillar.detail}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>

        {/* Decorative product composition — aria-hidden, no data claims. */}
        <div className="animate-scale-in relative" aria-hidden="true">
          <div className="surface-card relative rounded-[1.75rem] border border-slate-200 bg-white p-5 shadow-[0_24px_60px_-30px_rgba(15,23,42,0.45)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-900 text-[11px] font-bold text-white">
                  NC
                </span>
                <div>
                  <p className="surface-heading text-xs font-semibold text-slate-900">
                    Python for Data Engineering
                  </p>
                  <p className="surface-subtle text-[10px] text-slate-500">Learning workspace</p>
                </div>
              </div>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                Enrolled
              </span>
            </div>

            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-blue-700 to-cyan-500" />
            </div>

            <ul className="mt-4 space-y-2">
              {previewTopics.map((topic) => {
                const Icon = topic.icon;
                return (
                  <li
                    key={topic.label}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <Icon size={14} className="text-blue-800 dark:text-blue-300" />
                    <span className="surface-muted text-[11px] font-medium text-slate-600">
                      {topic.label}
                    </span>
                    <span className="ml-auto h-1.5 w-1.5 rounded-full bg-cyan-500" />
                  </li>
                );
              })}
            </ul>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                <p className="surface-subtle text-[10px] uppercase tracking-wide text-slate-500">
                  AI Resume Builder
                </p>
                <p className="surface-heading mt-1 text-xs font-semibold text-slate-900">
                  ATS analysis
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                <p className="surface-subtle text-[10px] uppercase tracking-wide text-slate-500">
                  Interview Coach
                </p>
                <p className="surface-heading mt-1 text-xs font-semibold text-slate-900">
                  Mock session
                </p>
              </div>
            </div>
          </div>

          <div className="surface-card absolute -left-4 top-24 hidden rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-lg sm:block">
            <p className="flex items-center gap-2 text-[11px] font-semibold text-slate-800">
              <Mic size={13} className="text-blue-800" /> Browser voice · no paid avatar
            </p>
          </div>

          <div className="surface-card absolute -right-3 bottom-6 hidden rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-lg sm:block">
            <p className="flex items-center gap-2 text-[11px] font-semibold text-slate-800">
              <FileText size={13} className="text-blue-800" /> Resume PDF &amp; DOCX
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

