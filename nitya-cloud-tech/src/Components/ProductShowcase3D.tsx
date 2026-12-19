"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  Layers,
  Mic,
  Play,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";

const RESUME_HIGHLIGHTS = [
  "ATS + DOCX Support",
  "Role Fit Check",
  "Bullet Rewriter",
];

const INTERVIEW_HIGHLIGHTS = [
  { label: "Active Time Only", icon: Clock },
  { label: "No Idle Billing", icon: ShieldCheck },
  { label: "Structured Report", icon: TrendingUp },
];

export default function ProductShowcase3D() {
  const router = useRouter();
  const [sessionUser, setSessionUser] = useState<{ email: string; role: string } | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/session", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { success?: boolean; user?: { email: string; role: string } } | null) => {
        if (!active) return;
        setSessionUser(json?.success && json.user ? json.user : null);
        setSessionLoaded(true);
      })
      .catch(() => {
        if (active) {
          setSessionUser(null);
          setSessionLoaded(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const interviewTargetForRole = (role?: string) =>
    role === "ADMIN" || role === "SUPER_ADMIN"
      ? "/admin/ai-interview-coach"
      : "/dashboard/interview";

  const seeHowItWorksHref = sessionUser
    ? interviewTargetForRole(sessionUser.role)
    : "/login?next=/dashboard/interview";

  const handleSeeHowItWorksClick = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (sessionLoaded) return;
    e.preventDefault();
    try {
      const res = await fetch("/api/session", { cache: "no-store" });
      const json = res.ok
        ? ((await res.json()) as { success?: boolean; user?: { email: string; role: string } })
        : null;
      if (json?.success && json.user) {
        router.push(interviewTargetForRole(json.user.role));
        return;
      }
    } catch {
      // fall through to login
    }
    router.push("/login?next=/dashboard/interview");
  };

  return (
    <section
      id="ai-career-suite"
      className="relative overflow-hidden bg-gradient-to-b from-[#F8FAFF] via-[#FFFFFF] to-[#F5F7FF] px-4 py-16 sm:px-6 lg:px-8 lg:py-22"
    >
      {/* Subtle ambient background accents matching the site palette */}
      <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-[#E0E7FF]/55 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 top-20 h-72 w-72 rounded-full bg-[#EDE9FE]/55 blur-3xl" />

      <div className="relative mx-auto max-w-[1200px]">
        {/* Section Header */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.2em] text-[#475569]">
            <span className="h-px w-8 bg-[#CBD5E1]" />
            <span>Flagship AI Career Suite</span>
            <span className="h-px w-8 bg-[#CBD5E1]" />
          </div>

          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-[#111827] sm:text-4xl lg:text-[42px] lg:leading-[1.15]">
            Two AI Engines Built to Get You{" "}
            <span className="relative inline-block text-[#4361EE]">
              Shortlisted
              <Sparkles className="absolute -right-5 -top-2 h-4 w-4 text-[#4361EE]" />
            </span>
          </h2>

          <p className="mx-auto mt-3.5 max-w-2xl text-sm leading-relaxed text-[#4B5563] sm:text-base">
            From ATS-optimized resumes to adaptive mock technical interviews — inside one
            secure workspace.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/signup"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#4361EE] px-6 text-sm font-semibold text-[#FFFFFF] shadow-[0_8px_20px_rgba(67,97,238,0.28)] transition hover:-translate-y-0.5 hover:bg-[#3451D1]"
            >
              Create Free Account
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href={seeHowItWorksHref}
              onClick={handleSeeHowItWorksClick}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-5 text-sm font-semibold text-[#111827] shadow-sm transition hover:border-[#4361EE] hover:text-[#4361EE]"
            >
              <Play className="h-3.5 w-3.5 fill-current text-[#4361EE]" />
              See How It Works
            </Link>
          </div>
        </div>

        {/* 2-Column Flagship Product Cards */}
        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          {/* PRODUCT 01: AI Resume Builder */}
          <motion.article
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.35 }}
            className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-[0_10px_30px_rgba(15,23,42,0.05)]"
          >
            <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#EEF2FF] blur-2xl" />

            <div className="relative grid gap-6 sm:grid-cols-[1fr_1.05fr] sm:items-center">
              {/* Left Copy */}
              <div>
                <div className="inline-flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EEF2FF] text-[#4361EE]">
                    <FileText className="h-4 w-4" />
                  </span>
                  <span className="rounded-full bg-[#F1F5F9] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#4361EE]">
                    Product 01
                  </span>
                </div>

                <h3 className="mt-3 text-2xl font-extrabold tracking-tight text-[#111827]">
                  AI Resume <span className="text-[#4361EE]">Builder</span>
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#4B5563] sm:text-sm">
                  Create professional, ATS-friendly resumes in minutes with structured AI
                  editing and live layout preview.
                </p>

                <ul className="mt-4 space-y-2 text-xs font-medium text-[#374151]">
                  {[
                    "ATS Score & Keyword Matching",
                    "AI-Powered Content Suggestions",
                    "Multiple Professional Templates",
                    "Export to PDF & DOCX",
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4361EE]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Right Resume Illustration */}
              <div className="flex items-center justify-center rounded-xl bg-gradient-to-br from-[#F8FAFF] to-[#EEF2FF]/70 p-4">
                <Image
                  src="/images/resume.png"
                  alt="AI Resume Builder ATS analysis and template preview"
                  width={420}
                  height={420}
                  className="h-auto w-full max-w-[230px] object-contain drop-shadow-[0_12px_24px_rgba(67,97,238,0.14)] transition duration-300 hover:scale-[1.03]"
                />
              </div>
            </div>

            {/* Card Footer Highlights + CTA */}
            <div className="relative mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {RESUME_HIGHLIGHTS.map((label) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] font-semibold text-[#475569]"
                  >
                    <FileCheck2 className="h-3 w-3 text-[#4361EE]" />
                    {label}
                  </span>
                ))}
              </div>

              <Link
                href="/dashboard/ai-resume-builder"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#4361EE] px-4 text-xs font-semibold text-[#FFFFFF] shadow-sm transition hover:bg-[#3451D1]"
              >
                Open Resume Builder
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </motion.article>

          {/* PRODUCT 02: AI Interview Coach */}
          <motion.article
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.35, delay: 0.08 }}
            className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-[0_10px_30px_rgba(15,23,42,0.05)]"
          >
            <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#EDE9FE] blur-2xl" />

            <div className="relative grid gap-6 sm:grid-cols-[1fr_1.05fr] sm:items-center">
              {/* Left Copy */}
              <div>
                <div className="inline-flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EEF2FF] text-[#4361EE]">
                    <Mic className="h-4 w-4" />
                  </span>
                  <span className="rounded-full bg-[#F1F5F9] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#4361EE]">
                    Product 02
                  </span>
                </div>

                <h3 className="mt-3 text-2xl font-extrabold tracking-tight text-[#111827]">
                  AI <span className="text-[#4361EE]">Interview Coach</span>
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#4B5563] sm:text-sm">
                  Practice real interview questions, get adaptive follow-ups, and improve
                  with structured rubric insights.
                </p>

                <ul className="mt-4 space-y-2 text-xs font-medium text-[#374151]">
                  {[
                    "Role-based Question Bank",
                    "Real-time AI Feedback",
                    "Behavioral & Technical Practice",
                    "Performance & Improvement Report",
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4361EE]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Right Interviewer Illustration */}
              <div className="flex items-center justify-center rounded-xl bg-gradient-to-br from-[#F8FAFF] to-[#EDE9FE]/70 p-4">
                <Image
                  src="/icons/interviewer.png"
                  alt="AI Interview Coach mock interview and rubric feedback preview"
                  width={420}
                  height={420}
                  className="h-auto w-full max-w-[230px] object-contain drop-shadow-[0_12px_24px_rgba(67,97,238,0.14)] transition duration-300 hover:scale-[1.03]"
                />
              </div>
            </div>

            {/* Card Footer Highlights + CTA */}
            <div className="relative mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {INTERVIEW_HIGHLIGHTS.map(({ label, icon: Icon }) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] font-semibold text-[#475569]"
                  >
                    <Icon className="h-3 w-3 text-[#4361EE]" />
                    {label}
                  </span>
                ))}
              </div>

              <Link
                href="/dashboard/interview"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#4361EE] px-4 text-xs font-semibold text-[#FFFFFF] shadow-sm transition hover:bg-[#3451D1]"
              >
                Launch Interview Coach
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </motion.article>
        </div>

        {/* Bottom Integrated Account Banner */}
        <div className="mt-8 grid items-center gap-5 rounded-2xl bg-gradient-to-r from-[#0F172A] via-[#1E1B4B] to-[#243B94] p-6 text-[#FFFFFF] shadow-lg md:grid-cols-[1.2fr_auto] md:p-7">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFFFFF]/10 text-[#93C5FD]">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#93C5FD]">
                Integrated Into Your Nitya CloudTech Account
              </p>
              <p className="mt-1 text-base font-bold text-[#FFFFFF] sm:text-lg">
                Access, track, and improve across both tools — in{" "}
                <span className="underline decoration-[#818CF8] decoration-2 underline-offset-4">
                  one place
                </span>
                .
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Link
              href="/pricing"
              className="inline-flex h-11 items-center justify-center rounded-xl bg-[#FFFFFF] px-5 text-xs font-bold text-[#111827] shadow-sm transition hover:bg-[#EEF2FF]"
            >
              View Plans &amp; Trials
            </Link>
            <Link
              href="/programs"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-[#FFFFFF]/30 px-5 text-xs font-bold text-[#FFFFFF] transition hover:bg-[#FFFFFF]/10"
            >
              Explore Programs
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
