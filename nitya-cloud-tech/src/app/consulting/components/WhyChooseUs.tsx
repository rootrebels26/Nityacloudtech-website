"use client";

import { motion } from "framer-motion";
import {
  ArrowRight,
  BriefcaseBusiness,
  Building2,
  Laptop2,
  Rocket,
  Users2,
  Workflow,
} from "lucide-react";
import Link from "next/link";

const principles = [
  {
    icon: Workflow,
    title: "Execution-focused consulting",
    description:
      "Recommendations are shaped around what can actually be implemented inside real teams and business workflows.",
  },
  {
    icon: BriefcaseBusiness,
    title: "Business-aligned thinking",
    description:
      "We connect technical direction to reporting clarity, operational efficiency, and measurable business usefulness.",
  },
  {
    icon: Laptop2,
    title: "Hands-on delivery support",
    description:
      "The work stays close to implementation, rollout, adoption, and solution refinement instead of stopping at strategy.",
  },
];

const proofCards = [
  {
    icon: Rocket,
    label: "Scalable solutions",
    value: "Built for growth",
    description: "Systems and workflows designed to stay useful as business needs expand.",
  },
  {
    icon: Users2,
    label: "Collaborative model",
    value: "Team-friendly execution",
    description: "Clear communication across leadership, business, and technical stakeholders.",
  },
  {
    icon: Building2,
    label: "Practical fit",
    value: "Operational alignment",
    description: "Consulting shaped around how organizations already work, not idealized diagrams.",
  },
];

export default function WhyChooseUs() {
  return (
    <section className="bg-white px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)] lg:gap-14">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ amount: 0.18 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="inline-flex rounded-full border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-900">
              Why Choose Us
            </span>

            <h2 className="mt-6 max-w-2xl text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
              A consulting approach built for businesses that value clarity, execution, and long-term usefulness.
            </h2>

            <p className="mt-5 max-w-2xl text-base leading-8 text-slate-600 lg:text-lg">
              We position consulting as a practical operating partner function,
              helping organizations move from problem definition to real
              solution outcomes without losing business context or delivery
              momentum.
            </p>

            <div className="mt-8 space-y-4">
              {principles.map((item, index) => {
                const Icon = item.icon;

                return (
                  <motion.div
                    key={item.title}
                    initial={{ opacity: 0, x: -16 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ amount: 0.18 }}
                    transition={{
                      duration: 0.5,
                      delay: index * 0.05,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="rounded-[1.5rem] border border-slate-200 bg-slate-50 p-5"
                  >
                    <div className="flex items-start gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-blue-900">
                        <Icon size={20} />
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold tracking-tight text-slate-950">
                          {item.title}
                        </h3>
                        <p className="mt-2 text-sm leading-7 text-slate-600">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            <Link
              href="/contact?type=consulting"
              className="y2k-btn-accent group mt-8 inline-flex items-center gap-2 px-6 py-3.5 text-sm"
            >
              Explore Consulting Fit
              <ArrowRight
                size={16}
                className="transition-transform group-hover:translate-x-1"
              />
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ amount: 0.18 }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            className="grid gap-4"
          >
            <div className="rounded-2xl border-2 border-[#111111] bg-[#111111] p-6 text-white shadow-[6px_6px_0_#C9B3FF] lg:p-7">
              <p className="font-y2k-mono inline-block rounded-full bg-[#7CFF00] px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] text-[#111111]">
                Consulting Value
              </p>

              <h3 className="font-jakarta mt-4 max-w-md text-2xl font-extrabold leading-tight text-white">
                Stronger execution starts with better problem framing and more practical solution design.
              </h3>

              <p className="mt-4 max-w-lg text-sm leading-7 text-white/80">
                Our value is not only in recommending the right direction, but
                in helping teams implement it with realistic structure, clearer
                ownership, and better operational visibility.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-1">
              {proofCards.map((item, index) => {
                const Icon = item.icon;

                return (
                  <motion.div
                    key={item.label}
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ amount: 0.18 }}
                    transition={{
                      duration: 0.5,
                      delay: index * 0.05,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    whileHover={{
                      y: -4,
                      transition: { duration: 0.2, ease: "easeOut" },
                    }}
                    className="rounded-[1.5rem] border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-900">
                      <Icon size={20} />
                    </div>

                    <p className="mt-5 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                      {item.label}
                    </p>
                    <h4 className="mt-2 text-lg font-semibold text-slate-950">
                      {item.value}
                    </h4>
                    <p className="mt-3 text-sm leading-7 text-slate-600">
                      {item.description}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
