"use client";

import { motion } from "framer-motion";
import {
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  Cpu,
  GraduationCap,
  HeartPulse,
  ShoppingBag,
} from "lucide-react";

const industries = [
  {
    title: "Education",
    icon: GraduationCap,
    description:
      "Analytics systems, reporting dashboards, and structured workflow visibility for institutions and learning environments.",
    fit: "Reporting visibility",
  },
  {
    title: "Startups",
    icon: BriefcaseBusiness,
    description:
      "Scalable digital systems, automation opportunities, and lean operational solutions for growing teams.",
    fit: "Lean execution",
  },
  {
    title: "Retail",
    icon: ShoppingBag,
    description:
      "Business intelligence, KPI tracking, and operational reporting for faster decision-making.",
    fit: "KPI and BI systems",
  },
  {
    title: "Healthcare",
    icon: HeartPulse,
    description:
      "Centralized reporting workflows, visibility systems, and operational data support for service environments.",
    fit: "Workflow control",
  },
  {
    title: "Technology",
    icon: Cpu,
    description:
      "Cloud, analytics, automation, and modern technical infrastructure support for evolving product or service teams.",
    fit: "Cloud and automation",
  },
  {
    title: "Organizations",
    icon: Building2,
    description:
      "Consulting support for reporting systems, process visibility, and operational enablement across business functions.",
    fit: "Operational alignment",
  },
];

const sectorNotes = [
  "Industry context matters as much as the technical solution",
  "Operational model, reporting needs, and team maturity shape the engagement",
  "Consulting is adapted to sector-specific workflow reality",
];

export default function IndustriesSection() {
  return (
    <section className="bg-slate-50 px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-end">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ amount: 0.18 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="inline-flex rounded-full border border-blue-100 bg-white px-4 py-2 text-sm font-medium text-blue-900">
              Industries We Support
            </span>

            <h2 className="mt-6 max-w-3xl text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
              Consulting support shaped by sector context, not just technology requirements.
            </h2>

            <p className="mt-5 max-w-2xl text-base leading-8 text-slate-600 lg:text-lg">
              We adapt analytics, reporting, automation, and workflow consulting
              to the operating environment of each organization so the solution
              fits the way the business actually works.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ amount: 0.18 }}
            transition={{ duration: 0.7, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-[1.75rem] border border-slate-200 bg-white p-6"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
              Sector Lens
            </p>

            <div className="mt-4 space-y-3">
              {sectorNotes.map((note) => (
                <div key={note} className="flex items-start gap-3">
                   <CheckCircle2 size={18} className="mt-0.5 text-blue-900" />
                  <p className="text-sm leading-7 text-slate-600">{note}</p>
                </div>
              ))}
            </div>
          </motion.div>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <motion.div
            initial={{ opacity: 0, x: -16 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ amount: 0.18 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-2xl border-2 border-[#111111] bg-[#F3ECFF] p-6 text-[#111111] shadow-[6px_6px_0_#111111] lg:sticky lg:top-24 lg:h-fit"
          >
            <p className="font-y2k-mono inline-block rounded-full border border-[#111111] bg-[#7CFF00] px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] text-[#111111]">
              Industry Fit
            </p>

            <h3 className="font-jakarta mt-4 text-2xl font-extrabold leading-tight text-[#111111]">
              Different sectors need different consulting depth, pace, and reporting logic.
            </h3>

            <p className="mt-4 text-sm leading-7 text-[#4A4A5A]">
              The consulting approach changes depending on compliance needs,
              team maturity, growth pressure, and how decisions are made inside
              the organization.
            </p>
          </motion.div>

          <div className="space-y-4">
            {industries.map((industry, index) => {
              const Icon = industry.icon;

              return (
                <motion.div
                  key={industry.title}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ amount: 0.18 }}
                  transition={{
                    duration: 0.5,
                    delay: index * 0.04,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  whileHover={{
                    y: -3,
                    transition: { duration: 0.2, ease: "easeOut" },
                  }}
                  className="rounded-[1.75rem] border border-slate-200 bg-white p-5 shadow-sm transition-shadow duration-300 hover:shadow-[0_18px_50px_rgba(15,23,42,0.07)]"
                >
                  <div className="grid gap-4 md:grid-cols-[3.2rem_minmax(0,1fr)_auto] md:items-start">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-900">
                      <Icon size={20} />
                    </div>

                    <div>
                      <h3 className="text-lg font-semibold tracking-tight text-slate-950">
                        {industry.title}
                      </h3>
                      <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-600">
                        {industry.description}
                      </p>
                    </div>

                    <div className="md:pl-4">
                      <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold tracking-[0.18em] text-slate-500">
                        {industry.fit}
                      </span>
                    </div>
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
