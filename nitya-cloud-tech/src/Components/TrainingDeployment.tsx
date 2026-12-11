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
    step: "STEP_01",
    title: "Track & Foundations",
    icon: Compass,
    description:
      "Align on the right engineering track—Fabric, Databricks, Snowflake, AWS, or Agentic AI.",
  },
  {
    step: "STEP_02",
    title: "Guided Implementation",
    icon: Code2,
    description:
      "Write SQL, PySpark, and orchestration pipelines inside real cloud workspaces.",
  },
  {
    step: "STEP_03",
    title: "Architecture & Cert Prep",
    icon: ClipboardCheck,
    description:
      "Review system designs with mentors and practice exam-grade scenarios.",
  },
  {
    step: "STEP_04",
    title: "Career Deployment",
    icon: Rocket,
    description:
      "Refine your project portfolio, prepare for technical evaluations, and target verified engineering roles.",
  },
];

export default function TrainingToDeployment() {
  return (
    <section className="border-t-[1.5px] border-[#111111] px-5 py-14 sm:px-8 lg:py-16">
      <div className="mx-auto max-w-7xl">
        <CanvasSectionHeader
          eyebrow="Learning Journey"
          title="from training to deployment"
          tag="(4 stages)"
          subtitle="A clear, repeatable progression from fundamentals to production readiness."
          align="center"
        />

        <div className="mt-10 grid items-stretch gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          {/* Left Positioning Card */}
          <div className="y2k-card flex flex-col justify-between p-6 sm:p-8">
            <div>
              <span className="font-y2k-mono inline-block rounded border border-[#111111] bg-[#7CFF00] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#111111]">
                EXECUTION FRAMEWORK
              </span>
              <h3 className="font-jakarta mt-4 text-2xl font-extrabold tracking-tight text-[#111111]">
                Built around real engineering workflows, not slide decks.
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#4A4A5A]">
                Every cohort pairs live concept walkthroughs with graded labs,
                portfolio capstones, and structured interview preparation.
              </p>

              <ul className="mt-6 space-y-3">
                {positioningPoints.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2.5 text-sm font-medium text-[#111111]"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-7">
              <Link
                href="/programs/live"
                className="y2k-btn-primary px-5 py-2.5 text-sm"
              >
                View Live Cohorts
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Right 2x2 Ecosystem Grid */}
          <div className="grid gap-4 sm:grid-cols-2">
            {ecosystemGrid.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.step}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.35, delay: idx * 0.06 }}
                  className="y2k-card p-5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border-[1.5px] border-[#111111] bg-[#C9B3FF]">
                      <Icon className="h-5 w-5 text-[#111111]" />
                    </div>
                    <span className="font-y2k-mono text-xs font-bold text-[#4A4A5A]">
                      {item.step}
                    </span>
                  </div>
                  <h4 className="font-jakarta mt-4 text-lg font-extrabold text-[#111111]">
                    {item.title}
                  </h4>
                  <p className="mt-2 text-sm leading-relaxed text-[#4A4A5A]">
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
