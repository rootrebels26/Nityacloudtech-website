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
  "Evaluated on real lakehouse & analytics deliverables",
  "Clear enough for engineering & hiring leads to scan quickly",
];

export default function Stats() {
  return (
    <section className="border-t border-[#E5E7EB] bg-[#F8FAFC] py-16 lg:py-20">
      <Container>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45 }}
          className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm"
        >
          <div className="grid lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
            <div className="bg-gradient-to-br from-[#1A2156] to-[#283583] p-8 text-white md:p-10 lg:p-12">
              <span className="inline-flex rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
                Proof Points
              </span>

              <h2 className="mt-5 max-w-md text-3xl font-bold tracking-tight text-white md:text-4xl">
                Signals That Support Hiring Confidence
              </h2>

              <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-200 sm:text-base">
                Instead of generic statistics, this frames the strongest
                capability signals hiring teams want to verify before starting a
                shortlist conversation.
              </p>

              <div className="mt-7 space-y-3">
                {highlights.map((item) => (
                  <div key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#8AB8FE]" />
                    <p className="text-sm text-slate-100">{item}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-4 p-6 sm:grid-cols-2 md:p-8 lg:p-10">
              {stats.map((stat) => {
                const Icon = stat.icon;
                return (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-5"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4361EE]">
                      <Icon size={18} />
                    </div>
                    <p className="mt-4 text-2xl font-bold text-[#202658]">
                      {stat.value}
                    </p>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#4361EE]">
                      {stat.label}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-[#4B5563]">
                      {stat.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </motion.div>
      </Container>
    </section>
  );
}
