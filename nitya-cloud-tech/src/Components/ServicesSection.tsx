"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import SkeletonImage from "@/Components/SkeletonImage";
import { CanvasSectionHeader } from "@/Components/y2k/Y2KPrimitives";

const services = [
  {
    code: "01",
    title: "IT & Cloud Training",
    tag: "Live Cohorts",
    description:
      "Role-focused training in Microsoft Fabric, Databricks, Snowflake, AWS Data Engineering, and Agentic AI.",
    image: "/services_images/IT-training.webp",
    href: "/programs/live",
  },
  {
    code: "02",
    title: "Technology Consulting",
    tag: "Architecture",
    description:
      "Cloud migration, medallion lakehouse design, data governance, and BI platform modernization.",
    image: "/services_images/Technology-consulting.webp",
    href: "/consulting",
  },
  {
    code: "03",
    title: "Talent Enablement & Hiring",
    tag: "Pre-Vetted",
    description:
      "Connect with trained data engineers, analytics developers, and cloud practitioners ready to contribute.",
    image: "/services_images/Talent-enablement.webp",
    href: "/hire-talent",
  },
  {
    code: "04",
    title: "Corporate Training",
    tag: "Enterprise",
    description:
      "Customized upskilling sprints for engineering teams adopting modern cloud data and AI stacks.",
    image: "/services_images/Corporate-training.webp",
    href: "/consulting",
  },
  {
    code: "05",
    title: "Software & Data Platform Delivery",
    tag: "Engineering",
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
    <section className="bg-white px-4 py-14 sm:px-6 lg:py-20">
      <div className="mx-auto max-w-[1200px]">
        <CanvasSectionHeader
          eyebrow="Services & Delivery"
          title="Built For Learners & Enterprises"
          subtitle="Select a service lane to inspect how we deliver."
          align="left"
        />

        <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1.05fr_0.95fr]">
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
                  className={`cursor-pointer rounded-xl border p-4 transition-all ${
                    isActive
                      ? "border-[#4361EE] bg-[#EEF2FF] shadow-sm"
                      : "border-[#E5E7EB] bg-white hover:bg-[#F8FAFC]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className={`text-xs font-bold ${
                          isActive ? "text-[#4361EE]" : "text-[#94A3B8]"
                        }`}
                      >
                        {service.code}
                      </span>
                      <h3 className="text-base font-bold text-[#202658] sm:text-lg">
                        {service.title}
                      </h3>
                    </div>
                    <Plus
                      className={`h-4 w-4 shrink-0 text-[#202658] transition-transform duration-200 ${
                        isActive ? "rotate-45 text-[#4361EE]" : ""
                      }`}
                    />
                  </div>
                  {isActive && (
                    <p className="mt-2 pl-7 text-sm leading-relaxed text-[#4B5563]">
                      {service.description}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="y2k-card interactive-card overflow-hidden p-5">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <span className="rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#3B5BDB]">
                {activeService.tag}
              </span>
              <span className="text-xs font-medium text-[#64748B]">
                Service {activeService.code} / 05
              </span>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#F8FAFC]">
              <SkeletonImage
                src={activeService.image}
                alt={activeService.title}
                wrapperClassName="relative h-64 w-full sm:h-72"
                className="h-64 w-full object-cover sm:h-72"
              />
            </div>

            <div className="mt-4 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h4 className="text-lg font-bold text-[#202658]">
                  {activeService.title}
                </h4>
                <p className="mt-0.5 text-xs text-[#4B5563]">
                  {activeService.description}
                </p>
              </div>
              <Link
                href={activeService.href}
                className="y2k-btn-primary w-full shrink-0 justify-center px-4 py-2 text-xs sm:w-auto"
              >
                Explore
                <ArrowRight className="btn-arrow h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
