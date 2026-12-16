"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Calendar, ChevronRight, FileText, Mic, Star } from "lucide-react";
import SkeletonImage from "@/Components/SkeletonImage";
import { AnimatedHeading } from "@/Components/motion/AnimatedHeading";
import { AnimatedCounter } from "@/Components/motion/AnimatedCounter";

const HERO_PHRASES = [
  "that turns into real outcomes.",
  "that ships production pipelines.",
  "that launches data & AI careers.",
  "that powers enterprise delivery.",
];

const HERO_LEAD_WORDS = ["Build", "Practical", "Tech", "Capability"];

const outcomeStories = [
  {
    name: "Faiys",
    role: "SYSTEM & DATA ANALYST",
    current: "Currently, Fabric Data Engineer (Australia)",
    avatar: "/images/placed_students/placed1.webp",
    track: "Microsoft Fabric & Lakehouse",
  },
  {
    name: "Akash Mali",
    role: "DATA GRADUATE",
    current: "Currently, Data Engineer at Key Dynamics Solutions",
    avatar: "/images/placed_students/placed2.webp",
    track: "PySpark & Cloud ETL",
  },
  {
    name: "Subhradyuti Jana",
    role: "ANALYTICS TRAINEE",
    current: "Currently, Data Analyst at Nitya CloudTech",
    avatar: "/images/placed_students/placed3.webp",
    track: "SQL & Power BI Modeling",
  },
];

