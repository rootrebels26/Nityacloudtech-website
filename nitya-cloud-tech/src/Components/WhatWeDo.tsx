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
    accent: "#7CFF00",
    description:
      "Structured cohorts in Microsoft Fabric, Databricks, Snowflake, AWS, and Agentic AI with architecture reviews.",
    href: "/programs/live",
  },
  {
    code: "02",
    title: "Corporate Upskilling",
    icon: Building2,
    accent: "#8AB8FE",
    description:
      "Custom enterprise workshops tailored to your team's cloud stack, data governance, and migration roadmap.",
    href: "/consulting",
  },
  {
    code: "03",
    title: "Cloud & Data Engineering",
    icon: Cloud,
    accent: "#C9B3FF",
    description:
      "End-to-end lakehouse architecture, medallion pipelines, Power BI semantic models, and AI integration.",
    href: "/consulting",
  },
  {
    code: "04",
    title: "Pre-Trained Talent Hiring",
    icon: Briefcase,
    accent: "#7CFF00",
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
    <section className="border-t-[1.5px] border-[#111111] px-5 py-14 sm:px-8 lg:py-16">
      <div className="mx-auto grid max-w-[1140px] items-start gap-10 lg:grid-cols-[0.88fr_1.12fr]">
        {/* Sticky Left Column */}
        <div className="lg:sticky lg:top-24">
          <CanvasSectionHeader
            eyebrow="Core Capabilities"
            title="what we do"
            tag="(4 pillars)"
            subtitle="Training engineers and delivering cloud data systems."
            description="Nitya CloudTech bridges practical engineering education with enterprise cloud delivery and technical hiring."
            align="left"
          />

          <div className="mt-6 space-y-2.5">
            {highlights.map((item) => (
              <div
                key={item}
                className="flex items-center gap-2.5 rounded-xl border border-[#111111] bg-[#C9B3FF]/40 px-3.5 py-2.5 text-sm font-medium text-[#111111]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#111111]" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          <div className="mt-7">
            <Link
              href="/programs"
              className="y2k-btn-primary px-5 py-2.5 text-sm"
            >
              Explore All Programs
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Right 2x2 Capability Grid */}
        <div className="grid gap-4 sm:grid-cols-2">
          {capabilities.map((cap, idx) => {
            const Icon = cap.icon;
            return (
              <motion.div
                key={cap.code}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: idx * 0.06 }}
              >
                <Link href={cap.href} className="y2k-card block h-full p-6">
                  <div className="flex items-center justify-between">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-xl border-[1.5px] border-[#111111]"
                      style={{ backgroundColor: cap.accent }}
                    >
                      <Icon className="h-5 w-5 text-[#111111]" />
                    </div>
                    <span className="font-y2k-mono text-xs font-bold text-[#4A4A5A]">
                      CAP_{cap.code}
                    </span>
                  </div>

                  <h3 className="font-jakarta mt-5 text-lg font-extrabold text-[#111111]">
                    {cap.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#4A4A5A]">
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
