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
    <section className="border-t-2 border-b-2 border-[#111111] bg-[#FAF8FF] py-20 text-[#111111] lg:py-24">
      <Container>
        <div className="grid gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ amount: 0.2 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="lg:sticky lg:top-24 lg:self-start"
          >
            <span className="font-y2k-mono inline-flex rounded-full border border-[#111111] bg-[#7CFF00] px-4 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[#111111]">
              Why Hire From Nitya CloudTech
            </span>

            <h2 className="font-jakarta mt-6 max-w-xl text-3xl font-extrabold tracking-tight text-[#111111] md:text-4xl">
              Built for modern consultancy teams hiring across data and AI.
            </h2>

            <p className="mt-5 max-w-xl text-base leading-8 text-[#4A4A5A] lg:text-lg">
              This section is designed to answer the real consultancy question:
              how quickly can a candidate contribute to analytics, engineering,
              and reporting work without adding friction to the hiring process.
            </p>

            <div className="mt-8 rounded-2xl border-2 border-[#111111] bg-[#111111] p-6 text-white shadow-[6px_6px_0_#C9B3FF]">
              <div className="grid gap-5 sm:grid-cols-3 lg:grid-cols-1">
                {metrics.map((metric) => (
                  <div
                    key={metric.value}
                    className="border-b border-white/15 pb-4 last:border-b-0 last:pb-0 sm:border-b-0 sm:pb-0 lg:border-b lg:pb-4 lg:last:border-b-0 lg:last:pb-0"
                  >
                    <p className="font-jakarta text-2xl font-extrabold text-[#7CFF00]">
                      {metric.value}
                    </p>
                    <p className="mt-1 text-sm text-white/80">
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
              className="mt-8 flex items-center gap-4 text-[#4A4A5A]"
            >
              <div className="flex flex-col items-center gap-2">
                <span className="font-y2k-mono text-[11px] font-bold uppercase tracking-[0.22em]">
                  Scroll
                </span>
                <motion.div
                  animate={{ y: [0, 6, 0] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                  className="h-10 w-px bg-[#111111]"
                />
              </div>
              <p className="max-w-xs text-sm leading-6 text-[#4A4A5A]">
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
  <div className="absolute left-6 top-0 hidden h-full w-px bg-[#111111]/25 md:block" />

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
          className="y2k-card relative p-6 md:pl-20"
        >
         
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#111111] bg-[#F3ECFF] text-[#111111]">
              <Icon size={20} />
            </div>

            <div className="flex flex-col">
              <span className="font-y2k-mono text-xs font-bold tracking-[0.2em] text-[#6D28D9]">
                {feature.step}
              </span>
              <h3 className="font-jakarta text-lg font-bold text-[#111111]">
                {feature.title}
              </h3>
            </div>
          </div>

          {/* Description */}
          <p className="mt-4 text-sm leading-7 text-[#4A4A5A]">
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
