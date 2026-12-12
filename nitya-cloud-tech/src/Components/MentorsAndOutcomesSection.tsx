"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Briefcase, CheckCircle2, Code2, Cpu, Layers, Linkedin, ShieldCheck, Users } from "lucide-react";
import { CanvasSectionHeader } from "@/Components/y2k/Y2KPrimitives";

const outcomes = [
  {
    title: "Practical Cloud Skills",
    detail: "Hands-on proficiency in Microsoft Fabric, Databricks, Snowflake, AWS, SQL, and Python pipelines.",
    icon: Cpu,
  },
  {
    title: "Real Dataset Projects",
    detail: "Build production-style lakehouses, semantic models, and ETL workflows instead of toy exercises.",
    icon: Layers,
  },
  {
    title: "Industry-Aligned Design",
    detail: "Curricula shaped directly from consulting engagements and enterprise data architectures.",
    icon: Code2,
  },
  {
    title: "Live Mentor Feedback",
    detail: "Direct code and architecture guidance from practicing lead engineers throughout every cohort.",
    icon: Users,
  },
  {
    title: "Career & Hiring Readiness",
    detail: "Portfolio reviews, technical interview readiness, and employer introductions via Hire Talent.",
    icon: Briefcase,
  },
  {
    title: "Production Discipline",
    detail: "Debugging, observability, cost governance, and automated quality checks in real deployments.",
    icon: ShieldCheck,
  },
];

const mentors = [
  {
    name: "Aditya Chandak",
    role: "Founder & Lead Mentor",
    image: "/team_members/aditya-chandak.webp",
    focus: ["Microsoft Fabric", "Power BI", "Data Engineering"],
    summary:
      "Leads curriculum design and enterprise consulting across modern lakehouse platforms, analytics engineering, and mentored cohort execution.",
    linkedin: "https://www.linkedin.com/in/aditya-chandak-24692825/",
  },
  {
    name: "Akash Chandak",
    role: "Tech Lead & Solution Architect",
    image: "/team_members/akash-chandak.webp",
    focus: ["System Architecture", "Python & Cloud", "Production Delivery"],
    summary:
      "Guides technical execution, cloud infrastructure patterns, code reviews, and real-world software & data platform implementation.",
    linkedin: "https://www.linkedin.com/in/akash-maheshwari-447860193/",
  },
];

export default function MentorsAndOutcomesSection() {
  return (
    <>
      {/* Learning Outcomes */}
      <section className="border-t border-[#E5E7EB] bg-[#F8FAFC] px-4 py-14 sm:px-6 lg:py-20">
        <div className="mx-auto max-w-[1200px]">
          <CanvasSectionHeader
            eyebrow="Learning Outcomes"
            title="What Every Graduate Builds & Carries Forward"
            subtitle="Structured capability built around production execution, not passive video watching."
          />

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {outcomes.map((item, idx) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="y2k-card flex flex-col justify-between p-6"
                >
                  <div>
                    <div className="mb-4 flex items-center justify-between">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4361EE]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="text-xs font-semibold text-[#94A3B8]">
                        0{idx + 1}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-[#202658]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                      {item.detail}
                    </p>
                  </div>
                  <p className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#4361EE]">
                    <CheckCircle2 className="h-4 w-4" /> Portfolio verified
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Mentors & Leadership */}
      <section className="bg-white px-4 py-14 sm:px-6 lg:py-20">
        <div className="mx-auto max-w-[1200px]">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <CanvasSectionHeader
              eyebrow="Instructors & Mentors"
              title="Learn Directly From Practicing Engineers"
              subtitle="Live sessions led by the builders architecting real cloud and data systems."
            />
            <Link href="/about" className="y2k-btn-secondary text-sm">
              Meet the full team <ArrowRight size={15} />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {mentors.map((mentor) => (
              <article
                key={mentor.name}
                className="y2k-card flex flex-col gap-5 p-6 sm:flex-row sm:items-start"
              >
                <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] shadow-sm">
                  <Image
                    src={mentor.image}
                    alt={`${mentor.name} — ${mentor.role}`}
                    fill
                    sizes="96px"
                    className="object-cover object-top"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xl font-bold text-[#202658]">
                        {mentor.name}
                      </h3>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#4361EE]">
                        {mentor.role}
                      </p>
                    </div>
                    <a
                      href={mentor.linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${mentor.name} LinkedIn`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] text-[#202658] transition hover:border-[#4361EE] hover:bg-[#EEF2FF] hover:text-[#4361EE]"
                    >
                      <Linkedin className="h-4 w-4" />
                    </a>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-[#4B5563]">
                    {mentor.summary}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {mentor.focus.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#3B5BDB]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
