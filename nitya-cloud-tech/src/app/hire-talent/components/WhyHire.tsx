"use client";

import { motion } from "framer-motion";

import {
  BrainCircuit,
  BriefcaseBusiness,
  Database,
  GraduationCap,
  LineChart,
  Workflow,
} from "lucide-react";

import Container from "./common/Container";

const features = [
  {
    icon: GraduationCap,
    step: "01",
    title: "Industry-Focused Training",
    description:
      "Candidates are trained around practical data, analytics, and AI workflows shaped by current business needs.",
  },
  {
    icon: Database,
    step: "02",
    title: "Microsoft Fabric Readiness",
    description:
      "Profiles are aligned with enterprise reporting, analytics, and modern data engineering environments.",
  },
  {
    icon: Workflow,
    step: "03",
    title: "Project-Led Exposure",
    description:
      "Hands-on implementation builds familiarity with delivery processes instead of only theoretical concepts.",
  },
  {
    icon: BrainCircuit,
    step: "04",
    title: "AI and Data Skill Coverage",
    description:
      "Capability areas include Python, SQL, Power BI, PySpark, and applied AI or machine learning foundations.",
  },
  {
    icon: LineChart,
    step: "05",
    title: "Business Analytics Perspective",
    description:
      "Candidates understand dashboards, reporting systems, and insight-driven decision support workflows.",
  },
  {
    icon: BriefcaseBusiness,
    step: "06",
    title: "Continuous Upskilling",
    description:
      "Learning tracks evolve with enterprise tools so hiring stays aligned with changing delivery expectations.",
  },
];

const metrics = [
  {
    value: "500+",
    label: "Trained learners",
  },
  {
    value: "Data + AI",
    label: "Focused talent pool",
  },
  {
    value: "Hands-on",
    label: "Project exposure",
  },
];

const containerVariants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.08,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 28 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.65,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  },
};

export default function WhyHire() {
  return (
    <section className="bg-blue-950 py-20 text-white lg:py-24">
      <Container>
        <div className="grid gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ amount: 0.2 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="lg:sticky lg:top-24 lg:self-start"
          >
            <span className="inline-flex rounded-full border border-blue-800 bg-blue-900 px-4 py-2 text-sm font-medium text-blue-100">
              Why Hire From Nitya CloudTech
            </span>

            <h2 className="mt-6 max-w-xl text-3xl font-semibold tracking-tight text-white md:text-4xl">
              Built for modern consultancy teams hiring across data and AI.
            </h2>

            <p className="mt-5 max-w-xl text-base leading-8 text-blue-100/85 lg:text-lg">
              This section is designed to answer the real consultancy question:
              how quickly can a candidate contribute to analytics, engineering,
              and reporting work without adding friction to the hiring process.
            </p>

            <div className="mt-8 rounded-[1.75rem] border border-blue-800 bg-blue-900 p-6">
              <div className="grid gap-5 sm:grid-cols-3 lg:grid-cols-1">
                {metrics.map((metric) => (
                  <div
                    key={metric.value}
                    className="border-b border-blue-800 pb-4 last:border-b-0 last:pb-0 sm:border-b-0 sm:pb-0 lg:border-b lg:pb-4 lg:last:border-b-0 lg:last:pb-0"
                  >
                    <p className="text-2xl font-semibold text-white">
                      {metric.value}
                    </p>
                    <p className="mt-1 text-sm text-blue-100/80">
                      {metric.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
               viewport={{ amount: 0.2 }}
              transition={{ duration: 0.6, delay: 0.15 }}
              className="mt-8 flex items-center gap-4 text-blue-200/80"
            >
              <div className="flex flex-col items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.22em]">
                  Scroll
                </span>
                <motion.div
                  animate={{ y: [0, 6, 0] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                  className="h-10 w-px bg-blue-300"
                />
              </div>
              <p className="max-w-xs text-sm leading-6 text-blue-100/75">
                Explore the capability areas that make the hiring pool more
                relevant for modern delivery teams.
              </p>
            </motion.div>
          </motion.div>

          <motion.div
  variants={containerVariants}
  initial="hidden"
  whileInView="show"
  viewport={{ amount: 0.2 }}
  className="relative"
>
  {/* Timeline line */}
  <div className="absolute left-6 top-0 hidden h-full w-px bg-blue-800/70 md:block" />

  <div className="space-y-5 md:space-y-6">
    {features.map((feature) => {
      const Icon = feature.icon;

      return (
        <motion.div
          key={feature.title}
          variants={itemVariants}
          whileHover={{
            y: -6,
            transition: { duration: 0.25, ease: "easeOut" },
          }}
          className="relative rounded-3xl border border-blue-100 bg-white p-6 md:pl-20 shadow-sm hover:shadow-xl transition-all duration-300"
        >
         
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-900">
              <Icon size={20} />
            </div>

            <div className="flex flex-col">
              <span className="text-xs font-semibold tracking-[0.2em] text-blue-900">
                {feature.step}
              </span>
              <h3 className="text-lg font-semibold text-slate-900">
                {feature.title}
              </h3>
            </div>
          </div>

          {/* Description */}
          <p className="mt-4 text-sm leading-7 text-slate-600">
            {feature.description}
          </p>
        </motion.div>
      );
    })}
  </div>
</motion.div>
        </div>
      </Container>
    </section>
  );
}
