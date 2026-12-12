"use client";

import Container from "./common/Container";
import { TechLogo } from "@/Components/TechLogos";
import { CanvasSectionHeader, WaveRibbon } from "@/Components/y2k/Y2KPrimitives";

const domains = [
  {
    title: "Microsoft Fabric & Data Engineering",
    description:
      "Lakehouses, pipelines, orchestration, and engineering workflows aligned with enterprise delivery.",
    tag: "Core Lane",
    wave: "#0D9488",
    logoKey: "fabric",
  },
  {
    title: "Power BI & Business Analytics",
    description:
      "Dashboards, semantic models, and insight delivery for business-facing analytics environments.",
    tag: "Reporting",
    wave: "#D97706",
    logoKey: "power-bi",
  },
  {
    title: "AI, ML & Python Workflows",
    description:
      "Applied AI capability with Python-first implementation foundations and modern experimentation habits.",
    tag: "AI Stack",
    wave: "#4F6DF5",
    logoKey: "python-ai",
  },
  {
    title: "SQL & Cloud Warehousing",
    description:
      "Structured querying, dimensional modeling, and warehouse-oriented data preparation across modern stacks.",
    tag: "Database",
    wave: "#0284C7",
    logoKey: "sql",
  },
  {
    title: "PySpark & Distributed Processing",
    description:
      "Big data transformations and scalable compute workflows for larger analytics environments.",
    tag: "Scale",
    wave: "#EA580C",
    logoKey: "spark",
  },
  {
    title: "Cloud Data & Automation",
    description:
      "Azure and AWS data platforms, CI/CD pipelines, and automated reporting systems.",
    tag: "Cloud",
    wave: "#2563EB",
    logoKey: "azure",
  },
];

export default function TalentDomains() {
  return (
    <section className="border-t border-[#E5E7EB] bg-[#F8FAFC] py-16 lg:py-20">
      <Container>
        <CanvasSectionHeader
          eyebrow="Talent Domains"
          title="Evaluated Across Modern Data & Cloud Stacks"
          subtitle="Candidates trained on production-aligned architectures and real datasets."
        />

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {domains.map((dom) => (
            <div
              key={dom.title}
              className="y2k-card group relative overflow-hidden p-6"
            >
              <WaveRibbon color={dom.wave} className="absolute inset-x-0 bottom-0 h-20 w-full" />
              <div className="relative z-10 pr-14 sm:pr-16">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#3B5BDB]">
                    Ready
                  </span>
                  <span className="text-xs font-medium text-[#64748B]">
                    {dom.tag}
                  </span>
                </div>
                <h3 className="mt-3 text-base font-bold text-[#202658]">
                  {dom.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#4B5563] sm:text-sm">
                  {dom.description}
                </p>
              </div>

              <div className="pointer-events-none absolute bottom-3 right-3 z-10 flex h-10 w-10 items-center justify-center rounded-xl bg-white/90 p-1.5 opacity-45 shadow-sm ring-1 ring-[#E5E7EB] transition-transform group-hover:scale-110 sm:h-14 sm:w-14 sm:p-2 sm:opacity-95">
                <TechLogo nameOrSlug={dom.logoKey} className="h-full w-full" />
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
