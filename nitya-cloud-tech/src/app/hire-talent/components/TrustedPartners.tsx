"use client";

import { motion } from "framer-motion";

import {
  BarChart3,
  BrainCircuit,
  Cloud,
  Code2,
  Database,
  LineChart,
  Sparkles,
  Workflow,
} from "lucide-react";

import Container from "./common/Container";

const items = [
  {
    title: "Microsoft Fabric",
    category: "Analytics Platform",
    icon: Database,
  },
  {
    title: "Power BI",
    category: "Reporting",
    icon: BarChart3,
  },
  {
    title: "Azure",
    category: "Cloud",
    icon: Cloud,
  },
  {
    title: "Python",
    category: "Engineering",
    icon: Code2,
  },
  {
    title: "PySpark",
    category: "Big Data",
    icon: Sparkles,
  },
  {
    title: "SQL",
    category: "Warehousing",
    icon: Database,
  },
  {
    title: "Data Analytics",
    category: "Insights",
    icon: LineChart,
  },
  {
    title: "Machine Learning",
    category: "AI Workflow",
    icon: BrainCircuit,
  },
  {
    title: "Data Engineering",
    category: "Pipelines",
    icon: Workflow,
  },
];

export default function TrustedPartners() {
  return (
    <section className="border-y border-slate-100 bg-white py-14 lg:py-16">
      <Container>
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ amount: 0.2 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="text-center"
        >
          <span className="inline-flex rounded-full border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700">
            Technology Ecosystem
          </span>

          <h2 className="mx-auto mt-5 max-w-3xl text-2xl font-semibold tracking-tight text-slate-950 md:text-3xl">
            Capability areas aligned with the tools modern data teams already use.
          </h2>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-slate-600 md:text-base">
            A clean overview of the platform ecosystem surrounding the hire-talent pipeline.
          </p>
        </motion.div>

        <div className="relative mt-10 overflow-hidden">
          <div className="pointer-events-none absolute left-0 top-0 z-10 h-full w-16 bg-white" />
          <div className="pointer-events-none absolute right-0 top-0 z-10 h-full w-16 bg-white" />

          <motion.div
            animate={{ x: ["0%", "-50%"] }}
            transition={{
              duration: 24,
              repeat: Infinity,
              ease: "linear",
            }}
            className="flex w-max gap-4 py-2"
          >
            {[...items, ...items].map((item, index) => {
              const Icon = item.icon;

              return (
                <div
                  key={`${item.title}-${index}`}
                  className="flex min-w-[220px] items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:bg-white"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-blue-700">
                    <Icon size={20} />
                  </div>

                  <div className="text-left">
                    <p className="text-sm font-semibold text-slate-900">
                      {item.title}
                    </p>
                    <p className="mt-1 text-xs tracking-[0.18em] text-slate-500 uppercase">
                      {item.category}
                    </p>
                  </div>
                </div>
              );
            })}
          </motion.div>
        </div>

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ amount: 0.2 }}
          transition={{ duration: 0.55, delay: 0.08 }}
          className="mt-8 text-center text-sm leading-7 text-slate-500"
        >
          Built to feel minimal on first scan while still showing clear technical depth.
        </motion.p>
      </Container>
    </section>
  );
}
