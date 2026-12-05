"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  GraduationCap,
  Layers3,
  Sparkles,
  Linkedin,
} from "lucide-react";

const expertise = [
  "Microsoft Fabric Architecture",
  "Azure Data Engineering",
  "Databricks & PySpark",
  "Real Project-Based Learning",
];

const trustPoints = [
  "Industry-focused mentorship",
  "Hands-on implementation guidance",
  "Interview-oriented practical training",
];

export default function MentorSection() {
  return (
    <section className="relative overflow-hidden py-24 text-white">
      {/* Background */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(37,99,235,0.12),transparent_22%),radial-gradient(circle_at_bottom_right,rgba(34,211,238,0.08),transparent_22%)]" />
      <div className="absolute left-1/2 top-0 h-72 w-72 -translate-x-1/2 rounded-full bg-blue-500/10 blur-3xl" />
      <div className="absolute bottom-10 right-10 h-56 w-56 rounded-full bg-cyan-400/10 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-6 lg:px-8">
        {/* Heading */}
        <motion.div
          initial={{ opacity: 0, y: 26 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          viewport={{ once: true }}
          className="mx-auto mb-16 max-w-3xl text-center"
        >
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-400/15 bg-white/[0.04] px-4 py-2 text-sm text-cyan-300 backdrop-blur-xl">
            <Sparkles className="h-4 w-4" />
            Learn from an Industry Mentor
          </div>

          <h2 className="text-4xl text-slate-300 font-semibold tracking-tight sm:text-5xl lg:text-6xl">
            Meet Your{" "}
            <span className="text-blue-500">
              Lead Mentor
            </span>
          </h2>

          <p className="mt-5 text-base leading-8 text-slate-400 sm:text-lg">
            Learn directly from a professional focused on Microsoft Fabric,
            modern data engineering, and practical implementation for real-world
            career growth.
          </p>
        </motion.div>

        {/* Main layout */}
        <div className="grid items-center gap-10 lg:grid-cols-[0.95fr_1.05fr]">
          {/* Left image card */}
          <motion.div
            initial={{ opacity: 0, x: -36 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7 }}
            viewport={{ once: true }}
            className="group relative"
          >
            <div className="absolute -inset-3 rounded-[36px] bg-gradient-to-br from-cyan-400/10 via-transparent to-blue-500/10 blur-2xl opacity-70" />

            <div className="relative overflow-hidden rounded-[32px] border border-white/10 bg-white/[0.03] shadow-[0_20px_80px_rgba(0,0,0,0.35)] backdrop-blur-xl">
              <div className="relative h-[500px] w-full">
                <Image
                  src="/images/aditya-chandak.webp"
                  alt="Aditya Chandak"
                  fill
                  className="object-cover object-[center_22%] transition duration-700 group-hover:scale-[1.03]"
                  priority
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#020817] via-[#020817]/20 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#020817] to-transparent" />
              </div>

              <div className="absolute bottom-5 left-5">
                <div className="inline-flex items-center rounded-full border border-cyan-400/20 bg-[#07101f]/80 px-4 py-2 text-xs font-medium tracking-wide text-cyan-300 backdrop-blur-xl">
                  Founder & Lead Mentor
                </div>
              </div>
            </div>
          </motion.div>

          {/* Right content card */}
          <motion.div
            initial={{ opacity: 0, x: 36 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7 }}
            viewport={{ once: true }}
            className="relative overflow-hidden rounded-[32px] border border-white/10 bg-white/[0.04] p-8 shadow-[0_20px_80px_rgba(0,0,0,0.28)] backdrop-blur-2xl sm:p-10"
          >
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.05),transparent_30%)]" />

            <div className="relative">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-slate-300">
                <Briefcase className="h-4 w-4 text-cyan-300" />
                Mentorship • Practical Learning • Career Growth
              </div>

              <h3 className="text-4xl font-semibold tracking-tight text-white">
                Aditya Chandak
              </h3>

              <p className="mt-3 text-xl font-medium text-cyan-300">
                Microsoft Fabric Data Architect
              </p>

              <p className="mt-5 text-base leading-8 text-slate-400">
                Specializing in Microsoft Fabric, Azure Data Engineering,
                Databricks, ETL pipelines, and scalable analytics workflows with
                a strong focus on real implementation and practical learning.
              </p>

              <p className="mt-4 text-sm leading-7 text-slate-500">
                Helping learners build real-world Data Engineering and Microsoft
                Fabric skills through practical, implementation-focused
                training.
              </p>

              {/* Authority badges */}
              <div className="mt-7 flex flex-wrap gap-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm text-slate-200">
                  <GraduationCap className="h-4 w-4 text-cyan-300" />
                  10+ Years Experience
                </div>

                <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm text-slate-200">
                  <Layers3 className="h-4 w-4 text-cyan-300" />
                  Data Engineering & Fabric
                </div>
              </div>

              {/* Expertise */}
              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                {expertise.map((item) => (
                  <div
                    key={item}
                    className="rounded-2xl border border-white/10 bg-[#0b1220]/80 px-4 py-4 transition duration-300 hover:border-cyan-400/20 hover:bg-[#0d1627]"
                  >
                    <div className="flex items-center gap-3">
                      <BadgeCheck className="h-4 w-4 shrink-0 text-cyan-300" />
                      <span className="text-sm font-medium text-slate-200">
                        {item}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Trust strip */}
              <div className="mt-8 rounded-[24px] border border-cyan-400/10 bg-gradient-to-r from-cyan-400/5 via-blue-500/5 to-transparent p-5">
                <p className="mb-4 text-xs font-semibold uppercase tracking-[0.24em] text-cyan-300/90">
                  What you gain
                </p>

                <div className="space-y-3">
                  {trustPoints.map((point) => (
                    <div key={point} className="flex items-center gap-3">
                      <span className="h-2 w-2 rounded-full bg-cyan-300" />
                      <span className="text-sm text-slate-300">{point}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* CTA row */}
              <div className="mt-9 flex flex-col gap-4 sm:flex-row">
                <Link
                  href="/programs/live/microsoft-fabric-data-engineer"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-500 to-blue-500 px-6 py-3.5 text-sm font-semibold text-white transition duration-300 hover:scale-[1.02]"
                >
                  Explore Program
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <Link
                  href="https://www.linkedin.com/in/aditya-chandak-24692825/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-6 py-3.5 text-sm font-medium text-slate-200 transition duration-300 hover:border-cyan-400/20 hover:bg-white/[0.06]"
                >
                  <Linkedin className="h-4 w-4 text-cyan-300" />
                  55K+ Followers
                </Link>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}