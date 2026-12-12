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
  TrendingUp,
} from "lucide-react";
import {
  CanvasSectionHeader,
  NeonSuperscriptTag,
  PurpleCollagePill,
} from "@/Components/y2k/Y2KPrimitives";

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

/**
 * GPU-composited 3D perspective stage using Framer Motion values directly
 * so pointer movement tilts depth layers at 60fps with zero React re-renders.
 */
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
    rawX.set(-py * 10);
    rawY.set(px * 12);
  };

  const handleMouseLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative overflow-hidden rounded-2xl border-2 border-[#111111] bg-[#FAF8FF] p-4 sm:p-6"
      style={{ perspective: "1300px" }}
    >
      {/* Subtle 3D Grid Floor Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full blur-3xl opacity-55"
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
      className="relative border-t-[1.5px] border-[#111111] bg-white px-5 py-16 sm:px-8 lg:py-20"
    >
      <div className="mx-auto max-w-7xl">
        {/* Section Intro */}
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <CanvasSectionHeader
            eyebrow="Flagship AI Career Suite"
            title="two AI engines built to get you shortlisted"
            tag="(3D studio)"
            subtitle="From ATS-optimized resumes to adaptive mock technical interviews — inside one secure workspace."
            description="Interact with both live product previews below. Built with server-authoritative quota protection, deterministic parsing, and zero wasted token calls."
          />

          <div className="flex shrink-0 flex-wrap gap-3">
            <Link href="/pricing" className="y2k-btn-secondary px-5 py-3 text-xs uppercase tracking-wider">
              Compare Access Plans
            </Link>
            <Link href="/signup" className="y2k-btn-accent px-5 py-3 text-xs uppercase tracking-wider">
              Create Free Account
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Two Side-by-Side Interactive 3D Product Advertisements */}
        <div className="mt-12 grid gap-8 lg:grid-cols-2">
          {/* PRODUCT 01: AI RESUME BUILDER */}
          <article className="y2k-card flex flex-col justify-between overflow-hidden p-5 sm:p-7">
            <div>
              {/* Card Top Meta */}
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border-[1.5px] border-[#111111] bg-[#7CFF00] text-[#111111]">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="font-y2k-mono block text-[10px] font-bold uppercase tracking-widest text-[#6D28D9]">
                      PRODUCT 01 • RESUME STUDIO
                    </span>
                    <h3 className="font-jakarta text-xl font-extrabold text-[#111111] sm:text-2xl">
                      AI Resume Builder
                    </h3>
                  </div>
                </div>
                <NeonSuperscriptTag>ATS + DOCX</NeonSuperscriptTag>
              </div>

              {/* 3D Interactive Stage */}
              <Interactive3DStage accentColor="#7CFF00">
                {/* Floating Top-Right 3D Layer */}
                <div
                  className="mb-3 flex flex-wrap items-center justify-between gap-2"
                  style={{ transform: "translateZ(36px)" }}
                >
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-[#111111] bg-[#7CFF00] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#111111] shadow-[2px_2px_0_#111111]">
                    <Sparkles className="h-3 w-3" />
                    {activeResume.scoreLabel}: {activeResume.scoreValue}
                  </div>

                  {/* Interactive Tab Switcher inside 3D stage */}
                  <div className="inline-flex rounded-lg border border-[#111111] bg-white p-0.5">
                    {(["ats", "rewrite", "export"] as ResumeTab[]).map((key) => {
                      const active = resumeTab === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setResumeTab(key)}
                          className={`rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition ${
                            active
                              ? "bg-[#111111] text-[#7CFF00]"
                              : "text-[#4A4A5A] hover:text-[#111111]"
                          }`}
                        >
                          {RESUME_TABS[key].label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Mid 3D Document Card */}
                <div
                  className="rounded-xl border-2 border-[#111111] bg-white p-4 shadow-[6px_6px_0_#111111]"
                  style={{ transform: "translateZ(20px)" }}
                >
                  <p className="font-jakarta text-sm font-extrabold text-[#111111]">
                    {activeResume.headline}
                  </p>

                  {/* Before / After Diff Preview */}
                  <div className="mt-3 grid gap-2.5">
                    <div className="rounded-lg border border-dashed border-[#111111]/30 bg-[#FAF8FF] p-2.5">
                      <span className="font-y2k-mono block text-[9px] font-bold uppercase tracking-wider text-[#6B6B7A]">
                        ORIGINAL DRAFT
                      </span>
                      <p className="mt-1 text-xs text-[#4A4A5A] line-through">
                        {activeResume.before}
                      </p>
                    </div>

                    <div className="rounded-lg border-[1.5px] border-[#111111] bg-[#F3ECFF] p-3 shadow-[3px_3px_0_#7CFF00]">
                      <span className="font-y2k-mono inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-[#6D28D9]">
                        <TrendingUp className="h-3 w-3" />
                        OPTIMIZED OUTPUT
                      </span>
                      <p className="mt-1 text-xs font-semibold leading-relaxed text-[#111111]">
                        {activeResume.after}
                      </p>
                    </div>
                  </div>

                  {/* Skill Match Chips */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {activeResume.chips.map((chip) => (
                      <span
                        key={chip}
                        className="rounded-md border border-[#111111] bg-[#FAF8FF] px-2 py-0.5 font-y2k-mono text-[10px] font-bold text-[#111111]"
                      >
                        + {chip}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Elevated Front Status Pill */}
                <div
                  className="mt-3 flex items-center justify-between rounded-xl border border-[#111111] bg-[#111111] px-3.5 py-2 text-[11px] font-semibold text-white"
                  style={{ transform: "translateZ(42px)" }}
                >
                  <span className="flex items-center gap-1.5">
                    <FileCheck2 className="h-3.5 w-3.5 text-[#7CFF00]" />
                    Local PDF / DOCX extraction ready
                  </span>
                  <span className="font-y2k-mono text-[10px] text-[#7CFF00]">
                    HASH CACHED
                  </span>
                </div>
              </Interactive3DStage>

              {/* Key Capabilities */}
              <ul className="mt-6 grid gap-2 text-xs text-[#4A4A5A] sm:grid-cols-2">
                {[
                  "PDF & DOCX local parsing first",
                  "ATS gap & missing-skill breakdown",
                  "Bullet improvement aligned to JD",
                  "Preview-accurate PDF & DOCX export",
                ].map((point) => (
                  <li key={point} className="flex items-center gap-2 font-medium text-[#111111]">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#6D28D9]" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* CTAs */}
            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#111111]/15 pt-5">
              <Link
                href="/dashboard/ai-resume-builder"
                className="y2k-btn-accent flex-1 justify-center px-5 py-3 text-xs uppercase tracking-wider"
              >
                Open Resume Builder
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login?next=%2Fdashboard%2Fai-resume-builder"
                className="y2k-btn-secondary px-4 py-3 text-xs uppercase tracking-wider"
              >
                Student Sign In
              </Link>
            </div>
          </article>

          {/* PRODUCT 02: AI INTERVIEW COACH */}
          <article className="y2k-card-lavender flex flex-col justify-between overflow-hidden p-5 sm:p-7">
            <div>
              {/* Card Top Meta */}
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border-[1.5px] border-[#111111] bg-[#111111] text-[#7CFF00]">
                    <Mic className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="font-y2k-mono block text-[10px] font-bold uppercase tracking-widest text-[#6D28D9]">
                      PRODUCT 02 • VOICE &amp; TEXT COACH
                    </span>
                    <h3 className="font-jakarta text-xl font-extrabold text-[#111111] sm:text-2xl">
                      AI Interview Coach
                    </h3>
                  </div>
                </div>
                <PurpleCollagePill>MINUTE METERED</PurpleCollagePill>
              </div>

              {/* 3D Interactive Stage */}
              <Interactive3DStage accentColor="#9B6BFF">
                {/* Role Switcher Layer */}
                <div
                  className="mb-3 flex flex-wrap items-center justify-between gap-2"
                  style={{ transform: "translateZ(36px)" }}
                >
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-[#111111] bg-[#111111] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#7CFF00]">
                    <Clock className="h-3 w-3" />
                    ACTIVE TIME ONLY
                  </div>

                  <div className="inline-flex rounded-lg border border-[#111111] bg-white p-0.5">
                    {(["fabric", "analytics", "cloud"] as InterviewRole[]).map((key) => {
                      const active = interviewRole === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setInterviewRole(key)}
                          className={`rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition ${
                            active
                              ? "border border-[#111111] bg-[#7CFF00] text-[#111111]"
                              : "text-[#4A4A5A] hover:text-[#111111]"
                          }`}
                        >
                          {INTERVIEW_ROLES[key].label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Mid 3D Interview Session Card */}
                <div
                  className="rounded-xl border-2 border-[#111111] bg-white p-4 shadow-[6px_6px_0_#9B6BFF]"
                  style={{ transform: "translateZ(20px)" }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-y2k-mono rounded border border-[#111111] bg-[#F3ECFF] px-2 py-0.5 text-[10px] font-bold text-[#6D28D9]">
                      {activeInterview.badge}
                    </span>
                    <span className="font-y2k-mono text-[10px] font-bold text-[#4A4A5A]">
                      BANK + ADAPTIVE FOLLOW-UP
                    </span>
                  </div>

                  <div className="mt-3 rounded-lg border-[1.5px] border-[#111111] bg-[#FAF8FF] p-3">
                    <span className="font-y2k-mono block text-[9px] font-bold uppercase tracking-wider text-[#6D28D9]">
                      INTERVIEWER PROMPT
                    </span>
                    <p className="font-jakarta mt-1 text-xs font-bold leading-relaxed text-[#111111] sm:text-sm">
                      “{activeInterview.question}”
                    </p>
                  </div>

                  {/* Rubric Focus Pills */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {activeInterview.focus.map((item) => (
                      <span
                        key={item}
                        className="rounded-md border border-[#111111] bg-[#7CFF00]/35 px-2 py-0.5 font-y2k-mono text-[10px] font-bold text-[#111111]"
                      >
                        ✓ {item}
                      </span>
                    ))}
                  </div>

                  {/* Floating Rubric Insight Box */}
                  <div className="mt-3 rounded-lg border border-[#111111]/25 bg-[#F3ECFF]/70 p-2.5 text-[11px] leading-relaxed text-[#111111]">
                    <span className="font-bold text-[#6D28D9]">Coach Evaluation: </span>
                    {activeInterview.rubricNote}
                  </div>
                </div>

                {/* Elevated Bottom Status Bar */}
                <div
                  className="mt-3 flex items-center justify-between rounded-xl border border-[#111111] bg-[#7CFF00] px-3.5 py-2 text-[11px] font-bold text-[#111111]"
                  style={{ transform: "translateZ(42px)" }}
                >
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    No idle billing • Compact rolling context
                  </span>
                  <span className="font-y2k-mono text-[10px]">FINAL REPORT</span>
                </div>
              </Interactive3DStage>

              {/* Key Capabilities */}
              <ul className="mt-6 grid gap-2 text-xs text-[#111111] sm:grid-cols-2">
                {[
                  "Role & seniority question bank",
                  "Adaptive per-turn evaluation",
                  "Server-authoritative minute lock",
                  "Structured end-of-session report",
                ].map((point) => (
                  <li key={point} className="flex items-center gap-2 font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#6D28D9]" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* CTAs */}
            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#111111]/15 pt-5">
              <Link
                href="/dashboard/interview"
                className="y2k-btn-primary flex-1 justify-center px-5 py-3 text-xs uppercase tracking-wider"
              >
                Launch Interview Coach
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login?next=%2Fdashboard%2Finterview"
                className="y2k-btn-secondary px-4 py-3 text-xs uppercase tracking-wider"
              >
                Student Sign In
              </Link>
            </div>
          </article>
        </div>

        {/* Full-Width Career Loop Strip */}
        <div className="mt-8 grid items-center gap-4 rounded-2xl border-2 border-[#111111] bg-[#111111] p-5 text-white shadow-[6px_6px_0_#C9B3FF] md:grid-cols-[1.2fr_auto] md:p-6">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#111111] bg-[#7CFF00] text-[#111111]">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <p className="font-y2k-mono text-[11px] font-bold uppercase tracking-widest text-[#7CFF00]">
                Integrated Into Your Nitya CloudTech Account
              </p>
              <p className="font-jakarta mt-1 text-base font-bold text-white sm:text-lg">
                Students unlock both AI tools inside their dashboard via cohort access, trials, or plans.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/pricing"
              className="y2k-btn-accent px-5 py-2.5 text-xs uppercase tracking-wider"
            >
              View Plans &amp; Trials
            </Link>
            <Link
              href="/programs"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white/30 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-white/10"
            >
              Explore Programs
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
