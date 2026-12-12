"use client";

import Link from "next/link";
import React, { useState } from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  Layers,
  Mic,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { CanvasSectionHeader } from "@/Components/y2k/Y2KPrimitives";

type ResumeTab = "ats" | "rewrite" | "export";
type InterviewRole = "fabric" | "analytics" | "cloud";

const RESUME_TABS: Record<
  ResumeTab,
  {
    label: string;
    scoreLabel: string;
    scoreValue: string;
    headline: string;
    before: string;
    after: string;
    chips: string[];
  }
> = {
  ats: {
    label: "ATS Match",
    scoreLabel: "Role Fit Check",
    scoreValue: "Sample Preview",
    headline: "Deterministic section audit + JD keyword gap scan",
    before: "Worked on SQL queries and reporting dashboards.",
    after:
      "Automated medallion ETL pipelines in Microsoft Fabric & PySpark, cutting refresh latency across 14 KPI models.",
    chips: ["Microsoft Fabric", "PySpark", "Lakehouse", "SQL"],
  },
  rewrite: {
    label: "Bullet Rewriter",
    scoreLabel: "Impact Pass",
    scoreValue: "1-Click Apply",
    headline: "Rewrite weak bullets into outcome-led engineering statements",
    before: "Helped team move data from CSV files to cloud database.",
    after:
      "Architected incremental Dataflow ingestion with schema validation & automated anomaly alerts.",
    chips: ["Incremental Load", "Schema Checks", "Dataflow Gen2"],
  },
  export: {
    label: "PDF & DOCX",
    scoreLabel: "Preview Sync",
    scoreValue: "100% Match",
    headline: "Export ATS-clean PDF and editable DOCX matching live preview",
    before: "Generic multi-column template with broken parser tables.",
    after:
      "Single/balanced executive typography verified for clean local text extraction and recruiter review.",
    chips: ["PDF Export", "DOCX Export", "Zero PII Logs"],
  },
};

const INTERVIEW_ROLES: Record<
  InterviewRole,
  {
    label: string;
    badge: string;
    question: string;
    focus: string[];
    rubricNote: string;
  }
> = {
  fabric: {
    label: "Data Engineer",
    badge: "FABRIC • PYSPARK",
    question:
      "How would you design incremental Bronze-to-Gold ingestion in Microsoft Fabric with late-arriving records?",
    focus: ["Watermark Logic", "Delta MERGE", "Partition Strategy"],
    rubricNote:
      "Evaluates partitioning trade-offs, idempotency, and schema evolution without regenerating full transcripts.",
  },
  analytics: {
    label: "Power BI",
    badge: "DAX • SEMANTIC MODEL",
    question:
      "When would you choose Direct Lake over Import mode for a multi-billion row sales semantic model?",
    focus: ["Direct Lake", "Star Schema", "DAX Filter Context"],
    rubricNote:
      "Checks star-schema discipline, framing tradeoffs cleanly, and practical memory governance.",
  },
  cloud: {
    label: "Cloud & AI",
    badge: "PYTHON • ARCHITECTURE",
    question:
      "How do you control LLM latency, retries, and token spend in a production FastAPI microservice?",
    focus: ["Prompt Caching", "Bounded Retries", "Structured JSON"],
    rubricNote:
      "Scores fault isolation, timeout guards, and server-authoritative metering design.",
  },
};

