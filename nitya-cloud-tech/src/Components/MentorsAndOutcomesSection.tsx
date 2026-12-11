"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Briefcase, CheckCircle2, Code2, Cpu, Layers, Linkedin, ShieldCheck, Users } from "lucide-react";
import { CanvasSectionHeader, NeonSuperscriptTag, PurpleCollagePill } from "@/Components/y2k/Y2KPrimitives";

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
      <section className="border-t-2 border-[#111111]/15 px-5 py-16 sm:px-8">
        <div className="mx-auto max-w-7xl">
          <CanvasSectionHeader
            eyebrow="Learning Outcomes"
            title="what every graduate builds &amp; carries forward"
            tag="(06 outcomes)"
            subtitle="Structured capability built around production execution, not passive video watching."
          />

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {outcomes.map((item, idx) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="y2k-card flex flex-col justify-between p-5"
                >
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border-[1.5px] border-[#111111] bg-[#7CFF00] text-[#111111]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <NeonSuperscriptTag>0{idx + 1}</NeonSuperscriptTag>
                    </div>
                    <h3 className="font-jakarta text-base font-extrabold text-[#111111]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#4A4A5A]">
                      {item.detail}
                    </p>
                  </div>
                  <p className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#5e48d7]" /> Portfolio verified
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Mentors & Leadership */}
      <section className="border-t-2 border-[#111111]/15 px-5 py-16 sm:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <CanvasSectionHeader
              eyebrow="Instructors & Mentors"
              title="learn directly from practicing engineers"
              tag="(mentorship)"
              subtitle="Live sessions led by the builders architecting real cloud and data systems."
            />
            <Link
              href="/about"
              className="inline-flex items-center gap-2 rounded-xl border-2 border-[#111111] bg-white px-4 py-2.5 text-sm font-bold text-[#111111] shadow-[3px_3px_0_#111111] transition hover:-translate-y-0.5 hover:bg-[#7CFF00]"
            >
              Meet the full team <ArrowRight size={15} />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {mentors.map((mentor) => (
              <article key={mentor.name} className="y2k-card-lavender flex flex-col gap-5 rounded-2xl p-6 sm:flex-row sm:items-start">
                <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl border-2 border-[#111111] bg-white shadow-[3px_3px_0_#7CFF00]">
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
                      <h3 className="font-jakarta text-xl font-extrabold text-[#111111]">
                        {mentor.name}
                      </h3>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#5e48d7]">
                        {mentor.role}
                      </p>
                    </div>
                    <a
                      href={mentor.linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${mentor.name} LinkedIn`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#111111] bg-white text-[#111111] transition hover:bg-[#7CFF00]"
                    >
                      <Linkedin className="h-4 w-4" />
                    </a>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-[#334155]">
                    {mentor.summary}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {mentor.focus.map((tag) => (
                      <PurpleCollagePill key={tag} className="!bg-white !text-[#111111]">
                        {tag}
                      </PurpleCollagePill>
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
