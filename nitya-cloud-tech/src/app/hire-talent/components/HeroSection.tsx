"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  ShieldCheck,
  Workflow,
} from "lucide-react";

import Container from "./common/Container";

const proofPoints = [
  {
    value: "500+",
    label: "Learners trained in modern data workflows",
  },
  {
    value: "Fabric to AI",
    label: "Capability lanes across analytics, engineering, and ML",
  },
  {
    value: "Structured",
    label: "Shortlisting, evaluation, and onboarding support",
  },
];

const expertiseAreas = [
  "Microsoft Fabric",
  "Power BI",
  "Data Engineering",
  "Python",
  "SQL",
  "AI / ML",
];

const hiringPipeline = [
  {
    step: "01",
    title: "Role Need",
    description: "Clarify the stack, delivery context, and capability expectation.",
    icon: Workflow,
  },
  {
    step: "02",
    title: "Capability Match",
    description: "Map trained profiles against analytics, engineering, and AI needs.",
    icon: ShieldCheck,
  },
  {
    step: "03",
    title: "Shortlist",
    description: "Share interview-ready direction with clearer evaluation support.",
    icon: BriefcaseBusiness,
  },
];

const trustSignals = [
  "Consultancy-led communication",
  "Role-aligned capability mapping",
  "Clear process from discussion to onboarding",
];

export default function Hero() {
  return (
    <section className="relative overflow-hidden bg-slate-50 -mt-10 pt-20 pb-16 lg:pt-24 lg:pb-20">
     <div className="pointer-events-none absolute left-0 top-28 h-72 w-24 rounded-r-full bg-blue-100/70" />
        <div className="pointer-events-none absolute right-0 bottom-12 h-80 w-28 rounded-l-full bg-blue-100/70" />
      <div className="pointer-events-none absolute inset-0">
        <div
          className="absolute inset-0 opacity-[0.02]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #000 1px, transparent 1px), linear-gradient(to bottom, #000 1px, transparent 1px)",
            backgroundSize: "90px 90px",
          }}
        />
      </div>

      <Container className="relative z-10 w-full">
        <div className="grid items-center gap-14 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)]">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            viewport={{ amount: 0.2}}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-2xl"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-blue-900 shadow-sm">
              <BriefcaseBusiness size={14} />
              Consultancy-Led Talent Solutions
            </div>

           <h1 className="mt-7 text-4xl font-semibold leading-tight tracking-tight text-slate-700 md:text-4xl">
              Hire Project-Ready Data & AI Talent With Clearer Evaluation Support.
            </h1>

            <p className="mt-6 max-w-xl text-base leading-8 text-slate-600 lg:text-lg">
              Support your hiring pipeline with trained talent across Microsoft
              Fabric, Power BI, engineering, analytics, Python, SQL, and AI
              workflows through a process built to reduce ambiguity before
              interviews begin.
            </p>

            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                href="/contact?type=hiring"
                className="group inline-flex items-center gap-2 rounded-2xl bg-blue-900 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                Start Hiring Conversation
                <ArrowRight
                  size={16}
                  className="transition-transform group-hover:translate-x-1"
                />
              </Link>

              <Link
                href="#hiring-process"
                className="inline-flex items-center rounded-2xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
              >
                View Hiring Process
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              {trustSignals.map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700"
                >
                  <CheckCircle2 size={16} className="text-blue-900" />
                  {item}
                </div>
              ))}
            </div>

            <div className="mt-10 grid gap-4 border-t border-slate-200 pt-6 sm:grid-cols-3">
              {proofPoints.map((item) => (
                <div key={item.value}>
                  <p className="text-lg font-semibold text-slate-950">
                    {item.value}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    {item.label}
                  </p>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            viewport={{ amount: 0.2}}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="flex justify-center lg:justify-end"
          >
            <div className="w-full max-w-2xl rounded-[2rem] border border-slate-200 bg-white p-5 shadow-[0_24px_70px_rgba(15,23,42,0.08)]">
              <div className="grid gap-4">
                <div className="rounded-[1.75rem] bg-blue-950 p-6 text-white">
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-blue-100/80">
                    Talent Evaluation Pipeline
                  </p>

                  <h2 className="mt-4 max-w-md text-2xl font-semibold leading-tight text-white">
                    From role clarity to a more confident shortlist.
                  </h2>

                  <p className="mt-4 max-w-lg text-sm leading-7 text-blue-100/80">
                    A consultative hiring flow for teams that need practical
                    data capability, cleaner screening, and better alignment
                    before technical interviews.
                  </p>
                </div>

                <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50 p-5">
                  <div className="relative">
                    <div className="absolute left-5 top-8 bottom-8 w-px bg-slate-200" />

                    <div className="space-y-4">
                      {hiringPipeline.map((item, index) => {
                        const Icon = item.icon;

                        return (
                          <motion.div
                            key={item.title}
                            initial={{ opacity: 0, x: 16 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.22 + index * 0.08 }}
                            className="relative flex gap-4 rounded-[1.25rem] border border-slate-200 bg-white p-4"
                          >
                            <div className="z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-900">
                              <Icon size={18} />
                            </div>
                            <div>
                              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-900">
                                {item.step} {item.title}
                              </p>
                              <p className="mt-2 text-sm leading-6 text-slate-600">
                                {item.description}
                              </p>
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="rounded-[1.5rem] border border-slate-200 bg-white p-5">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-900">
                    Capability Coverage
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {expertiseAreas.map((item) => (
                      <div
                        key={item}
                        className="rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-blue-900"
                      >
                        {item}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </Container>
    </section>
  );
}
