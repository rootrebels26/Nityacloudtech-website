"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Calendar, ChevronRight, Star } from "lucide-react";
import SkeletonImage from "@/Components/SkeletonImage";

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
  const [learners, setLearners] = useState(0);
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
      setRating(4.9);
      setLearners(500);
      return;
    }

    const duration = 1800;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setRating(Number((4.9 * eased).toFixed(1)));
      setLearners(Math.round(500 * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <section className="relative overflow-hidden bg-white px-4 pb-14 pt-10 sm:px-6 lg:pb-20 lg:pt-16">
      {/* Subtle Bosscoder top-right ambient radial wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full bg-[#EEF2FF] blur-3xl"
      />

      <div className="relative z-10 mx-auto grid max-w-[1200px] items-center gap-12 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Left Column: Bosscoder Asymmetric Value Prop */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#C27838]">
            LEARN WHAT INDUSTRY DEMANDS
          </p>

          <h1 className="mt-3 text-4xl font-bold tracking-tight text-[#202658] sm:text-5xl lg:text-[54px] lg:leading-[1.1]">
            {HERO_LEAD_WORDS.map((word, idx) => (
              <motion.span
                key={`${word}-${idx}`}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: idx * 0.05 }}
                className="mr-[0.26em] inline-block"
              >
                {word}
              </motion.span>
            ))}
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

          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#4B5563] sm:text-lg">
            Nitya CloudTech helps learners become project-ready and helps
            businesses move faster with training, consulting, implementation,
            and hiring support under one connected ecosystem.
          </p>

          {/* CTA Row */}
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5">
            <Link
              href="/programs/live"
              className="y2k-btn-primary h-[50px] w-full justify-center px-7 text-sm sm:h-[52px] sm:w-auto"
            >
              Explore Live Programs
              <ArrowRight className="h-4 w-4" />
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
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Bosscoder-style Rating & Trust Strip with Left Blue Accent Bar */}
          <div className="mt-8 flex flex-wrap items-center gap-6 border-l-4 border-[#4361EE] pl-4">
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
                {learners}+ Learners Trained • Live Architecture Reviews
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
        </motion.div>

        {/* Right Column: Bosscoder Rounded Outcome Story Card */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.08 }}
          className="relative mx-auto w-full max-w-[440px]"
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
        </motion.div>
      </div>
    </section>
  );
}
