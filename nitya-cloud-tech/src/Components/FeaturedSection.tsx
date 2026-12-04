"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Clock, Video, CalendarDays } from "lucide-react";

const programs = [
  {
    type: "Live Program",
    icon: Video,
    title: "Microsoft Fabric Data Engineering",
    desc: "End-to-end training focused on real enterprise data pipelines, Lakehouse architecture, and BI integration.",
    duration: "6 Weeks",
    href: "/programs/live/microsoft-fabric-data-engineer",
  },
  {
    type: "Workshop",
    icon: CalendarDays,
    title: "AI & GenAI for Business Automation",
    desc: "Hands-on exposure to AI tools, automation workflows, and real-world GenAI applications for enterprises.",
    duration: "1 Day",
    href: "/workshops",
  },
  {
    type: "Self-Paced",
    icon: Clock,
    title: "Data Analytics (SQL + Power BI)",
    desc: "Structured learning path for analytics, reporting systems, dashboards, and business insights.",
    duration: "Flexible",
    href: "/recorded",
  },
];

export default function FeaturedPrograms() {
  return (
    <section className="bg-white px-6 py-20">
      <div className="mx-auto max-w-6xl">

        {/* Header (Consulting style) */}
        <div className="mb-12 grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:items-end">

          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-900">
              Capability Offerings
            </p>

              <h2 className="mt-6 max-w-xl text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
              Practical training programs aligned with real business needs.
            </h2>

            <p className="mt-4 max-w-xl text-sm leading-7 text-[#5b6475]">
              We don’t just teach tools — we build job-ready capability in data,
              AI, and cloud systems that companies actually use in production environments.
            </p>
          </div>

          <div className="text-left lg:text-right">
            <Link
              href="/programs"
              className="inline-flex items-center gap-2 text-sm font-semibold text-blue-900"
            >
              Explore all programs
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Vertical Stack Layout (consulting feel) */}
        <div className="space-y-5">

          {programs.map((program, index) => {
            const Icon = program.icon;

            return (
              <motion.div
                key={program.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: index * 0.08 }}
                className="group flex flex-col gap-5 rounded-2xl border border-blue-100 bg-[#f8fbff] p-6 transition hover:bg-white hover:shadow-md md:flex-row md:items-center md:justify-between"
              >
                {/* Left content */}
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-900 shadow-sm ring-1 ring-blue-100">
                    <Icon className="h-5 w-5 text-white" />
                  </div>

                  <div>
                    <span className="inline-flex rounded-full bg-white px-3 py-1 text-xs font-semibold text-blue-900 ring-1 ring-blue-100">
                      {program.type}
                    </span>

                    <h3 className="mt-2 text-lg font-bold text-[#0b1220]">
                      {program.title}
                    </h3>

                    <p className="mt-2 max-w-2xl text-sm leading-7 text-[#5b6475]">
                      {program.desc}
                    </p>
                  </div>
                </div>

                {/* Right meta */}
                <div className="flex items-center justify-between gap-4 md:flex-col md:items-end">
                  <div className="text-sm font-semibold text-[#5b6475]">
                    {program.duration}
                  </div>

                  <Link
                    href={program.href}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-blue-900"
                  >
                    View Details
                    <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                  </Link>
                </div>
              </motion.div>
            );
          })}

        </div>
      </div>
    </section>
  );
}