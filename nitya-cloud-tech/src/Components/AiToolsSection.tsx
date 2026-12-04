import Link from "next/link";
import { ArrowRight, FileText, Lock, Mic, Sparkles } from "lucide-react";

const tools = [
  {
    title: "AI Resume Builder",
    href: "/dashboard/ai-resume-builder",
    icon: FileText,
    copy:
      "Upload a PDF or DOCX resume. We extract your real details, show an ATS estimate and highlight the sections that are missing — nothing is invented.",
    points: [
      "PDF and DOCX extraction",
      "ATS + job-description match",
      "Only you can open the original file",
    ],
  },
  {
    title: "AI Interview Coach",
    href: "/dashboard/interview",
    icon: Mic,
    copy:
      "Practise role-specific interviews with an in-browser interviewer. Answers are evaluated by the platform, and minutes are metered on the server.",
    points: [
      "Role, level and JD based questions",
      "Browser voice — no paid avatar service",
      "Strengths, gaps and per-question feedback",
    ],
  },
];

export default function AiToolsSection() {
  return (
    <section className="bg-white px-6 py-20 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-700">
              AI tools
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 md:text-4xl">
              Career tools that stay inside your account
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-600">
              Both tools run on the same platform as your courses, so your resumes, interview
              history and entitlements never leave your account.
            </p>
          </div>
          <Link
            href="/pricing"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:border-blue-200 hover:text-blue-700"
          >
            Compare plans <ArrowRight size={15} />
          </Link>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {tools.map((tool) => {
            const Icon = tool.icon;
            return (
              <article
                key={tool.title}
                className="flex flex-col rounded-[1.5rem] border border-slate-200 bg-[#f8fbff] p-6"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-900 text-white">
                    <Icon size={19} />
                  </span>
                  <h3 className="text-lg font-semibold text-slate-900">{tool.title}</h3>
                </div>
                <p className="mt-4 text-sm leading-7 text-slate-600">{tool.copy}</p>
                <ul className="mt-4 space-y-2 text-sm text-slate-700">
                  {tool.points.map((point) => (
                    <li key={point} className="flex items-start gap-2">
                      <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 rounded-full bg-blue-700" />
                      {point}
                    </li>
                  ))}
                </ul>
                <Link
                  href={tool.href}
                  className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-blue-800 hover:text-blue-900"
                >
                  Open {tool.title}
                  <ArrowRight size={15} />
                </Link>
              </article>
            );
          })}
        </div>

        <p className="mt-6 flex items-start gap-2 text-xs leading-6 text-slate-500">
          <Lock size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          Sign-in is required. Usage limits are enforced by the server against your active plan, and
          a generation is only counted after it succeeds.
        </p>
        <p className="mt-2 flex items-start gap-2 text-xs leading-6 text-slate-500">
          <Sparkles size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          No external interview deployment, no paid avatar or voice provider — the interviewer runs
          in your browser using the Web Speech APIs where available.
        </p>
      </div>
    </section>
  );
}
