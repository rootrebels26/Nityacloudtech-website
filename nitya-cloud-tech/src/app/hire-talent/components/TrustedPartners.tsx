"use client";

import { motion } from "framer-motion";
import Container from "./common/Container";
import { TechLogo } from "@/Components/TechLogos";

const items = [
  { title: "Microsoft Fabric", category: "Analytics Platform" },
  { title: "Power BI", category: "Reporting" },
  { title: "Azure", category: "Cloud" },
  { title: "Python", category: "Engineering" },
  { title: "PySpark", category: "Big Data" },
  { title: "SQL", category: "Warehousing" },
  { title: "Databricks", category: "Lakehouse" },
  { title: "Snowflake", category: "Cloud Warehouse" },
  { title: "Agentic AI", category: "AI Workflow" },
];

export default function TrustedPartners() {
  return (
    <section className="border-y border-[#E5E7EB] bg-[#F8FAFC] py-14 lg:py-16">
      <Container>
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45 }}
          className="text-center"
        >
          <span className="inline-flex rounded-full bg-[#EEF2FF] px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#4361EE]">
            Technology Ecosystem
          </span>

          <h2 className="mx-auto mt-4 max-w-3xl text-2xl font-bold tracking-tight text-[#202658] sm:text-3xl">
            Capability Areas Aligned With Modern Data Teams
          </h2>

          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-[#4B5563] sm:text-base">
            A clean overview of the platform ecosystem surrounding the
            hire-talent pipeline.
          </p>
        </motion.div>

        <div className="mt-10 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <div
              key={item.title}
              className="flex items-center gap-3.5 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-[#C7D2FE]"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-2">
                <TechLogo nameOrSlug={item.title} className="h-full w-full" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#202658]">{item.title}</p>
                <p className="text-xs font-medium text-[#64748B]">
                  {item.category}
                </p>
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
