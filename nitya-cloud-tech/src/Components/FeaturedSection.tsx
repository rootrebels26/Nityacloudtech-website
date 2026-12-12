"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, Calendar, Check, Layers, PlayCircle } from "lucide-react";
import { CanvasSectionHeader } from "@/Components/y2k/Y2KPrimitives";

const tracks = [
  {
    title: "LIVE COHORT PROGRAMS",
    badge1: "Online Program",
    badge2: "Mentor-Led",
    duration: "8–16 Weeks",
    audience: "Working & Aspiring Engineers",
    icon: Layers,
    titleColor: "#D97706",
    cornerGradient: "from-[#FFF7ED] via-white to-white",
    skills: [
      "Microsoft Fabric & OneLake",
      "Databricks & PySpark",
      "Snowflake & AWS Data Pipelines",
      "Agentic AI Workflows",
    ],
    href: "/programs/live",
  },
  {
    title: "TECHNICAL WORKSHOPS",
    badge1: "Weekend Sprint",
    badge2: "Hands-On Labs",
    duration: "2–4 Days",
    audience: "Analysts & Developers",
    icon: Calendar,
    titleColor: "#3B5BDB",
    cornerGradient: "from-[#EEF2FF] via-white to-white",
    skills: [
      "Lakehouse Architecture Lab",
      "Power BI Semantic Modeling",
      "PySpark Performance Tuning",
      "Applied RAG Pipelines",
    ],
    href: "/workshops",
  },
  {
    title: "SELF-PACED TRACKS",
    badge1: "Flexible Access",
    badge2: "Project Guides",
    duration: "Self-Paced",
    audience: "Independent Learners",
    icon: PlayCircle,
    titleColor: "#166534",
    cornerGradient: "from-[#ECFDF5] via-white to-white",
    skills: [
      "SQL & Query Optimization",
      "Python for Data Engineering",
      "Azure Cloud Foundations",
      "Git & CI/CD Workflows",
    ],
    href: "/recorded",
  },
];

export default function FeaturedPrograms() {
  return (
    <section className="bg-white px-4 py-14 sm:px-6 lg:py-20">
      <div className="mx-auto max-w-[1200px]">
        <CanvasSectionHeader
          eyebrow="Our Courses"
          title="Programs Designed For Real Engineering Roles"
          subtitle="Structured pathways combining live instruction, hands-on architecture labs, and career readiness."
          align="center"
        />

        {/* Bosscoder 3-Column Program Cards */}
        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {tracks.map((track, index) => {
            const Icon = track.icon;
            return (
              <motion.div
                key={track.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: index * 0.06 }}
                className={`flex flex-col justify-between rounded-[16px] border border-[#E5E7EB] bg-gradient-to-bl ${track.cornerGradient} p-6 shadow-[0_4px_20px_rgba(15,23,42,0.04)] transition hover:-translate-y-1 hover:shadow-[0_14px_32px_rgba(32,38,88,0.08)]`}
              >
                <div>
                  {/* Top Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#EEF2FF] px-3 py-1 text-[11px] font-semibold text-[#3B5BDB]">
                        {track.badge1}
                      </span>
                      <span className="rounded-full bg-[#F1F5F9] px-3 py-1 text-[11px] font-semibold text-[#475569]">
                        {track.badge2}
                      </span>
                    </div>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white shadow-sm ring-1 ring-[#E5E7EB]">
                      <Icon className="h-4 w-4 text-[#202658]" />
                    </div>
                  </div>

                  {/* Colored Uppercase Title */}
                  <h3
                    className="mt-5 text-xl font-bold tracking-tight"
                    style={{ color: track.titleColor }}
                  >
                    {track.title}
                  </h3>

                  {/* 2-Box Metadata Grid */}
                  <div className="mt-4 grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl bg-[#F3F4F6] p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                        Duration
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-[#111827]">
                        {track.duration}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#F3F4F6] p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                        Audience
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-[#111827]">
                        {track.audience}
                      </p>
                    </div>
                  </div>

                  {/* Blue-Tick Highlights */}
                  <ul className="mt-5 space-y-2.5">
                    {track.skills.map((skill) => (
                      <li
                        key={skill}
                        className="flex items-center gap-2.5 text-sm text-[#374151]"
                      >
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EEF2FF] text-[#4361EE]">
                          <Check className="h-3 w-3" />
                        </span>
                        <span>{skill}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Full-Width Pill Outline CTA */}
                <Link
                  href={track.href}
                  className="mt-7 inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#4361EE] bg-white px-5 py-2.5 text-sm font-semibold text-[#4361EE] transition hover:bg-[#4361EE] hover:text-white"
                >
                  Explore Course
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </motion.div>
            );
          })}
        </div>

        {/* Bosscoder Micro-CTA below cards */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-sm text-[#4B5563]">
          <span>Not sure which program fits your background?</span>
          <Link
            href="/contact?type=consulting"
            className="font-semibold text-[#4361EE] underline underline-offset-4 hover:text-[#202658]"
          >
            Get Instant Callback →
          </Link>
        </div>
      </div>
    </section>
  );
}