export default function HomeHero() {
  const [storyIdx, setStoryIdx] = useState(0);
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [rating, setRating] = useState(0);
  const [tilt, setTilt] = useState<{ x: number; y: number } | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);
  const tiltRef = useRef<HTMLDivElement | null>(null);
  const story = outcomeStories[storyIdx];

  useEffect(() => {
    const timer = setInterval(() => {
      setStoryIdx((prev) => (prev + 1) % outcomeStories.length);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setPhraseIdx((prev) => (prev + 1) % HERO_PHRASES.length);
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      const id = requestAnimationFrame(() => setRating(4.9));
      return () => cancelAnimationFrame(id);
    }

    const duration = 1800;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setRating(Number((4.9 * eased).toFixed(1)));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Pointer-following ambient light (desktop, fine pointer, reduced-motion safe).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduced) return;

    let raf = 0;
    const onMove = (event: PointerEvent) => {
      const el = glowRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const nx = ((event.clientX - rect.left) / rect.width) * 100;
      const ny = ((event.clientY - rect.top) / rect.height) * 100;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        el.style.setProperty("--mx-pct", `${nx}%`);
        el.style.setProperty("--my-pct", `${ny}%`);
      });
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const handleTilt = (event: React.PointerEvent) => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const el = tiltRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: Number((-py * 6).toFixed(2)), y: Number((px * 6).toFixed(2)) });
  };

  return (
    <section className="relative overflow-hidden bg-white px-4 pb-14 pt-10 sm:px-6 lg:pb-20 lg:pt-16">
      {/* Premium 3D background: aurora gradient + receding perspective grid + floating orbs */}
      <div aria-hidden="true" className="hero-3d">
        <div className="hero-3d-floor" />
        <div className="hero-orb hero-orb--lav" />
        <div className="hero-orb hero-orb--blue" />
        <div className="hero-orb hero-orb--lime" />
      </div>
      {/* Pointer-following ambient light */}
      <div
        ref={glowRef}
        aria-hidden="true"
        className="hero-pointer-glow pointer-events-none absolute inset-0"
      />

      <div className="relative z-10 mx-auto grid max-w-[1200px] items-center gap-12 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Left Column */}
        <div>
          <p
            className="hero-fade text-xs font-semibold uppercase tracking-[0.12em] text-[#C27838]"
            style={{ animationDelay: "60ms" }}
          >
            LEARN WHAT INDUSTRY DEMANDS
          </p>

          <h1 className="mt-3 text-4xl font-bold tracking-tight text-[#202658] sm:text-5xl lg:text-[54px] lg:leading-[1.1]">
            <AnimatedHeading
              words={HERO_LEAD_WORDS}
              highlight={["Capability"]}
              baseDelayMs={120}
              wordDelayMs={80}
            />
            <span className="mt-1 block min-h-[1.2em] overflow-hidden text-[#4F6DF5]">
              <AnimatePresence mode="wait">
                <motion.span
                  key={HERO_PHRASES[phraseIdx]}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -14 }}
                  transition={{ duration: 0.35 }}
                  className="inline-block"
                >
                  {HERO_PHRASES[phraseIdx]}
                </motion.span>
              </AnimatePresence>
            </span>
          </h1>

          <p className="hero-fade mt-5 max-w-xl text-base leading-relaxed text-[#4B5563] sm:text-lg" style={{ animationDelay: "260ms" }}>
            Nitya CloudTech helps learners become project-ready and helps
            businesses move faster with training, consulting, implementation,
            and hiring support under one connected ecosystem.
          </p>

          {/* CTA Row */}
          <div className="hero-fade mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5" style={{ animationDelay: "360ms" }}>
            <Link
              href="/programs/live"
              className="y2k-btn-primary h-[50px] w-full justify-center px-7 text-sm sm:h-[52px] sm:w-auto"
            >
              Explore Live Programs
              <ArrowRight className="btn-arrow h-4 w-4" />
            </Link>

            <Link
              href="/contact?type=consulting"
              className="y2k-btn-accent h-[50px] w-full justify-center px-6 text-sm sm:h-[52px] sm:w-auto"
            >
              <Calendar className="h-4 w-4" />
              Book Free Consultation
            </Link>

            <Link
              href="/hire-talent"
              className="inline-flex h-[44px] w-full items-center justify-center gap-1.5 px-3 text-sm font-semibold text-[#202658] transition hover:text-[#4F6DF5] sm:h-[52px] sm:w-auto"
            >
              Hire Talent
              <ChevronRight className="btn-arrow h-4 w-4" />
            </Link>
          </div>

          {/* 2 Compact AI Career Product Quick-Cards */}
          <div className="hero-fade mt-5 grid max-w-xl grid-cols-1 gap-2.5 sm:grid-cols-2" style={{ animationDelay: "410ms" }}>
            <Link
              href="/dashboard/ai-resume-builder"
              className="group flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/90 px-3.5 py-2.5 transition-all hover:-translate-y-0.5 hover:border-[#4F6DF5]/50 hover:bg-white hover:shadow-sm"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EEF2FF] text-[#4F6DF5]">
                  <FileText className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-[#202658]">
                    AI Resume Builder
                  </div>
                  <div className="truncate text-[11px] text-[#64748B]">
                    ATS Check · Canva Studio · PDF/DOCX
                  </div>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#4F6DF5]" />
            </Link>

            <Link
              href="/dashboard/interview"
              className="group flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/90 px-3.5 py-2.5 transition-all hover:-translate-y-0.5 hover:border-[#10B981]/50 hover:bg-white hover:shadow-sm"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ECFDF5] text-[#059669]">
                  <Mic className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-[#202658]">
                    AI Interview Coach
                  </div>
                  <div className="truncate text-[11px] text-[#64748B]">
                    Live Mock · Voice + Camera Proctor
                  </div>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#059669]" />
            </Link>
          </div>

          {/* Bosscoder-style Rating & Trust Strip with Left Blue Accent Bar */}
          <div className="hero-fade mt-8 flex flex-wrap items-center gap-6 border-l-4 border-[#4361EE] pl-4" style={{ animationDelay: "460ms" }}>
            <div>
              <div className="inline-flex flex-wrap items-center gap-2.5 rounded-lg bg-gradient-to-r from-[#EEF2FF] via-[#EEF2FF]/70 to-transparent px-3 py-1.5">
                <span className="text-base font-bold tabular-nums text-[#202658] sm:text-lg">
                  <span className={rating < 4.9 ? "text-[#94A3B8]" : "text-[#202658]"}>
                    {rating.toFixed(1)}
                  </span>{" "}
                  / 5 Rating
                </span>
                <div className="flex items-center gap-0.5" aria-label={`${rating.toFixed(1)} out of 5 stars`}>
                  {Array.from({ length: 5 }).map((_, i) => {
                    const fillPct = Math.max(0, Math.min(1, rating - i)) * 100;
                    return (
                      <span key={i} className="relative inline-flex h-4 w-4">
                        <Star className="h-4 w-4 text-[#F59E0B]" />
                        <span
                          className="absolute inset-y-0 left-0 overflow-hidden"
                          style={{ width: `${fillPct}%` }}
                        >
                          <Star className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]" />
                        </span>
                      </span>
                    );
                  })}
                </div>
              </div>
              <p className="mt-1 text-xs font-medium tabular-nums text-[#64748B]">
                <AnimatedCounter value={500} suffix="+" /> Learners Trained • Live Architecture Reviews
              </p>
            </div>

            <div className="hidden h-8 w-px bg-[#E5E7EB] sm:block" />

            <div className="text-xs font-medium text-[#4B5563]">
              <span className="block font-semibold text-[#202658]">
                Certification &amp; Job Readiness
              </span>
              DP-700 • Databricks • SnowPro • AWS
            </div>
          </div>
        </div>

        {/* Right Column: Rounded Outcome Story Card */}
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.55, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="relative mx-auto w-full max-w-[440px]"
        >
          <div
            ref={tiltRef}
            onPointerMove={handleTilt}
            onPointerLeave={() => setTilt(null)}
            className="hero-float rounded-[20px] [transform-style:preserve-3d]"
            style={{
              transform: tilt
                ? `perspective(900px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`
                : undefined,
              transition: tilt ? "transform 120ms ease-out" : "transform 400ms ease-out",
            }}
          >
          <div className="relative overflow-hidden rounded-[20px] border border-[#E5E7EB] bg-[#14183B] shadow-[0_20px_50px_rgba(32,38,88,0.16)]">
            {/* Story-style progress bars */}
            <div className="absolute left-4 right-4 top-4 z-20 flex gap-1.5">
              {outcomeStories.map((item, idx) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => setStoryIdx(idx)}
                  aria-label={`View ${item.name} outcome`}
                  className="h-1 flex-1 overflow-hidden rounded-full bg-white/30"
                >
                  <span
                    className={`block h-full rounded-full transition-all ${
                      idx === storyIdx ? "w-full bg-white" : "w-0"
                    }`}
                  />
                </button>
              ))}
            </div>

            {/* Portrait */}
            <SkeletonImage
              src={story.avatar}
              alt={story.name}
              loading="eager"
              wrapperClassName="relative h-[300px] w-full sm:h-[420px]"
              className="h-full w-full object-cover object-top"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B102E] via-[#0B102E]/25 to-transparent" />

            {/* Bottom Overlay */}
            <div className="absolute bottom-0 left-0 right-0 z-20 p-5 text-white">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-md bg-white/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-200 backdrop-blur-sm">
                  {story.role}
                </span>
                <span className="text-xs font-medium text-slate-300">
                  {story.track}
                </span>
              </div>

              <p className="mt-2 text-lg font-bold text-white">{story.name}</p>

              {/* Floating Blue Gradient Outcome Badge */}
              <div className="mt-2.5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#4361EE] to-[#4F6DF5] px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
                <span>{story.current}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </div>
          </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
