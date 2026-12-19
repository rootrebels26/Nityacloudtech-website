
"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  CloudUpload,
  Code2,
  Database,
  Layers,
  Linkedin,
  ShieldCheck,
  Users,
} from "lucide-react";
import { CanvasSectionHeader } from "@/Components/y2k/Y2KPrimitives";

const outcomes = [
  {
    title: "Practical Cloud Skills",
    detail:
      "Hands-on proficiency in Microsoft Fabric, Databricks, Snowflake, AWS, SQL, and Python pipelines.",
    icon: CloudUpload,
    watermarkIcon: CloudUpload,
    iconBg: "from-[#1685F8] to-[#1554C0]",
    badgeClass: "bg-blue-50 text-blue-700",
    pillClass: "bg-blue-50 text-blue-800",
    waveStart: "#DBEAFE",
    waveEnd: "#38A5F5",
    border: "hover:border-blue-200",
    glow: "group-hover:shadow-blue-100",
  },
  {
    title: "Real Dataset Projects",
    detail:
      "Build production-style lakehouses, semantic models, and ETL workflows instead of toy exercises.",
    icon: Database,
    watermarkIcon: Database,
    iconBg: "from-[#9565FF] to-[#5424DC]",
    badgeClass: "bg-violet-50 text-violet-700",
    pillClass: "bg-violet-50 text-violet-800",
    waveStart: "#E9D5FF",
    waveEnd: "#8B5CF6",
    border: "hover:border-violet-200",
    glow: "group-hover:shadow-violet-100",
  },
  {
    title: "Industry-Aligned Design",
    detail:
      "Curricula shaped directly from consulting engagements and enterprise data architectures.",
    icon: Layers,
    watermarkIcon: Layers,
    iconBg: "from-[#48D6A0] to-[#07966C]",
    badgeClass: "bg-emerald-50 text-emerald-700",
    pillClass: "bg-emerald-50 text-emerald-800",
    waveStart: "#D1FAE5",
    waveEnd: "#34D399",
    border: "hover:border-emerald-200",
    glow: "group-hover:shadow-emerald-100",
  },
  {
    title: "Live Mentor Feedback",
    detail:
      "Direct code and architecture guidance from practicing lead engineers throughout every cohort.",
    icon: Users,
    watermarkIcon: Users,
    iconBg: "from-[#FFAD45] to-[#E36B0A]",
    badgeClass: "bg-orange-50 text-orange-800",
    pillClass: "bg-orange-50 text-orange-800",
    waveStart: "#FED7AA",
    waveEnd: "#FB923C",
    border: "hover:border-orange-200",
    glow: "group-hover:shadow-orange-100",
  },
  {
    title: "Career & Hiring Readiness",
    detail:
      "Portfolio reviews, technical interview readiness, and employer introductions via Hire Talent.",
    icon: Briefcase,
    watermarkIcon: Briefcase,
    iconBg: "from-[#499BFF] to-[#1856DC]",
    badgeClass: "bg-blue-50 text-blue-700",
    pillClass: "bg-blue-50 text-blue-800",
    waveStart: "#BFDBFE",
    waveEnd: "#3B82F6",
    border: "hover:border-blue-200",
    glow: "group-hover:shadow-blue-100",
  },
  {
    title: "Production Discipline",
    detail:
      "Debugging, observability, cost governance, and automated quality checks in real deployments.",
    icon: ShieldCheck,
    watermarkIcon: Code2,
    iconBg: "from-[#9061FF] to-[#5425DB]",
    badgeClass: "bg-violet-50 text-violet-700",
    pillClass: "bg-violet-50 text-violet-800",
    waveStart: "#DDD6FE",
    waveEnd: "#8B5CF6",
    border: "hover:border-violet-200",
    glow: "group-hover:shadow-violet-100",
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
      <section className="relative overflow-hidden border-t border-[#E5E7EB] bg-[#F7F8FC] px-4 py-16 sm:px-6 lg:py-24">
        <div className="relative mx-auto max-w-[1200px]">

          <CanvasSectionHeader
            eyebrow="Learning Outcomes"
            title="What Every Graduate Builds & Carries Forward"
            subtitle="Structured capability built around production execution, not passive video watching."
          />

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">

            {outcomes.map((item, idx) => {
              const Icon = item.icon;
              const WatermarkIcon = item.watermarkIcon;
              const gradId = `outcome-wave-${idx}`;

              return (
                <article
                  key={item.title}
                  className={`group relative flex min-h-[255px] flex-col justify-between overflow-hidden rounded-2xl border border-[#E3E7F0] bg-white p-6 shadow-[0_5px_20px_rgba(30,41,59,0.035)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(30,41,59,0.08)] ${item.border} ${item.glow}`}
                >

                  {/* Main Content */}
                  <div className="relative z-10">

                    {/* Icon + Number */}
                    <div className="mb-4 flex items-center justify-between">

                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${item.iconBg} text-white shadow-[0_6px_14px_rgba(30,64,175,0.14)] transition duration-300 group-hover:scale-105 group-hover:rotate-[-3deg]`}
                      >
                        <Icon
                          className="h-5 w-5"
                          strokeWidth={2}
                        />
                      </div>

                      <span
                        className={`flex h-7 min-w-[36px] items-center justify-center rounded-lg px-2.5 text-xs font-bold tracking-tight ${item.badgeClass}`}
                      >
                        {String(idx + 1).padStart(2, "0")}
                      </span>

                    </div>

                    {/* Heading */}
                    <h3 className="text-[17px] font-extrabold leading-snug tracking-tight text-[#171C42]">
                      {item.title}
                    </h3>

                    {/* Description */}
                    <p className="mt-2 text-sm leading-relaxed text-[#596170]">
                      {item.detail}
                    </p>

                  </div>

                  {/* Verification */}
                  <div className="relative z-10 mt-5">

                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${item.pillClass}`}
                    >
                      <CheckCircle2
                        className="h-3.5 w-3.5"
                        strokeWidth={2.2}
                      />
                      Portfolio verified
                    </span>

                  </div>

                  {/* Decorative Wave Artwork */}
                  <div className="pointer-events-none absolute bottom-0 right-0 h-[96px] w-[180px] opacity-85 transition-all duration-500 group-hover:scale-105 group-hover:opacity-100">

                    <svg
                      viewBox="0 0 230 125"
                      className="h-full w-full"
                      fill="none"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <defs>
                        <linearGradient
                          id={gradId}
                          x1="0"
                          y1="125"
                          x2="230"
                          y2="0"
                          gradientUnits="userSpaceOnUse"
                        >
                          <stop
                            offset="0%"
                            stopColor={item.waveStart}
                            stopOpacity="0.12"
                          />
                          <stop
                            offset="100%"
                            stopColor={item.waveEnd}
                            stopOpacity="0.78"
                          />
                        </linearGradient>

                        <linearGradient
                          id={`${gradId}-light`}
                          x1="0"
                          y1="125"
                          x2="230"
                          y2="0"
                          gradientUnits="userSpaceOnUse"
                        >
                          <stop
                            offset="0%"
                            stopColor={item.waveStart}
                            stopOpacity="0.08"
                          />
                          <stop
                            offset="100%"
                            stopColor={item.waveEnd}
                            stopOpacity="0.35"
                          />
                        </linearGradient>
                      </defs>

                      {/* Background wave */}
                      <path
                        d="M0 125 C65 115 95 90 135 58 C170 30 195 15 230 10 L230 125 Z"
                        fill={`url(#${gradId}-light)`}
                      />

                      {/* Foreground wave */}
                      <path
                        d="M60 125 C120 118 145 82 175 55 C197 35 212 28 230 26 L230 125 Z"
                        fill={`url(#${gradId})`}
                      />

                    </svg>

                  </div>

                  {/* Large Watermark Icon */}
                  <WatermarkIcon
                    aria-hidden="true"
                    strokeWidth={1.7}
                    className="pointer-events-none absolute bottom-3 right-4 z-[1] h-10 w-10 text-white/90 transition-all duration-500 group-hover:scale-110 group-hover:-rotate-6"
                  />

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

            <Link
              href="/about"
              className="y2k-btn-secondary text-sm"
            >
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
