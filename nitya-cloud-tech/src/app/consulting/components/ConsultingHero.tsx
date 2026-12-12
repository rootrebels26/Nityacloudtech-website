"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Bot,
  BriefcaseBusiness,
  CheckCircle2,
  Cloud,
  Database,
  ShieldCheck,
} from "lucide-react";

const proofPoints = [
  {
    value: "Execution-led",
    label: "Consulting designed for implementation, not presentation alone",
  },
  {
    value: "Data to AI",
    label: "Coverage across analytics, automation, reporting, and cloud systems",
  },
  {
    value: "Business-first",
    label: "Solutions aligned with operations, workflows, and scale requirements",
  },
];

const consultingAreas = [
  { title: "Analytics & BI Systems", icon: BarChart3 },
  { title: "Cloud Modernization", icon: Cloud },
  { title: "AI & Automation Workflows", icon: Bot },
  { title: "Reporting & Visibility Layers", icon: Database },
];

const engagementNotes = [
  "Discovery aligned with business goals",
  "Solution design shaped by practical delivery constraints",
  "Deployment and support with clear execution ownership",
];

export default function ConsultingHero() {
  return (
    <section className="relative overflow-hidden bg-white px-4 pb-14 pt-12 sm:px-6 lg:px-8 lg:pb-20 lg:pt-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-[380px] w-[380px] rounded-full bg-[#EEF2FF] blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="inline-flex items-center gap-2 rounded-full bg-[#EEF2FF] px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#4361EE]">
            <BriefcaseBusiness size={14} />
            Technology Consulting
          </span>

          <h1 className="mt-5 text-3xl font-bold leading-tight tracking-tight text-[#202658] sm:text-5xl">
            Consulting Support For Businesses Building
            <span className="mt-1 block text-[#4F6DF5]">
              Stronger Data, Cloud &amp; AI Operations
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#4B5563] sm:text-lg">
            We help organizations improve reporting, modernize workflows,
            implement scalable data platforms, and adopt practical AI systems
            with end-to-end execution ownership.
          </p>

          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/contact?type=consulting"
              className="y2k-btn-primary h-[48px] w-full justify-center px-7 text-sm sm:w-auto"
            >
              Book Consultation
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/consulting/website-development"
              className="y2k-btn-secondary h-[48px] w-full justify-center px-6 text-sm sm:w-auto"
            >
              Website &amp; Platform Delivery
            </Link>
          </div>
        </motion.div>

        {/* 3 Proof Points */}
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {proofPoints.map((pt) => (
            <div
              key={pt.value}
              className="rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-5"
            >
              <p className="text-lg font-bold text-[#202658]">{pt.value}</p>
              <p className="mt-1 text-sm leading-relaxed text-[#4B5563]">
                {pt.label}
              </p>
            </div>
          ))}
        </div>

        {/* 2-Column Consulting Areas & Engagement Approach */}
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="grid gap-3 sm:grid-cols-2">
            {consultingAreas.map((area) => {
              const Icon = area.icon;
              return (
                <div
                  key={area.title}
                  className="flex items-center gap-3.5 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4361EE]">
                    <Icon size={18} />
                  </div>
                  <span className="text-sm font-semibold text-[#202658]">
                    {area.title}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-[#1A2156] to-[#283583] p-6 text-white shadow-md">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
              <ShieldCheck size={15} />
              How We Engage
            </div>
            <ul className="mt-4 space-y-2.5">
              {engagementNotes.map((note) => (
                <li
                  key={note}
                  className="flex items-start gap-2.5 text-sm text-slate-100"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#8AB8FE]" />
                  <span>{note}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
