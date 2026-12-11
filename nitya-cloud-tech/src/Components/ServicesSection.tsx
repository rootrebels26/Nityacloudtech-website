"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { CanvasSectionHeader } from "@/Components/y2k/Y2KPrimitives";

const services = [
  {
    code: "01",
    title: "IT & Cloud Training",
    tag: "LIVE COHORTS",
    description:
      "Role-focused training in Microsoft Fabric, Databricks, Snowflake, AWS Data Engineering, and Agentic AI.",
    image: "/services_images/IT-training.webp",
    href: "/programs/live",
  },
  {
    code: "02",
    title: "Technology Consulting",
    tag: "ARCHITECTURE",
    description:
      "Cloud migration, medallion lakehouse design, data governance, and BI platform modernization.",
    image: "/services_images/Technology-consulting.webp",
    href: "/consulting",
  },
  {
    code: "03",
    title: "Talent Enablement & Hiring",
    tag: "PRE-VETTED",
    description:
      "Connect with trained data engineers, analytics developers, and cloud practitioners ready to contribute.",
    image: "/services_images/Talent-enablement.webp",
    href: "/hire-talent",
  },
  {
    code: "04",
    title: "Corporate Training",
    tag: "ENTERPRISE",
    description:
      "Customized upskilling sprints for engineering teams adopting modern cloud data and AI stacks.",
    image: "/services_images/Corporate-training.webp",
    href: "/consulting",
  },
  {
    code: "05",
    title: "Software & Data Platform Delivery",
    tag: "ENGINEERING",
    description:
      "Dedicated engineering execution for data pipelines, APIs, automation workflows, and AI agents.",
    image: "/services_images/Software-development.webp",
    href: "/consulting",
  },
];

export default function ServicesSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeService = services[activeIndex];

  return (
    <section className="border-t-[1.5px] border-[#111111] px-5 py-14 sm:px-8 lg:py-16">
      <div className="mx-auto max-w-[1140px]">
        <CanvasSectionHeader
          eyebrow="Services & Delivery"
          title="built for learners & enterprises"
          tag="(5 services)"
          subtitle="Select a service lane to inspect how we deliver."
          align="left"
        />

        <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1.05fr_0.95fr]">
          {/* Left Interactive Service List */}
          <div className="space-y-3">
            {services.map((service, idx) => {
              const isActive = idx === activeIndex;
              return (
                <div
                  key={service.code}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => setActiveIndex(idx)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setActiveIndex(idx);
                    }
                  }}
                  className={`cursor-pointer rounded-xl border-[1.5px] border-[#111111] p-4 transition-all ${
                    isActive
                      ? "bg-[#7CFF00] shadow-[4px_4px_0_#111111]"
                      : "bg-white hover:bg-[#FAF8FF]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="font-y2k-mono text-xs font-bold text-[#111111]">
                        {service.code}
                      </span>
                      <h3 className="font-jakarta text-base font-extrabold text-[#111111] sm:text-lg">
                        {service.title}
                      </h3>
                    </div>
                    <Plus
                      className={`h-4 w-4 shrink-0 text-[#111111] transition-transform duration-200 ${
                        isActive ? "rotate-45" : ""
                      }`}
                    />
                  </div>
                  {isActive && (
                    <p className="mt-2 pl-7 text-sm leading-relaxed text-[#111111]">
                      {service.description}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Right Preview Frame */}
          <div className="y2k-card overflow-hidden p-4">
            <div className="flex items-center justify-between border-b border-[#111111]/15 pb-3">
              <span className="font-y2k-mono rounded border border-[#111111] bg-[#FAF8FF] px-2.5 py-0.5 text-[11px] font-bold text-[#111111]">
                IMG // {activeService.code}
              </span>
              <span className="font-y2k-mono text-[11px] font-bold uppercase tracking-wider text-[#4A4A5A]">
                {activeService.tag}
              </span>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border border-[#111111] bg-[#FAF8FF]">
              <img
                src={activeService.image}
                alt={activeService.title}
                className="h-64 w-full object-cover sm:h-72"
              />
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <div>
                <h4 className="font-jakarta text-lg font-extrabold text-[#111111]">
                  {activeService.title}
                </h4>
                <p className="text-xs text-[#4A4A5A]">
                  {activeService.description}
                </p>
              </div>
              <Link
                href={activeService.href}
                className="y2k-btn-primary shrink-0 px-4 py-2 text-xs"
              >
                Explore
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
