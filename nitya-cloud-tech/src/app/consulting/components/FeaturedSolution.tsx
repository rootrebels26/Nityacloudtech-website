"use client";

import { motion } from "framer-motion";
import {
  BarChart3,
  BrainCircuit,
  Cloud,
  Database,
    CheckCircle2,
} from "lucide-react";

const solutions = [
  {
    title: "Sales Analytics Dashboard",
    icon: BarChart3,
    description:
      "Interactive KPI visibility and decision-support reporting for business performance tracking.",
    outcome: "Improved reporting clarity",
  },
  {
    title: "AI Resume Screening",
    icon: BrainCircuit,
    description:
      "Automation-oriented candidate screening flows designed to reduce manual effort and improve evaluation speed.",
    outcome: "Faster operational filtering",
  },
  {
    title: "Student Reporting System",
    icon: Database,
    description:
      "Centralized performance tracking and structured reporting to improve visibility for institutions and teams.",
    outcome: "Better centralized oversight",
  },
  {
    title: "Cloud Monitoring Dashboard",
    icon: Cloud,
    description:
      "Operational visibility systems for monitoring cloud activity, workflow reliability, and system performance.",
    outcome: "Stronger operational awareness",
  },
];

const sectionNotes = [
  "Examples positioned as practical business solutions",
  "Focused on use-case clarity instead of decorative showcases",
];

export default function FeaturedSolutions() {
  return (
    <section className="bg-white px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-14">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ amount: 0.18 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="lg:sticky lg:top-24 lg:self-start"
          >
            <span className="inline-flex rounded-full border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-900">
              Featured Solutions
            </span>

            <h2 className="mt-6 max-w-xl text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
              Practical consulting outcomes for modern business environments.
            </h2>

            <p className="mt-5 max-w-xl text-base leading-8 text-slate-600 lg:text-lg">
              These examples show the kind of implementation-focused solutions we
              help organizations shape across reporting, automation, analytics,
              and cloud operations.
            </p>

            <div className="mt-8 rounded-[1.75rem] border border-slate-200 bg-slate-50 p-6">
              <div className="space-y-3">
                {sectionNotes.map((item) => (
                  <div key={item} className="flex items-start gap-3">
                     <CheckCircle2 size={18} className="mt-0.5 text-blue-900" />
                    <p className="text-sm leading-7 text-slate-600">{item}</p>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>

          <div className="grid gap-4 md:grid-cols-2">
            {solutions.map((solution, index) => {
              const Icon = solution.icon;

              return (
                <motion.div
                  key={solution.title}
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
                  className="rounded-[1.75rem] border border-slate-200 bg-slate-50 p-6 transition-shadow duration-300 hover:bg-white hover:shadow-[0_18px_50px_rgba(15,23,42,0.07)]"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-blue-900">
                      <Icon size={20} />
                    </div>

                    <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold tracking-[0.18em] text-slate-500">
                      CASE
                    </span>
                  </div>

                  <h3 className="mt-6 text-lg font-semibold tracking-tight text-slate-950">
                    {solution.title}
                  </h3>

                  <p className="mt-3 text-sm leading-7 text-slate-600">
                    {solution.description}
                  </p>

                  <div className="mt-6 border-t border-slate-200 pt-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                      Outcome Focus
                    </p>
                    <p className="mt-2 text-sm font-medium text-slate-900">
                      {solution.outcome}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
