"use client";

import Container from "./common/Container";
import {
  CanvasSectionHeader,
  NeonSuperscriptTag,
  WaveRibbon,
} from "@/Components/y2k/Y2KPrimitives";

const domains = [
  {
    title: "Microsoft Fabric and Data Engineering",
    description:
      "Lakehouses, pipelines, orchestration, and engineering workflows aligned with enterprise delivery.",
    tag: "Core lane",
    wave: "#99F6E4",
    badgeText: "FABRIC",
    badgeColor: "#0d9488",
  },
  {
    title: "Power BI and Business Analytics",
    description:
      "Dashboards, reporting layers, and insight delivery for business-facing analytics environments.",
    tag: "Reporting",
    wave: "#FDE68A",
    badgeText: "POWER BI",
    badgeColor: "#d97706",
  },
  {
    title: "AI, ML, and Python Workflows",
    description:
      "Applied AI capability with Python-first implementation foundations and modern experimentation habits.",
    tag: "AI stack",
    wave: "#DDD6FE",
    badgeText: "AI / ML",
    badgeColor: "#7c3aed",
  },
  {
    title: "SQL and Warehousing",
    description:
      "Structured querying, modeling, and warehouse-oriented data preparation across modern stacks.",
    tag: "Data base",
    wave: "#BAE6FD",
    badgeText: "SQL",
    badgeColor: "#0284c7",
  },
  {
    title: "PySpark and Distributed Processing",
    description:
      "Big data transformations and scalable compute workflows for larger analytics environments.",
    tag: "Scale",
    wave: "#FECACA",
    badgeText: "SPARK",
    badgeColor: "#dc2626",
  },
  {
    title: "Cloud Data & Automation",
    description:
      "Azure and AWS data platforms, CI/CD pipelines, and automated reporting systems.",
    tag: "Cloud",
    wave: "#BAE6FD",
    badgeText: "CLOUD",
    badgeColor: "#2563eb",
  },
];

export default function TalentDomains() {
  return (
    <section className="border-t-2 border-[#111111]/15 py-16 lg:py-20">
      <Container>
        <CanvasSectionHeader
          eyebrow="Talent Domains"
          title="evaluated across modern data & cloud stacks"
          tag="(ready)"
          subtitle="Candidates trained on production-aligned architectures and real datasets."
        />

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {domains.map((dom) => (
            <div
              key={dom.title}
              className="y2k-card-lavender group relative overflow-hidden rounded-2xl p-5"
            >
              <WaveRibbon color={dom.wave} />
              <div className="relative z-10 pr-14 sm:pr-16">
                <div className="flex items-center gap-2">
                  <NeonSuperscriptTag>READY</NeonSuperscriptTag>
                  <span className="font-y2k-mono text-[11px] font-semibold uppercase text-[#475569]">
                    {dom.tag}
                  </span>
                </div>
                <h3 className="mt-3 text-base font-bold text-[#111111]">
                  {dom.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#334155]">
                  {dom.description}
                </p>
              </div>
              <div
                style={{ backgroundColor: dom.badgeColor }}
                className="font-y2k-mono pointer-events-none absolute bottom-2.5 right-2.5 z-10 flex h-9 w-12 items-center justify-center rounded-xl border border-[#111111] text-[9px] font-bold text-white opacity-40 shadow-[2px_2px_0_#111111] transition-transform group-hover:scale-110 sm:h-12 sm:w-14 sm:text-[10px] sm:opacity-95"
              >
                {dom.badgeText}
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
