"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BriefcaseBusiness,
  GraduationCap,
  Layers3,
  UsersRound,
} from "lucide-react";

const capabilities = [
  {
    title: "Training Programs",
    eyebrow: "For learners",
    icon: GraduationCap,
    desc: "Structured programs that move students and professionals from fundamentals to practical, project-ready skills.",
    href: "/programs",
  },
  {
    title: "Business Consulting",
    eyebrow: "For companies",
    icon: BriefcaseBusiness,
    desc: "Consulting support across data, cloud, reporting, automation, and workflow improvement.",
    href: "/consulting",
  },
  {
    title: "Talent Hiring",
    eyebrow: "For teams",
    icon: UsersRound,
    desc: "Access trained, evaluated talent aligned with real delivery needs and business expectations.",
    href: "/hire-talent",
  },
  {
    title: "Project Development",
    eyebrow: "For execution",
    icon: Layers3,
    desc: "Build dashboards, digital systems, and business tools with a practical implementation-first approach.",
    href: "/services",
  },
];

const proof = [
  "Outcome-focused training",
  "Business-ready execution",
  "Practical hiring support",
];

export default function WhatWeDo() {
  return (
    <section className="relative bg-white px-6 py-20 lg:py-24">
      <div className="absolute inset-x-0 top-0 h-px bg-slate-200" />

      <div className="mx-auto max-w-7xl">
        <div className="grid items-start gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
          {/* Left Sticky Content */}
          <motion.div
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="h-fit lg:sticky lg:top-28"
          >
            <span className="inline-flex rounded-full border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-900">
              What We Do
            </span>

            <h2 className="mt-6 max-w-xl text-3xl font-semibold tracking-tight text-slate-950 md:text-5xl">
              We connect learning, technology, and talent into one practical
              ecosystem.
            </h2>

            <p className="mt-6 max-w-xl text-base leading-8 text-slate-600">
              Nitya CloudTech is not only a training company and not only a
              consulting partner. We help people build capability, help
              businesses solve technology problems, and connect both sides
              through practical execution.
            </p>

            <div className="mt-8 rounded-[2rem] bg-blue-950 p-6 text-white md:p-7">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-blue-950">
                  <BarChart3 size={22} />
                </div>

                <div>
                  <p className="text-sm font-semibold">
                    Built for measurable progress
                  </p>
                  <p className="mt-1 text-xs uppercase tracking-[0.2em] text-blue-100/70">
                    Learn. Build. Apply.
                  </p>
                </div>
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                {proof.map((item) => (
                  <div
                    key={item}
                    className="rounded-2xl border border-white/10 bg-white/10 p-4 text-sm leading-6 text-blue-50"
                  >
                    {item}
                  </div>
                ))}
              </div>
            </div>
          </motion.div>

          {/* Right Scrollable Content */}
          <div className="grid gap-4 sm:grid-cols-2">
            {capabilities.map((item, index) => {
              const Icon = item.icon;

              return (
                <motion.article
                  key={item.title}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{
                    duration: 0.6,
                    delay: index * 0.08,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="group flex min-h-[280px] flex-col justify-between rounded-[2rem] border border-slate-200 bg-slate-50 p-6 transition-all duration-300 hover:-translate-y-1 hover:border-blue-200 hover:bg-white hover:shadow-[0_20px_55px_rgba(15,23,42,0.08)]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-white text-blue-900 shadow-sm ring-1 ring-slate-200 transition group-hover:bg-blue-900 group-hover:text-white group-hover:ring-blue-900">
                        <Icon size={22} />
                      </div>

                      <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-500 ring-1 ring-slate-200">
                        {item.eyebrow}
                      </span>
                    </div>

                    <h3 className="mt-8 text-xl font-semibold tracking-tight text-slate-950">
                      {item.title}
                    </h3>

                    <p className="mt-4 text-sm leading-7 text-slate-600">
                      {item.desc}
                    </p>
                  </div>

                  
                </motion.article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}