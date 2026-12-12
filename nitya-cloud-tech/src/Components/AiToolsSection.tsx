import Link from "next/link";
import { ArrowRight, CheckCircle2, FileText, Mic } from "lucide-react";
import { CanvasSectionHeader } from "@/Components/y2k/Y2KPrimitives";

const tools = [
  {
    title: "AI Resume Builder",
    badge: "100 Templates",
    href: "/dashboard/ai-resume-builder",
    icon: FileText,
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
    badge: "Mock Practice",
    href: "/dashboard/interview",
    icon: Mic,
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
    <section className="border-t border-[#E5E7EB] bg-[#F8FAFC] px-4 py-14 sm:px-6 lg:py-20">
      <div className="mx-auto max-w-[1200px]">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <CanvasSectionHeader
            eyebrow="Career Tools"
            title="Resume & Interview Tools In Your Account"
            subtitle="Built directly into the learner portal so your saved resumes and interview sessions stay under your own account."
          />
          <Link href="/pricing" className="y2k-btn-secondary text-sm">
            Compare Plans
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {tools.map((tool) => {
            const Icon = tool.icon;
            return (
              <article
                key={tool.title}
                className="y2k-card flex flex-col justify-between p-6 sm:p-7"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4361EE]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="text-xl font-bold text-[#202658]">
                        {tool.title}
                      </h3>
                    </div>
                    <span className="rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#3B5BDB]">
                      {tool.badge}
                    </span>
                  </div>

                  <p className="text-sm leading-relaxed text-[#4B5563]">
                    {tool.copy}
                  </p>

                  <ul className="space-y-2.5 pt-1">
                    {tool.points.map((pt) => (
                      <li
                        key={pt}
                        className="flex items-start gap-2.5 text-sm text-[#374151]"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4361EE]" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 pt-2">
                  <Link href={tool.href} className="y2k-btn-primary text-sm">
                    {tool.cta}
                    <ArrowRight className="h-4 w-4" />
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
