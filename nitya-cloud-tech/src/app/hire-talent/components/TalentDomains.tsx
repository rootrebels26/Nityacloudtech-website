"use client";

import { motion } from "framer-motion";
import {
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  Database,
  FileBarChart,
  Layers3,
  ServerCog,
  Sparkles,
  Workflow,
} from "lucide-react";

import Container from "./common/Container";

const domains = [
  {
    title: "Microsoft Fabric and Data Engineering",
    description:
      "Lakehouses, pipelines, orchestration, and engineering workflows aligned with enterprise delivery.",
    icon: Database,
    tag: "Core lane",
    featured: true,
  },
  {
    title: "Power BI and Business Analytics",
    description:
      "Dashboards, reporting layers, and insight delivery for business-facing analytics environments.",
    icon: BarChart3,
    tag: "Reporting",
  },
  {
    title: "AI, ML, and Python Workflows",
    description:
      "Applied AI capability with Python-first implementation foundations and modern experimentation habits.",
    icon: BrainCircuit,
    tag: "AI stack",
  },
  {
    title: "SQL and Warehousing",
    description:
      "Structured querying, modeling, and warehouse-oriented data preparation across modern stacks.",
    icon: Layers3,
    tag: "Data base",
  },
  {
    title: "PySpark and Distributed Processing",
    description:
      "Big data transformations and scalable compute workflows for larger analytics environments.",
    icon: Sparkles,
    tag: "Scale",
  },
  {
    title: "Transformation and ETL Workflows",
    description:
      "Practical exposure to transformation layers, cleansing logic, and repeatable ETL execution.",
    icon: Workflow,
    tag: "Operations",
  },
  {
    title: "Enterprise Reporting Systems",
    description:
      "Business intelligence outputs, structured reporting, and operational visibility for stakeholders.",
    icon: FileBarChart,
    tag: "Delivery",
  },
];

const supportPoints = [
  "Capability areas mapped to real delivery environments",
  "Balanced coverage across analytics, engineering, and AI",
  "Responsive layout built for clean scanning on mobile and desktop",
];

const overview = [
  {
    value: "7",
    label: "Capability lanes",
  },
  {
    value: "Data + AI",
    label: "Modern domain focus",
  },
  {
    value: "Structured",
    label: "Consultancy-friendly presentation",
  },
];

const containerVariants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.07,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 24 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  },
};

export default function TalentDomains() {
  return (
    <section className="bg-white py-20 lg:py-24">
      <Container>
        <div className="grid gap-12 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-14">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ amount: 0.2 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="lg:sticky lg:top-24 lg:self-start"
          >
            <span className="inline-flex rounded-full border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-900">
              Talent Domains
            </span>

            <h2 className="mt-6 max-w-xl text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
              Specialized capability areas for modern data consultancy teams.
            </h2>

            <p className="mt-5 max-w-xl text-base leading-8 text-slate-600 lg:text-lg">
              This section is designed to show domain depth quickly, so hiring
              teams can understand where the talent pool fits across analytics,
              reporting, engineering, and AI implementation work.
            </p>

            <div className="mt-8 rounded-[1.75rem] border border-slate-200 bg-blue-950 p-6 text-white">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-900 text-blue-100">
                  <ServerCog size={20} />
                </div>
                <div>
                  <p className="text-sm font-semibold tracking-[0.18em] text-blue-100">
                    DOMAIN OVERVIEW
                  </p>
                  <p className="mt-2 text-sm leading-7 text-blue-100/80">
                    Built to communicate capability clearly without visual noise,
                    while still feeling premium and consultancy-ready.
                  </p>
                </div>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
                {overview.map((item) => (
                  <div
                    key={item.label}
                    className="border-t border-blue-800 pt-4 first:border-t first:pt-0 sm:first:border-t sm:first:pt-0 lg:border-t lg:pt-4 lg:first:border-t-0 lg:first:pt-0"
                  >
                    <p className="text-2xl font-semibold text-white">
                      {item.value}
                    </p>
                    <p className="mt-1 text-sm text-blue-100/75">
                      {item.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-8 space-y-3">
              {supportPoints.map((point) => (
                <div key={point} className="flex items-start gap-3">
                   <CheckCircle2 size={18} className="mt-0.5 text-blue-900" />
                  <p className="text-sm leading-7 text-slate-600">{point}</p>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="show"
            viewport={{ amount: 0.15 }}
            className="grid gap-5 md:grid-cols-2"
          >
            {domains.map((domain) => {
              const Icon = domain.icon;

              return (
                <motion.div
                  key={domain.title}
                  variants={itemVariants}
                  whileHover={{
                    y: -5,
                    transition: { duration: 0.22, ease: "easeOut" },
                  }}
                  className={`rounded-[1.75rem] border p-6 transition-shadow duration-300 hover:shadow-[0_18px_50px_rgba(15,23,42,0.08)] ${
                    domain.featured
                      ? "border-blue-950 bg-blue-950 text-white md:col-span-2"
                      : "border-slate-200 bg-white text-slate-900"
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                        domain.featured
                          ? "bg-blue-900 text-blue-100"
                          : "bg-blue-50 text-blue-800"
                      }`}
                    >
                      <Icon size={20} />
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold tracking-[0.18em] ${
                        domain.featured
                          ? "bg-blue-900 text-blue-100"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {domain.tag}
                    </span>
                  </div>

                  <h3
                    className={`mt-6 text-xl font-semibold tracking-tight ${
                      domain.featured ? "text-white" : "text-slate-900"
                    }`}
                  >
                    {domain.title}
                  </h3>

                  <p
                    className={`mt-3 text-sm leading-7 ${
                      domain.featured ? "text-blue-100/80" : "text-slate-600"
                    }`}
                  >
                    {domain.description}
                  </p>
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      </Container>
    </section>
  );
}
