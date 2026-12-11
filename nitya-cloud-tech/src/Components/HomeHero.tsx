"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  Code2,
  Layers,
  Rocket,
} from "lucide-react";
import {
  DraggableSticker,
  NeonSuperscriptTag,
  TextSelectionHighlight,
} from "@/Components/y2k/Y2KPrimitives";

const steps = [
  {
    code: "STEP_01",
    title: "Learn",
    icon: BookOpen,
    accent: "#7CFF00",
    summary:
      "Instructor-led training in Microsoft Fabric, Databricks, Snowflake, AWS, and Agentic AI.",
  },
  {
    code: "STEP_02",
    title: "Build",
    icon: Code2,
    accent: "#8AB8FE",
    summary:
      "Architect lakehouses, ETL pipelines, and production-grade analytics portfolios with mentorship.",
  },
  {
    code: "STEP_03",
    title: "Deploy",
    icon: Rocket,
    accent: "#C9B3FF",
    summary:
      "Prepare for certifications, technical interviews, and cloud engineering roles with real support.",
  },
];

const serviceLanes = [
  {
    label: "Live Cohort Programs",
    href: "/programs/live",
    icon: Layers,
    badge: "TRAINING",
  },
  {
    label: "Cloud & Data Consulting",
    href: "/consulting",
    icon: Building2,
    badge: "ENTERPRISE",
  },
  {
    label: "Hire Pre-Trained Talent",
    href: "/hire-talent",
    icon: Briefcase,
    badge: "HIRING",
  },
];

export default function HomeHero() {
  return (
    <section className="relative overflow-hidden px-5 pb-14 pt-10 sm:px-8 lg:pb-16 lg:pt-14">
      {/* Ambient inverted-triangle lavender glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-[440px] w-full max-w-6xl -translate-x-1/2 bg-[#C9B3FF]/75 blur-[40px]"
        style={{ clipPath: "polygon(0% 0%, 100% 0%, 54% 100%, 46% 100%)" }}
      />

      <div className="relative mx-auto max-w-7xl">
        {/* Desktop floating draggable stickers (Aditya & Akash only) */}
        <DraggableSticker
          src="/team_members/aditya-chandak.webp"
          alt="Aditya Chandak"
          label="LEAD MENTOR"
          initialRotate={-6}
          className="absolute right-0 top-4 z-20 hidden md:block"
        />
        <DraggableSticker
          src="/team_members/akash-chandak.webp"
          alt="Akash Chandak"
          label="TECH ARCHITECT"
          initialRotate={7}
          className="absolute bottom-6 left-0 z-20 hidden lg:block"
        />

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="relative z-10 mx-auto max-w-7xl"
        >
        <div className="mx-auto max-w-[820px] text-center">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <TextSelectionHighlight>
              TRAINING • CONSULTING • TALENT
            </TextSelectionHighlight>
          </div>

          <h1 className="font-jakarta mt-6 text-4xl font-extrabold tracking-[-0.04em] text-[#111111] sm:text-6xl lg:leading-[1.03]">
            build job-ready data &amp; AI capability{" "}
            <NeonSuperscriptTag>(v2.0)</NeonSuperscriptTag>
          </h1>

          <p className="font-editorial mt-3 text-3xl font-normal italic tracking-normal text-[#111111] sm:text-5xl">
            From live mentorship to real production outcomes.
          </p>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#4A4A5A] sm:text-lg">
            Master{" "}
            <strong className="font-bold text-[#111111]">
              Microsoft Fabric, Power BI, Databricks, Python &amp; AI/ML
            </strong>{" "}
            through hands-on projects—or partner with us to hire vetted talent
            and ship enterprise data solutions.
          </p>

          {/* 3 CTAs */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/programs/live"
              className="y2k-btn-primary px-6 py-3 text-xs uppercase tracking-wider"
            >
              EXPLORE LIVE PROGRAMS
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/contact?type=consulting"
              className="y2k-btn-accent px-6 py-3 text-xs uppercase tracking-wider"
            >
              BOOK FREE CONSULTATION
            </Link>
            <Link
              href="/hire-talent"
              className="y2k-btn-secondary px-6 py-3 text-xs uppercase tracking-wider"
            >
              HIRE TALENT
            </Link>
          </div>

          {/* Mobile draggable sticker strip (< md) */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-4 md:hidden">
            <DraggableSticker
              src="/team_members/aditya-chandak.webp"
              alt="Aditya Chandak"
              label="MENTOR"
              initialRotate={-4}
              compact
            />
            <DraggableSticker
              src="/team_members/akash-chandak.webp"
              alt="Akash Chandak"
              label="ARCHITECT"
              initialRotate={4}
              compact
            />
          </div>

          {/* Trust micro-strip */}
          <div className="font-y2k-mono mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] font-bold uppercase tracking-wider text-[#111111]">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#111111]" />
              500+ Learners Trained
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#111111]" />
              Live Architecture Reviews
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#111111]" />
              Cert &amp; Job Readiness
            </span>
          </div>
        </div>

        {/* 3-Column Learn / Build / Deploy Cards */}
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <div key={step.code} className="y2k-card p-5 text-left">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-y2k-mono rounded border border-[#111111] bg-[#FAF8FF] px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#111111]">
                    {step.code}
                  </span>
                  <div
                    className="flex h-9 w-9 items-center justify-center rounded-lg border-[1.5px] border-[#111111]"
                    style={{ backgroundColor: step.accent }}
                  >
                    <Icon className="h-4 w-4 text-[#111111]" />
                  </div>
                </div>
                <h2 className="font-jakarta mt-4 text-xl font-extrabold tracking-tight text-[#111111]">
                  {step.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#4A4A5A]">
                  {step.summary}
                </p>
              </div>
            );
          })}
        </div>

        {/* Bottom row: 3 Quick Service Lanes + Micro-Collage */}
        <div className="mt-6 grid items-center gap-4 lg:grid-cols-[1.45fr_0.55fr]">
          <div className="grid gap-3 sm:grid-cols-3">
            {serviceLanes.map((lane) => {
              const Icon = lane.icon;
              return (
                <Link
                  key={lane.href}
                  href={lane.href}
                  className="y2k-card flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#111111] bg-[#FAF8FF]">
                      <Icon className="h-4 w-4 text-[#111111]" />
                    </div>
                    <div>
                      <span className="font-y2k-mono block text-[9px] font-bold uppercase tracking-wider text-[#4A4A5A]">
                        {lane.badge}
                      </span>
                      <span className="text-xs font-bold text-[#111111]">
                        {lane.label}
                      </span>
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#111111]" />
                </Link>
              );
            })}
          </div>

          {/* Bottom-right micro-collage */}
          <div className="y2k-card flex items-center gap-3 p-3">
            <img
              src="/images/IT_roles.webp"
              alt="Cloud and data engineering roles"
              className="h-14 w-16 shrink-0 rounded-lg border border-[#111111] object-cover"
            />
            <div className="min-w-0">
              <span className="font-y2k-mono inline-block rounded border border-[#111111] bg-[#7CFF00] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#111111]">
                LIVE BATCHES
              </span>
              <p className="font-y2k-mono mt-1.5 text-[11px] font-bold tracking-wider text-[#111111]">
                #JOB_READY
              </p>
              <p className="text-[11px] text-[#4A4A5A]">
                Fabric • Databricks • AI
              </p>
            </div>
          </div>
        </div>
      </motion.div>
      </div>
    </section>
  );
}
