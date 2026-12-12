"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Compass,
  Rocket,
} from "lucide-react";
import { CanvasSectionHeader } from "@/Components/y2k/Y2KPrimitives";

const positioningPoints = [
  "Choose a structured cloud, data, or AI learning track",
  "Attend live instructor-led sessions with hands-on labs",
  "Build production-style medallion lakehouse & AI projects",
  "Prepare for global certifications and technical interviews",
];

const ecosystemGrid = [
  {
    step: "01",
    title: "Track & Foundations",
    icon: Compass,
    description:
      "Align on the right engineering track—Fabric, Databricks, Snowflake, AWS, or Agentic AI.",
  },
  {
    step: "02",
    title: "Guided Implementation",
    icon: Code2,
    description:
      "Write SQL, PySpark, and orchestration pipelines inside real cloud workspaces.",
  },
  {
    step: "03",
    title: "Architecture & Cert Prep",
    icon: ClipboardCheck,
    description:
      "Review system designs with mentors and practice exam-grade scenarios.",
  },
  {
    step: "04",
    title: "Career Deployment",
    icon: Rocket,
    description:
      "Refine your resume with our AI builder, run mock interviews, and target verified roles.",
  },
];

export default function TrainingToDeployment() {
  return (
    <section className="border-t border-[#E5E7EB] bg-[#F8FAFC] px-4 py-14 sm:px-6 lg:py-20">
      <div className="mx-auto max-w-[1200px]">
        <CanvasSectionHeader
          eyebrow="Learning Experience"
          title="From Training To Deployment"
          subtitle="A clear, repeatable progression from fundamentals to production readiness."
          align="center"
        />

        <div className="mt-10 grid items-stretch gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          {/* Bosscoder Dark Navy Highlight Card */}
          <div className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-[#1A2156] to-[#283583] p-6 text-white shadow-lg sm:p-8">
            <div>
              <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-slate-100">
                Execution Framework
              </span>
              <h3 className="mt-4 text-2xl font-bold tracking-tight text-white">
                Built around real engineering workflows, not slide decks.
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-200">
                Every cohort pairs live concept walkthroughs with graded labs,
                portfolio capstones, and structured interview preparation.
              </p>

              <ul className="mt-6 space-y-3">
                {positioningPoints.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2.5 text-sm text-slate-100"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#8AB8FE]" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-7">
              <Link
                href="/programs/live"
                className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-[#202658] transition hover:bg-[#EEF2FF]"
              >
                View Live Cohorts
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {ecosystemGrid.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.step}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.35, delay: idx * 0.05 }}
                  className="y2k-card p-5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4361EE]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-semibold text-[#94A3B8]">
                      Step {item.step}
                    </span>
                  </div>
                  <h4 className="mt-4 text-lg font-bold text-[#202658]">
                    {item.title}
                  </h4>
                  <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                    {item.description}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
