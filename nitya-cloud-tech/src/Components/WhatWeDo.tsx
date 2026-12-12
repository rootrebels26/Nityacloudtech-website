"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  Cloud,
  GraduationCap,
} from "lucide-react";
import { CanvasSectionHeader } from "@/Components/y2k/Y2KPrimitives";

const capabilities = [
  {
    code: "01",
    title: "Live Technology Training",
    icon: GraduationCap,
    description:
      "Structured cohorts in Microsoft Fabric, Databricks, Snowflake, AWS, and Agentic AI with architecture reviews.",
    href: "/programs/live",
  },
  {
    code: "02",
    title: "Corporate Upskilling",
    icon: Building2,
    description:
      "Custom enterprise workshops tailored to your team's cloud stack, data governance, and migration roadmap.",
    href: "/consulting",
  },
  {
    code: "03",
    title: "Cloud & Data Engineering",
    icon: Cloud,
    description:
      "End-to-end lakehouse architecture, medallion pipelines, Power BI semantic models, and AI integration.",
    href: "/consulting",
  },
  {
    code: "04",
    title: "Pre-Trained Talent Hiring",
    icon: Briefcase,
    description:
      "Direct access to engineers evaluated on real pipeline builds, SQL/PySpark fluency, and cloud deployments.",
    href: "/hire-talent",
  },
];

const highlights = [
  "Practicing cloud & data architects as mentors",
  "Real lakehouse & ETL project deliverables",
  "Certification prep + verified hiring support",
];

export default function WhatWeDo() {
  return (
    <section className="border-t border-[#E5E7EB] bg-[#F8FAFC] px-4 py-14 sm:px-6 lg:py-20">
      <div className="mx-auto grid max-w-[1200px] items-start gap-10 lg:grid-cols-[0.88fr_1.12fr]">
        <div className="lg:sticky lg:top-24">
          <CanvasSectionHeader
            eyebrow="Core Capabilities"
            title="What We Do"
            subtitle="Training engineers and delivering cloud data systems."
            description="Nitya CloudTech bridges practical engineering education with enterprise cloud delivery and technical hiring."
            align="left"
          />

          <div className="mt-6 space-y-2.5">
            {highlights.map((item) => (
              <div
                key={item}
                className="flex items-center gap-2.5 rounded-xl border border-[#E5E7EB] bg-white px-4 py-3 text-sm font-medium text-[#1F2937]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4361EE]" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          <div className="mt-7">
            <Link href="/programs" className="y2k-btn-primary text-sm">
              Explore All Programs
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {capabilities.map((cap, idx) => {
            const Icon = cap.icon;
            return (
              <motion.div
                key={cap.code}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: idx * 0.05 }}
              >
                <Link href={cap.href} className="y2k-card block h-full p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4361EE]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-semibold text-[#94A3B8]">
                      0{idx + 1}
                    </span>
                  </div>

                  <h3 className="mt-5 text-lg font-bold text-[#202658]">
                    {cap.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                    {cap.description}
                  </p>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
