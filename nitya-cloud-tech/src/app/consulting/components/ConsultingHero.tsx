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
  {
    title: "Analytics and BI systems",
    icon: BarChart3,
  },
  {
    title: "Cloud modernization",
    icon: Cloud,
  },
  {
    title: "AI and automation workflows",
    icon: Bot,
  },
  {
    title: "Reporting and visibility layers",
    icon: Database,
  },
];

const engagementNotes = [
  "Discovery aligned with business goals",
  "Solution design shaped by practical delivery constraints",
  "Deployment and support with clear execution ownership",
];

export default function ConsultingHero() {
  return (
    <section className="relative overflow-hidden bg-slate-50 px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <div className="pointer-events-none absolute left-0 top-28 h-72 w-24 rounded-r-full bg-blue-100/70" />
        <div className="pointer-events-none absolute right-0 bottom-12 h-80 w-28 rounded-l-full bg-blue-100/70" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.025]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #1d4ed8 1px, transparent 1px), linear-gradient(to bottom, #1d4ed8 1px, transparent 1px)",
          backgroundSize: "74px 74px",
        }}
      />

      <div className="relative mx-auto max-w-7xl">
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto max-w-4xl text-center"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-blue-900 shadow-sm">
            <BriefcaseBusiness size={14} />
            Technology Consulting
          </div>

          <h1 className="mt-7 text-4xl font-semibold leading-tight tracking-tight text-slate-700 md:text-4xl">
            Consulting Support For Businesses Building
            <span className="block text-blue-900">
              stronger Data, Cloud, and AI operations
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-8 text-slate-600 lg:text-lg">
            We help organizations improve reporting, modernize workflows,
            implement automation, and scale digital systems through consulting
            that stays practical, structured, and execution-focused.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/contact?type=consulting"
              className="group inline-flex items-center gap-2 rounded-2xl bg-blue-900 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-blue-800"
            >
              Book Consultation
              <ArrowRight
                size={16}
                className="transition-transform group-hover:translate-x-1"
              />
            </Link>

            <Link
              href="/contact?type=consulting"
              className="inline-flex items-center rounded-2xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
            >
              Discuss Your Project
            </Link>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="mt-12 grid gap-4 md:grid-cols-3"
        >
          {proofPoints.map((item) => (
            <div
              key={item.value}
              className="rounded-[1.5rem] border border-slate-200 bg-white p-5 text-center shadow-sm"
            >
              <p className="text-lg font-semibold text-slate-950">{item.value}</p>
              <p className="mt-2 text-sm leading-6 text-slate-600">{item.label}</p>
            </div>
          ))}
        </motion.div>

        <div className="mt-12 grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.75fr)_minmax(0,0.8fr)]">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-[2rem] bg-blue-950 p-6 text-white lg:p-7"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-blue-100/80">
              Consulting Mandate
            </p>

            <h2 className="mt-4 max-w-md text-2xl font-semibold leading-tight text-white">
              Built for organizations that need practical solution delivery with clearer business visibility.
            </h2>

            <p className="mt-4 max-w-lg text-sm leading-7 text-blue-100/80">
              Our work is shaped around operational outcomes, delivery
              constraints, and scalable implementation across reporting,
              automation, analytics, and cloud workflows.
            </p>

            <div className="mt-8 space-y-3">
              {engagementNotes.map((item) => (
                <div key={item} className="flex items-start gap-3">
                  <CheckCircle2 size={18} className="mt-0.5 text-blue-200" />
                  <p className="text-sm leading-6 text-blue-100/80">{item}</p>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
              Core Consulting Areas
            </p>

            <div className="mt-5 space-y-3">
              {consultingAreas.map((item) => {
                const Icon = item.icon;

                return (
                  <div
                    key={item.title}
                    className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-blue-900">
                      <Icon size={18} />
                    </div>
                    <p className="text-sm font-medium text-slate-800">
                      {item.title}
                    </p>
                  </div>
                );
              })}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="grid gap-4"
          >
            <div className="rounded-[1.75rem] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 text-blue-900">
                <ShieldCheck size={18} />
              </div>
              <p className="mt-4 text-sm font-semibold text-slate-900">
                Delivery-first consulting
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                The engagement model is designed to move from decision to rollout
                without adding unnecessary complexity.
              </p>
            </div>

            <div className="rounded-[1.75rem] border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                Engagement Flow
              </p>
              <div className="mt-4 space-y-3">
                {["Discover", "Design", "Deploy"].map((step, index) => (
                  <div key={step} className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-50 text-xs font-semibold text-blue-900">
                      0{index + 1}
                    </span>
                    <p className="text-sm text-slate-700">{step}</p>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
