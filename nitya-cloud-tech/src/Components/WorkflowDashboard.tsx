"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useInView } from "framer-motion";
import { ArrowRight, Briefcase, Building2, Layers, Sparkles } from "lucide-react";
import { CanvasSectionHeader } from "@/Components/y2k/Y2KPrimitives";

type MetricItem = {
  target?: number;
  decimals?: number;
  suffix?: string;
  text?: string;
  label: string;
};

const metrics: MetricItem[] = [
  { target: 500, suffix: "+", label: "Learners Trained" },
  { target: 4.9, decimals: 1, suffix: " / 5", label: "Average Learner Rating" },
  { target: 100, suffix: "%", label: "Project-Based Curriculum" },
  { text: "Verified", label: "Placement & Alumni Proof" },
];

function AnimatedMetricValue({ metric }: { metric: MetricItem }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const [display, setDisplay] = useState<string>(() => {
    if (metric.text) return metric.text;
    const initial = (0).toFixed(metric.decimals ?? 0);
    return `${initial}${metric.suffix ?? ""}`;
  });

  useEffect(() => {
    if (!inView || metric.target === undefined) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target = metric.target;
    if (reduced) {
      const rafId = requestAnimationFrame(() => {
        setDisplay(`${target.toFixed(metric.decimals ?? 0)}${metric.suffix ?? ""}`);
      });
      return () => cancelAnimationFrame(rafId);
    }

    const duration = 1200;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = metric.target! * eased;
      setDisplay(`${current.toFixed(metric.decimals ?? 0)}${metric.suffix ?? ""}`);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [inView, metric.decimals, metric.suffix, metric.target]);

  return (
    <motion.p
      ref={ref}
      initial={{ opacity: 0, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.4 }}
      className="text-3xl font-extrabold tracking-tight tabular-nums text-[#14183E] sm:text-4xl"
    >
      {display}
    </motion.p>
  );
}

const modes = [
  {
    id: "training",
    label: "Training Programs",
    icon: Layers,
    ctaLabel: "Explore Live Programs",
    ctaHref: "/programs/live",
    stages: [
      {
        step: "01",
        title: "Core Stack Foundations",
        detail:
          "Master SQL, Python, Spark, and cloud lakehouse fundamentals in structured live cohorts.",
      },
      {
        step: "02",
        title: "Production Pipelines",
        detail:
          "Build end-to-end Fabric, Databricks, and Snowflake ingestion & transformation workflows.",
      },
      {
        step: "03",
        title: "Certification & Placement",
        detail:
          "Mock architecture interviews, ATS resume calibration, and direct role readiness.",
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
        step: "01",
        title: "Focused Sprint Topic",
        detail:
          "Weekend deep-dives on Microsoft Fabric, Agentic AI, Power BI, and Databricks.",
      },
      {
        step: "02",
        title: "Guided Sandbox Lab",
        detail:
          "Hands-on implementation alongside practicing architects with live debugging.",
      },
      {
        step: "03",
        title: "Reusable Blueprint",
        detail:
          "Take home architecture templates, reference repos, and lab recordings.",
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
        step: "01",
        title: "Platform Discovery",
        detail:
          "Audit existing data warehouses, ingestion bottlenecks, and governance gaps.",
      },
      {
        step: "02",
        title: "Lakehouse Delivery",
        detail:
          "Implement scalable Fabric, Databricks, AWS, or Snowflake pipelines with CI/CD.",
      },
      {
        step: "03",
        title: "Team Handover",
        detail:
          "Full documentation, runbooks, and engineering enablement for internal teams.",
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
        step: "01",
        title: "Role Calibration",
        detail:
          "Align on stack requirements across Data Engineering, BI, Cloud, and GenAI.",
      },
      {
        step: "02",
        title: "Project-Verified Shortlist",
        detail:
          "Review candidates evaluated on real lakehouse and pipeline builds.",
      },
      {
        step: "03",
        title: "Fast Onboarding",
        detail:
          "Coordinate technical rounds and transition vetted engineers into your team.",
      },
    ],
  },
];

export default function WorkflowDashboard() {
  const [activeId, setActiveId] = useState(modes[0].id);
  const activeMode = modes.find((m) => m.id === activeId) ?? modes[0];

  return (
    <section className="border-y border-[#E5E7EB] bg-[#F8FAFC] px-4 py-14 sm:px-6 lg:py-16">
      <div className="mx-auto max-w-[1200px]">
        {/* Editorial Boxless 4-Column Outcomes Strip */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 border-b border-[#E2E8F0] pb-10 sm:grid-cols-4 sm:gap-0 sm:divide-x sm:divide-[#CBD5E1]/75">
          {metrics.map((metric) => (
            <div key={metric.label} className="text-center sm:px-6">
              <AnimatedMetricValue metric={metric} />
              <p className="mt-1.5 text-xs font-medium tracking-wide text-[#475569] sm:text-sm">
                {metric.label}
              </p>
            </div>
          ))}
        </div>

        {/* Operating Model Tabs */}
        <div className="mt-14">
          <CanvasSectionHeader
            eyebrow="Operating Model"
            title="How Nitya CloudTech Works"
            subtitle="Switch between tracks to inspect our structured 3-stage delivery loop."
            align="center"
          />

          <div className="mt-7 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:justify-center">
            {modes.map((mode) => {
              const Icon = mode.icon;
              const isActive = mode.id === activeId;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setActiveId(mode.id)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-full border px-3 py-2.5 text-xs font-semibold transition sm:gap-2 sm:px-5 sm:text-sm ${isActive
                      ? "border-[#202658] bg-[#202658] text-white shadow-sm"
                      : "border-[#E5E7EB] bg-white text-[#4B5563] hover:border-[#CBD5E1] hover:text-[#202658]"
                    }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{mode.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-7 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-sm sm:p-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeMode.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E7EB] pb-4">
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#3B5BDB]">
                      {activeMode.label}
                    </span>
                    <span className="text-xs font-medium text-[#64748B]">
                      3-Stage Execution Loop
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

                <div className="mt-6 grid gap-5 md:grid-cols-3">
                  {activeMode.stages.map((stage) => (
                    <div
                      key={stage.step}
                      className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-5"
                    >
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#EEF2FF] text-xs font-bold text-[#4361EE]">
                        {stage.step}
                      </span>
                      <h3 className="mt-3 text-lg font-bold text-[#202658]">
                        {stage.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#4B5563]">
                        {stage.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
