"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, BookOpen, Calendar, Layers, PlayCircle } from "lucide-react";
import { CanvasSectionHeader, PurpleCollagePill } from "@/Components/y2k/Y2KPrimitives";

const tracks = [
  {
    title: "Live Cohort Programs",
    format: "LIVE COHORT",
    duration: "8–16 Weeks",
    audience: "Aspiring & Working Data Engineers",
    icon: Layers,
    skills: ["Microsoft Fabric", "Databricks", "Snowflake", "Agentic AI"],
    description:
      "Instructor-led evening and weekend cohorts with live architecture reviews, graded labs, and capstone delivery.",
    href: "/programs/live",
  },
  {
    title: "Hands-On Technical Workshops",
    format: "WORKSHOP",
    duration: "Weekend Sprints",
    audience: "Analysts, Developers & Students",
    icon: Calendar,
    skills: ["OneLake & Lakehouse", "PySpark Tuning", "Power BI Models", "RAG Pipelines"],
    description:
      "Focused implementation sprints designed to take you from concept to a working cloud lab in a single weekend.",
    href: "/workshops",
  },
  {
    title: "Self-Paced Learning Tracks",
    format: "SELF-PACED",
    duration: "Flexible Schedule",
    audience: "Independent Learners",
    icon: PlayCircle,
    skills: ["SQL Mastery", "Python for Data", "Azure Fundamentals", "Git & CI/CD"],
    description:
      "Structured video modules, downloadable lab guides, and foundational exercises you can complete on your own schedule.",
    href: "/recorded",
  },
];

export default function FeaturedPrograms() {
  return (
    <section className="border-t-[1.5px] border-[#111111] px-5 py-14 sm:px-8 lg:py-16">
      <div className="mx-auto max-w-[1140px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <CanvasSectionHeader
            eyebrow="Program Formats"
            title="choose how you learn"
            tag="(3 tracks)"
            subtitle="Live cohorts, weekend workshops, and flexible self-paced tracks."
            align="left"
          />
          <Link
            href="/programs"
            className="y2k-btn-secondary px-4 py-2 text-xs"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Full Catalog
          </Link>
        </div>

        <div className="mt-10 space-y-5">
          {tracks.map((track, index) => {
            const Icon = track.icon;
            return (
              <motion.div
                key={track.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: index * 0.06 }}
                className="y2k-card p-6 sm:p-7"
              >
                <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                  <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[#111111] bg-[#7CFF00]">
                      <Icon className="h-6 w-6 text-[#111111]" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <PurpleCollagePill>{track.format}</PurpleCollagePill>
                        <span className="font-y2k-mono text-xs font-bold text-[#111111]">
                          {track.duration}
                        </span>
                        <span className="text-xs text-[#4A4A5A]">
                          • {track.audience}
                        </span>
                      </div>

                      <h3 className="font-jakarta mt-3 text-xl font-extrabold text-[#111111] sm:text-2xl">
                        {track.title}
                      </h3>
                      <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#4A4A5A]">
                        {track.description}
                      </p>

                      <div className="mt-4 flex flex-wrap gap-2">
                        {track.skills.map((skill) => (
                          <span
                            key={skill}
                            className="font-y2k-mono rounded-lg border border-[#111111] bg-[#FAF8FF] px-2.5 py-1 text-[11px] font-bold text-[#111111]"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0">
                    <Link
                      href={track.href}
                      className="y2k-btn-primary px-5 py-2.5 text-xs"
                    >
                      View Curriculum
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
