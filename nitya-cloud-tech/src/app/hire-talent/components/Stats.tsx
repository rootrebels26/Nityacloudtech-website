"use client";

import { motion } from "framer-motion";

import {
  BarChart3,
  BrainCircuit,
  BriefcaseBusiness,
  CheckCircle2,
  GraduationCap,
} from "lucide-react";

import Container from "./common/Container";

const stats = [
  {
    icon: GraduationCap,
    value: "500+",
    label: "Learners trained",
    description:
      "A growing talent pool shaped around modern analytics and data workflows.",
  },
  {
    icon: BriefcaseBusiness,
    value: "Industry",
    label: "Project exposure",
    description:
      "Practical delivery context built around real implementation-oriented learning.",
  },
  {
    icon: BrainCircuit,
    value: "AI + Data",
    label: "Focused capability",
    description:
      "Aligned with hiring demand across reporting, engineering, and AI enablement.",
  },
  {
    icon: BarChart3,
    value: "Hands-on",
    label: "Learning ecosystem",
    description:
      "Designed to support contribution readiness rather than theory-only understanding.",
  },
];

const highlights = [
  "Presented as proof points, not decorative counters",
  "Clear enough for consultancy buyers to scan quickly",
];

export default function Stats() {
  return (
    <section className="bg-white py-20 lg:py-24">
      <Container>
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ amount: 0.18 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden rounded-[2rem] border border-slate-200"
        >
          <div className="grid lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
            <div className="bg-blue-950 p-8 text-white md:p-10 lg:p-12">
              <span className="inline-flex rounded-full border border-blue-800 bg-blue-200 px-4 py-2 text-sm font-medium text-blue-900">
                Proof Points
              </span>

              <h2 className="mt-6 max-w-md text-3xl font-semibold tracking-tight text-white md:text-4xl">
                The numbers and signals that support hiring confidence.
              </h2>

              <p className="mt-5 max-w-md text-base leading-8 text-blue-100/80">
                Instead of generic statistics, this section frames the strongest
                signals hiring teams want to see before they move deeper into a
                shortlist conversation.
              </p>

              <div className="mt-8 space-y-3">
                {highlights.map((item) => (
                  <div key={item} className="flex items-start gap-3">
                    <CheckCircle2 size={18} className="mt-0.5 text-blue-200" />
                    <p className="text-sm leading-7 text-blue-100/80">{item}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-px bg-slate-200 md:grid-cols-2">
              {stats.map((stat, index) => {
                const Icon = stat.icon;

                return (
                  <motion.div
                    key={stat.label}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ amount: 0.2 }}
                    transition={{
                      duration: 0.55,
                      delay: index * 0.05,
                    }}
                    whileHover={{
                      y: -3,
                      transition: { duration: 0.2, ease: "easeOut" },
                    }}
                    className="bg-white p-6 md:p-7"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-900">
                      <Icon size={20} />
                    </div>

                    <p className="mt-6 text-2xl font-semibold tracking-tight text-slate-950">
                      {stat.value}
                    </p>
                    <p className="mt-2 text-sm font-semibold text-slate-900">
                      {stat.label}
                    </p>
                    <p className="mt-3 text-sm leading-7 text-slate-600">
                      {stat.description}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </motion.div>
      </Container>
    </section>
  );
}
