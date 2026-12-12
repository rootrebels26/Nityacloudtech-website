"use client";

import { motion } from "framer-motion";
import {
  Lightbulb,
  Rocket,
  Search,
  ShieldCheck,
  Wrench,
  CheckCircle2,
} from "lucide-react";

const process = [
  {
    number: "01",
    title: "Discover",
    description:
      "We study the business context, current workflows, reporting gaps, and the real operational problem behind the request.",
    icon: Search,
  },
  {
    number: "02",
    title: "Strategize",
    description:
      "We define the right solution path, identify delivery priorities, and shape the engagement around practical outcomes.",
    icon: Lightbulb,
  },
  {
    number: "03",
    title: "Build",
    description:
      "We implement the required analytics, automation, reporting, or cloud solution with execution clarity.",
    icon: Wrench,
  },
  {
    number: "04",
    title: "Deploy",
    description:
      "We support rollout, adoption, workflow alignment, and transition into real business use.",
    icon: Rocket,
  },
  {
    number: "05",
    title: "Support",
    description:
      "We continue with optimization, guidance, and iterative improvement as requirements evolve.",
    icon: ShieldCheck,
  },
];

const principles = [
  "Focused on business execution, not abstract process diagrams",
  "Built to reduce ambiguity from discovery through deployment",
  "Clear enough for leadership teams and delivery teams to align quickly",
];

export default function ProcessSection() {
  return (
    <section className="bg-slate-50 px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <div className="mx-auto max-w-7xl">
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ amount: 0.18 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-[0_18px_50px_rgba(15,23,42,0.05)] md:p-8 lg:p-10"
        >
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:items-end">
            <div>
              <span className="inline-flex rounded-full border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-900">
                Consulting Process
              </span>

              <h2 className="mt-6 max-w-3xl text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
                A consulting workflow built for clarity, decision-making, and real implementation.
              </h2>

              <p className="mt-5 max-w-2xl text-base leading-8 text-slate-600 lg:text-lg">
                Our process is designed to help organizations move from problem
                definition to solution rollout without losing strategic context
                or execution momentum.
              </p>
            </div>

            <div className="rounded-[1.75rem] border border-slate-200 bg-slate-50 p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                Process Principles
              </p>

              <div className="mt-4 space-y-3">
                {principles.map((item) => (
                  <div key={item} className="flex items-start gap-3">
                    <CheckCircle2 size={18} className="mt-0.5 text-blue-900" />
                    <p className="text-sm leading-7 text-slate-600">{item}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="relative mt-10">
            <div className="absolute left-0 right-0 top-8 hidden h-px bg-slate-200 lg:block" />

            <div className="grid gap-4 lg:grid-cols-5">
              {process.map((step, index) => {
                const Icon = step.icon;

                return (
                  <motion.div
                    key={step.number}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ amount: 0.18 }}
                    transition={{
                      duration: 0.55,
                      delay: index * 0.05,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    whileHover={{
                      y: -4,
                      transition: { duration: 0.2, ease: "easeOut" },
                    }}
                    className="relative"
                  >
                    <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-xl border-[1.5px] border-[#111111] bg-[#7CFF00] text-[#111111]">
                      <Icon size={22} />
                    </div>

                    <div className="y2k-card mt-4 p-5">
                      <span className="font-y2k-mono text-xs font-bold tracking-[0.2em] text-[#6D28D9]">
                        {step.number}
                      </span>

                      <h3 className="font-jakarta mt-3 text-lg font-extrabold tracking-tight text-[#111111]">
                        {step.title}
                      </h3>

                      <p className="mt-3 text-sm leading-7 text-[#4A4A5A]">
                        {step.description}
                      </p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
