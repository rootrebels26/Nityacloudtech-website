"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Briefcase, Building2, Layers, Sparkles } from "lucide-react";
import { CanvasSectionHeader, PurpleCollagePill } from "@/Components/y2k/Y2KPrimitives";

const modes = [
  {
    id: "training",
    label: "Training Programs",
    icon: Layers,
    ctaLabel: "Explore Live Programs",
    ctaHref: "/programs/live",
    stages: [
      {
        step: "STAGE_01",
        title: "Core Stack Foundations",
        detail: "Master SQL, Python, Spark, and cloud lakehouse fundamentals in live cohorts.",
      },
      {
        step: "STAGE_02",
        title: "Production Pipelines",
        detail: "Build end-to-end Fabric, Databricks, and Snowflake ingestion & transformation workflows.",
      },
      {
        step: "STAGE_03",
        title: "Certification & Placement",
        detail: "Mock architecture interviews, ATS resume calibration, and direct role readiness.",
      },
    ],
  },
  {
    id: "workshops",
    label: "Live Workshops",
    icon: Sparkles,
    ctaLabel: "Browse Workshops",
    ctaHref: "/workshops",
    stages: [
      {
        step: "STAGE_01",
        title: "Focused Sprint Topic",
        detail: "Weekend deep-dives on Microsoft Fabric, Agentic AI, Power BI, and Databricks.",
      },
      {
        step: "STAGE_02",
        title: "Guided Sandbox Lab",
        detail: "Hands-on implementation alongside practicing architects with live debugging.",
      },
      {
        step: "STAGE_03",
        title: "Reusable Blueprint",
        detail: "Take home architecture templates, reference repos, and lab recordings.",
      },
    ],
  },
  {
    id: "solutions",
    label: "Business Solutions",
    icon: Building2,
    ctaLabel: "Explore Consulting",
    ctaHref: "/consulting",
    stages: [
      {
        step: "STAGE_01",
        title: "Platform Discovery",
        detail: "Audit existing data warehouses, ingestion bottlenecks, and governance gaps.",
      },
      {
        step: "STAGE_02",
        title: "Lakehouse Delivery",
        detail: "Implement scalable Fabric, Databricks, AWS, or Snowflake pipelines with CI/CD.",
      },
      {
        step: "STAGE_03",
        title: "Team Handover",
        detail: "Full documentation, runbooks, and engineering enablement for internal teams.",
      },
    ],
  },
  {
    id: "hiring",
    label: "Talent Hiring",
    icon: Briefcase,
    ctaLabel: "Hire Pre-Trained Talent",
    ctaHref: "/hire-talent",
    stages: [
      {
        step: "STAGE_01",
        title: "Role Calibration",
        detail: "Align on stack requirements across Data Engineering, BI, Cloud, and GenAI.",
      },
      {
        step: "STAGE_02",
        title: "Project-Verified Shortlist",
        detail: "Review candidates evaluated on real lakehouse and pipeline builds.",
      },
      {
        step: "STAGE_03",
        title: "Fast Onboarding",
        detail: "Coordinate technical rounds and transition vetted engineers into your team.",
      },
    ],
  },
];

export default function WorkflowDashboard() {
  const [activeId, setActiveId] = useState(modes[0].id);
  const activeMode = modes.find((m) => m.id === activeId) ?? modes[0];

  return (
    <section className="border-t-[1.5px] border-[#111111] px-5 py-14 sm:px-8 lg:py-16">
      <div className="mx-auto max-w-[1140px]">
        <CanvasSectionHeader
          eyebrow="Operating Model"
          title="how Nitya CloudTech works"
          tag="(4 modes)"
          subtitle="Switch between tracks to inspect the 3-stage delivery loop."
          align="center"
        />

        {/* 4-Mode Tab Switcher */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {modes.map((mode) => {
            const Icon = mode.icon;
            const isActive = mode.id === activeId;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setActiveId(mode.id)}
                className={`font-y2k-mono inline-flex items-center gap-2 rounded-xl border-[1.5px] border-[#111111] px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition ${
                  isActive
                    ? "bg-[#7CFF00] text-[#111111] shadow-[3px_3px_0_#111111]"
                    : "bg-white text-[#111111] hover:bg-[#FAF8FF]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {mode.label}
              </button>
            );
          })}
        </div>

        {/* Active 3-Stage Panel */}
        <div className="mt-8 rounded-2xl border-2 border-[#111111] bg-white p-6 shadow-[6px_6px_0_#9B6BFF] sm:p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeMode.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#111111]/15 pb-4">
                <div className="flex items-center gap-3">
                  <PurpleCollagePill>{activeMode.label}</PurpleCollagePill>
                  <span className="font-y2k-mono text-xs font-bold text-[#4A4A5A]">
                    3-STAGE EXECUTION LOOP
                  </span>
                </div>
                <Link
                  href={activeMode.ctaHref}
                  className="y2k-btn-primary px-4 py-2 text-xs"
                >
                  {activeMode.ctaLabel}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {activeMode.stages.map((stage, idx) => (
                  <div
                    key={stage.step}
                    className="rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] p-5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-y2k-mono rounded border border-[#111111] bg-[#8AB8FE] px-2 py-0.5 text-[10px] font-bold text-[#111111]">
                        {stage.step}
                      </span>
                      <span className="font-y2k-mono text-xs font-bold text-[#4A4A5A]">
                        0{idx + 1}
                      </span>
                    </div>
                    <h3 className="font-jakarta mt-3 text-lg font-extrabold text-[#111111]">
                      {stage.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#4A4A5A]">
                      {stage.detail}
                    </p>
                  </div>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
