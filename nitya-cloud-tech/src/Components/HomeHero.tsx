"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Calendar, ChevronRight, Star } from "lucide-react";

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
  const story = outcomeStories[storyIdx];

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
            Upskill With Structure,
            <span className="mt-1 block text-[#4F6DF5]">
              Build Production Data &amp; AI.
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#4B5563] sm:text-lg">
            Master{" "}
            <strong className="font-semibold text-[#111827]">
              Microsoft Fabric, Power BI, Databricks, Python &amp; AI/ML
            </strong>{" "}
            through live mentorship and hands-on projects—or partner with us to
            hire vetted talent and ship enterprise data solutions.
          </p>

          {/* CTA Row */}
          <div className="mt-7 flex flex-wrap items-center gap-3.5">
            <Link
              href="/programs/live"
              className="y2k-btn-primary h-[52px] px-7 text-sm"
            >
              Explore Live Programs
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              href="/contact?type=consulting"
              className="y2k-btn-accent h-[52px] px-6 text-sm"
            >
              <Calendar className="h-4 w-4" />
              Book Free Consultation
            </Link>

            <Link
              href="/hire-talent"
              className="inline-flex h-[52px] items-center gap-1.5 px-3 text-sm font-semibold text-[#202658] transition hover:text-[#4F6DF5]"
            >
              Hire Talent
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Bosscoder-style Rating & Trust Strip with Left Blue Accent Bar */}
          <div className="mt-8 flex flex-wrap items-center gap-6 border-l-4 border-[#4361EE] pl-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-[#202658]">4.9 / 5</span>
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]"
                    />
                  ))}
                </div>
              </div>
              <p className="mt-0.5 text-xs font-medium text-[#64748B]">
                500+ Learners Trained • Live Architecture Reviews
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
            <div className="relative h-[380px] w-full sm:h-[420px]">
              <img
                src={story.avatar}
                alt={story.name}
                className="h-full w-full object-cover object-top"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B102E] via-[#0B102E]/25 to-transparent" />
            </div>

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

          {/* Story selector pills below card */}
          <div className="mt-3 flex items-center justify-between px-1 text-xs text-[#64748B]">
            <span>Verified Nitya CloudTech Alumni</span>
            <div className="flex items-center gap-1.5">
              {outcomeStories.map((item, idx) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => setStoryIdx(idx)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    idx === storyIdx
                      ? "bg-[#202658] text-white"
                      : "bg-[#F1F5F9] text-[#4B5563] hover:bg-[#E2E8F0]"
                  }`}
                >
                  {item.name.split(" ")[0]}
                </button>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