function Interactive3DStage({
  children,
  accentColor,
}: {
  children: React.ReactNode;
  accentColor: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const rotateX = useSpring(rawX, { stiffness: 210, damping: 24, mass: 0.6 });
  const rotateY = useSpring(rawY, { stiffness: 210, damping: 24, mass: 0.6 });

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    rawX.set(-py * 8);
    rawY.set(px * 10);
  };

  const handleMouseLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 sm:p-5"
      style={{ perspective: "1300px" }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full opacity-20 blur-3xl"
        style={{ backgroundColor: accentColor }}
      />

      <motion.div
        style={
          prefersReducedMotion
            ? undefined
            : {
                rotateX,
                rotateY,
                transformStyle: "preserve-3d",
              }
        }
        className="relative will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
}

export default function ProductShowcase3D() {
  const [resumeTab, setResumeTab] = useState<ResumeTab>("ats");
  const [interviewRole, setInterviewRole] = useState<InterviewRole>("fabric");

  const activeResume = RESUME_TABS[resumeTab];
  const activeInterview = INTERVIEW_ROLES[interviewRole];

  return (
    <section
      id="career-engine-3d"
      className="border-t border-[#E5E7EB] bg-white px-4 py-14 sm:px-6 lg:py-20"
    >
      <div className="mx-auto max-w-[1200px]">
        {/* Section Intro */}
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <CanvasSectionHeader
            eyebrow="Flagship AI Career Suite"
            title="Two AI Engines Built To Get You Shortlisted"
            subtitle="From ATS-optimized resumes to adaptive mock technical interviews — inside one secure workspace."
            description="Interact with both live product previews below. Built with server-authoritative quota protection, deterministic parsing, and zero wasted token calls."
          />

          <div className="grid w-full grid-cols-1 gap-2.5 sm:flex sm:w-auto sm:shrink-0 sm:flex-wrap sm:gap-3">
            <Link
              href="/pricing"
              className="y2k-btn-secondary w-full justify-center px-5 py-2.5 text-sm sm:w-auto"
            >
              Compare Access Plans
            </Link>
            <Link
              href="/signup"
              className="y2k-btn-primary w-full justify-center px-5 py-2.5 text-sm sm:w-auto"
            >
              Create Free Account
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Two Side-by-Side Interactive Product Previews */}
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {/* PRODUCT 01: AI RESUME BUILDER */}
          <article className="y2k-card flex flex-col justify-between overflow-hidden p-5 sm:p-6">
            <div>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4361EE]">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#4F6DF5]">
                      Product 01 • Resume Studio
                    </span>
                    <h3 className="text-xl font-bold text-[#202658]">
                      AI Resume Builder
                    </h3>
                  </div>
                </div>
                <span className="rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#3B5BDB]">
                  ATS + DOCX
                </span>
              </div>

              <Interactive3DStage accentColor="#4361EE">
                <div
                  className="mb-3 flex flex-wrap items-center justify-between gap-2"
                  style={{ transform: "translateZ(30px)" }}
                >
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF2FF] px-3 py-1 text-[11px] font-semibold text-[#3B5BDB]">
                    <Sparkles className="h-3.5 w-3.5" />
                    {activeResume.scoreLabel}: {activeResume.scoreValue}
                  </div>

                  <div className="inline-flex flex-wrap gap-1 rounded-lg border border-[#E5E7EB] bg-white p-0.5">
                    {(["ats", "rewrite", "export"] as ResumeTab[]).map((key) => {
                      const active = resumeTab === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setResumeTab(key)}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                            active
                              ? "bg-[#202658] text-white"
                              : "text-[#4B5563] hover:text-[#202658]"
                          }`}
                        >
                          {RESUME_TABS[key].label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div
                  className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-sm"
                  style={{ transform: "translateZ(18px)" }}
                >
                  <p className="text-sm font-bold text-[#202658]">
                    {activeResume.headline}
                  </p>

                  <div className="mt-3 grid gap-2.5">
                    <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-rose-700">
                        Before
                      </span>
                      <p className="mt-0.5 text-xs text-rose-900/80 line-through">
                        {activeResume.before}
                      </p>
                    </div>
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                        AI Upgraded
                      </span>
                      <p className="mt-0.5 text-xs font-medium leading-relaxed text-[#111827]">
                        {activeResume.after}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {activeResume.chips.map((chip) => (
                      <span
                        key={chip}
                        className="rounded-md border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-medium text-[#202658]"
                      >
                        + {chip}
                      </span>
                    ))}
                  </div>
                </div>

                <div
                  className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#202658] px-3.5 py-2.5 text-xs font-medium text-white"
                  style={{ transform: "translateZ(36px)" }}
                >
                  <span className="flex items-center gap-1.5">
                    <FileCheck2 className="h-3.5 w-3.5 shrink-0 text-[#93C5FD]" />
                    Local PDF / DOCX extraction ready
                  </span>
                  <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wider text-[#93C5FD]">
                    Hash Cached
                  </span>
                </div>
              </Interactive3DStage>

              <ul className="mt-5 grid gap-2 text-xs text-[#374151] sm:grid-cols-2">
                {[
                  "PDF & DOCX local parsing first",
                  "ATS gap & missing-skill breakdown",
                  "Bullet improvement aligned to JD",
                  "Preview-accurate PDF & DOCX export",
                ].map((point) => (
                  <li key={point} className="flex items-center gap-2 font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#4361EE]" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 flex flex-col gap-2.5 border-t border-[#E5E7EB] pt-5 sm:flex-row sm:items-center sm:gap-3">
              <Link
                href="/dashboard/ai-resume-builder"
                className="y2k-btn-primary w-full justify-center px-5 py-2.5 text-sm sm:flex-1"
              >
                Open Resume Builder
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login?next=%2Fdashboard%2Fai-resume-builder"
                className="y2k-btn-secondary w-full justify-center px-4 py-2.5 text-sm sm:w-auto"
              >
                Student Sign In
              </Link>
            </div>
          </article>

          {/* PRODUCT 02: AI INTERVIEW COACH */}
          <article className="y2k-card flex flex-col justify-between overflow-hidden p-5 sm:p-6">
            <div>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4361EE]">
                    <Mic className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#4F6DF5]">
                      Product 02 • Interview Studio
                    </span>
                    <h3 className="text-xl font-bold text-[#202658]">
                      AI Interview Coach
                    </h3>
                  </div>
                </div>
                <span className="rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#3B5BDB]">
                  Minute Metered
                </span>
              </div>

              <Interactive3DStage accentColor="#4F6DF5">
                <div
                  className="mb-3 flex flex-wrap items-center justify-between gap-2"
                  style={{ transform: "translateZ(30px)" }}
                >
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF2FF] px-3 py-1 text-[11px] font-semibold text-[#3B5BDB]">
                    <Clock className="h-3.5 w-3.5" />
                    Active Time Only
                  </div>

                  <div className="inline-flex flex-wrap gap-1 rounded-lg border border-[#E5E7EB] bg-white p-0.5">
                    {(["fabric", "analytics", "cloud"] as InterviewRole[]).map((key) => {
                      const active = interviewRole === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setInterviewRole(key)}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                            active
                              ? "bg-[#202658] text-white"
                              : "text-[#4B5563] hover:text-[#202658]"
                          }`}
                        >
                          {INTERVIEW_ROLES[key].label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div
                  className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-sm"
                  style={{ transform: "translateZ(18px)" }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-md bg-[#EEF2FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#3B5BDB]">
                      {activeInterview.badge}
                    </span>
                    <span className="text-[11px] font-medium text-[#64748B]">
                      Bank + Adaptive Follow-up
                    </span>
                  </div>

                  <div className="mt-3 rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] p-3">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#4F6DF5]">
                      Interviewer Prompt
                    </span>
                    <p className="mt-1 text-xs font-semibold leading-relaxed text-[#202658] sm:text-sm">
                      “{activeInterview.question}”
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {activeInterview.focus.map((item) => (
                      <span
                        key={item}
                        className="rounded-md border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-medium text-[#202658]"
                      >
                        ✓ {item}
                      </span>
                    ))}
                  </div>

                  <div className="mt-3 rounded-lg border border-[#C7D2FE] bg-[#EEF2FF]/60 p-2.5 text-xs leading-relaxed text-[#374151]">
                    <span className="font-semibold text-[#202658]">
                      Coach Evaluation:{" "}
                    </span>
                    {activeInterview.rubricNote}
                  </div>
                </div>

                <div
                  className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#202658] px-3.5 py-2.5 text-xs font-medium text-white"
                  style={{ transform: "translateZ(36px)" }}
                >
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#93C5FD]" />
                    No idle billing • Compact rolling context
                  </span>
                  <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wider text-[#93C5FD]">
                    Final Report
                  </span>
                </div>
              </Interactive3DStage>

              <ul className="mt-5 grid gap-2 text-xs text-[#374151] sm:grid-cols-2">
                {[
                  "Role & seniority question bank",
                  "Adaptive per-turn evaluation",
                  "Server-authoritative minute lock",
                  "Structured end-of-session report",
                ].map((point) => (
                  <li key={point} className="flex items-center gap-2 font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#4361EE]" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 flex flex-col gap-2.5 border-t border-[#E5E7EB] pt-5 sm:flex-row sm:items-center sm:gap-3">
              <Link
                href="/dashboard/interview"
                className="y2k-btn-primary w-full justify-center px-5 py-2.5 text-sm sm:flex-1"
              >
                Launch Interview Coach
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login?next=%2Fdashboard%2Finterview"
                className="y2k-btn-secondary w-full justify-center px-4 py-2.5 text-sm sm:w-auto"
              >
                Student Sign In
              </Link>
            </div>
          </article>
        </div>

        {/* Bottom Account Strip */}
        <div className="mt-8 grid items-center gap-5 rounded-2xl bg-gradient-to-br from-[#0B102E] via-[#172259] to-[#243B94] p-6 text-white shadow-lg md:grid-cols-[1.2fr_auto] md:p-7">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 text-[#93C5FD]">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
                Integrated Into Your Nitya CloudTech Account
              </p>
              <p className="mt-1 text-base font-bold text-white sm:text-lg">
                Students unlock both AI tools inside their dashboard via cohort
                access, trials, or plans.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Link
              href="/pricing"
              className="inline-flex h-[44px] w-full items-center justify-center rounded-full bg-white px-5 text-xs font-semibold uppercase tracking-wider text-[#202658] shadow-sm transition hover:bg-[#EEF2FF] sm:w-auto"
            >
              View Plans &amp; Trials
            </Link>
            <Link
              href="/programs"
              className="inline-flex h-[44px] w-full items-center justify-center rounded-full border border-white/30 px-5 text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-white/10 sm:w-auto"
            >
              Explore Programs
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
