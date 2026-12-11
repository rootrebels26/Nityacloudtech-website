import Link from "next/link";
import { ArrowRight, CheckCircle2, FileText, Mic } from "lucide-react";
import {
  CanvasSectionHeader,
  NeonSuperscriptTag,
  WaveRibbon,
} from "@/Components/y2k/Y2KPrimitives";

const tools = [
  {
    title: "AI Resume Builder",
    tag: "(100 templates)",
    href: "/dashboard/ai-resume-builder",
    icon: FileText,
    wave: "#9BC5FF",
    copy:
      "Upload a PDF, DOCX, TXT, RTF, or image resume to extract your existing experience, skills, and education into a 10-section editor—without inventing details.",
    points: [
      "100 role-specific templates with optional profile photo support",
      "ATS compatibility check & job-description keyword matching",
      "Client-side searchable PDF & Word (.docx) download",
    ],
    cta: "Open AI Resume Builder",
  },
  {
    title: "AI Interview Coach",
    tag: "(mock practice)",
    href: "/dashboard/interview",
    icon: Mic,
    wave: "#C9B3FF",
    copy:
      "Practice technical and behavioral interviews tailored to a target job role, experience level, and job description directly inside your learner dashboard.",
    points: [
      "Role, difficulty, and job-description aware question sets",
      "Browser voice or text answer submission",
      "Structured per-question feedback and session history",
    ],
    cta: "Open Interview Coach",
  },
];

export default function AiToolsSection() {
  return (
    <section className="border-t-2 border-[#111111]/15 px-5 py-16 sm:px-8">
      <div className="mx-auto max-w-[1140px]">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <CanvasSectionHeader
            eyebrow="Career Tools"
            title="resume &amp; interview tools in your account"
            tag="(included)"
            subtitle="Built directly into the learner portal so your saved resumes and interview sessions stay under your own account."
          />
          <Link
            href="/pricing"
            className="inline-flex items-center gap-2 rounded-xl border-2 border-[#111111] bg-white px-4 py-2.5 text-sm font-bold text-[#111111] shadow-[3px_3px_0_#111111] transition hover:-translate-y-0.5 hover:bg-[#7CFF00]"
          >
            Compare plans <ArrowRight size={15} />
          </Link>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {tools.map((tool) => {
            const Icon = tool.icon;
            return (
              <article
                key={tool.title}
                className="y2k-card relative flex flex-col justify-between overflow-hidden rounded-2xl p-6"
              >
                <WaveRibbon color={tool.wave} />
                <div className="relative z-10 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#111111] bg-[#FAF8FF] text-[#111111]">
                        <Icon size={20} />
                      </div>
                      <h3 className="text-xl font-bold text-[#111111]">
                        {tool.title}
                      </h3>
                    </div>
                    <NeonSuperscriptTag>{tool.tag}</NeonSuperscriptTag>
                  </div>

                  <p className="text-sm leading-relaxed text-[#334155]">
                    {tool.copy}
                  </p>

                  <ul className="space-y-2 pt-1">
                    {tool.points.map((pt) => (
                      <li
                        key={pt}
                        className="flex items-center gap-2 text-xs font-semibold text-[#111111]"
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#5e48d7]" />
                        {pt}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="relative z-10 mt-6 pt-2">
                  <Link
                    href={tool.href}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#111111] bg-[#111111] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#5e48d7]"
                  >
                    {tool.cta} <ArrowRight size={14} />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
