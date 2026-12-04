"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Bot,
  BriefcaseBusiness,
  Cloud,
  FileText,
  GraduationCap,
  PieChart,
  CheckCircle2,
} from "lucide-react";

const services = [
  {
    icon: BarChart3,
    title: "Data Analytics",
    description:
      "Interactive analytics systems, KPI dashboards, and decision-support reporting for growing organizations.",
  },
  {
    icon: PieChart,
    title: "Business Intelligence",
    description:
      "Structured business intelligence layers that turn operational data into usable visibility.",
  },
  {
    icon: Bot,
    title: "AI and Automation",
    description:
      "Automation-led workflows and applied AI use cases designed to improve operational efficiency.",
  },
  {
    icon: Cloud,
    title: "Cloud Solutions",
    description:
      "Cloud-ready environments, modernization support, and scalable infrastructure alignment.",
  },
  {
    icon: FileText,
    title: "Reporting Systems",
    description:
      "Automated reporting workflows, structured monitoring, and business-facing visibility systems.",
  },
  {
    icon: GraduationCap,
    title: "Corporate Training",
    description:
      "Capability-building programs that help internal teams adopt modern tools and workflows effectively.",
  },
];

const supportingPoints = [
  "Services framed around business outcomes, not feature lists",
  "Consultancy-ready presentation with cleaner scanning",
  "Designed for decision-makers evaluating execution capability",
];

export default function ServicesGrid() {
  return (
    <section className="bg-white px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-14">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ amount: 0.18 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="lg:sticky lg:top-24 lg:self-start"
        >
          <span className="inline-flex rounded-full border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-900">
            Consulting Services
          </span>

          <h2 className="mt-6 max-w-xl text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
            Practical solution areas for organizations scaling modern operations.
          </h2>

          <p className="mt-5 max-w-xl text-base leading-8 text-slate-600 lg:text-lg">
            The service portfolio is positioned around implementation value,
            operational clarity, and the systems businesses need to improve
            reporting, automation, and delivery efficiency.
          </p>

          <div className="mt-8 rounded-[1.75rem] border border-slate-200 bg-slate-50 p-6">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-blue-900">
                <BriefcaseBusiness size={20} />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                  Service Positioning
                </p>
                <p className="mt-2 text-sm leading-7 text-slate-600">
                  Built for businesses that want more than advisory language and
                  need a consulting partner focused on real execution.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 space-y-3">
            {supportingPoints.map((point) => (
              <div key={point} className="flex items-start gap-3">
                <CheckCircle2 size={18} className="mt-0.5 text-blue-900" />
                <p className="text-sm leading-7 text-slate-600">{point}</p>
              </div>
            ))}
          </div>

          <Link
            href="/contact?type=consulting"
            className="group mt-8 inline-flex items-center gap-2 rounded-2xl bg-blue-900 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            Discuss Your Requirements
            <ArrowRight
              size={16}
              className="transition-transform group-hover:translate-x-1"
            />
          </Link>
        </motion.div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {services.map((service, index) => {
            const Icon = service.icon;

            return (
              <motion.div
                key={service.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ amount: 0.18 }}
                transition={{
                  duration: 0.55,
                  delay: index * 0.05,
                  ease: [0.22, 1, 0.36, 1],
                }}
                whileHover={{
                  y: -4,
                  transition: { duration: 0.2, ease: "easeOut" },
                }}
                className="rounded-[1.75rem] border border-slate-200 bg-white p-6 shadow-sm transition-shadow duration-300 hover:shadow-[0_18px_50px_rgba(15,23,42,0.07)]"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-900">
                  <Icon size={20} />
                </div>

                <h3 className="mt-6 text-lg font-semibold tracking-tight text-slate-950">
                  {service.title}
                </h3>

                <p className="mt-3 text-sm leading-7 text-slate-600">
                  {service.description}
                </p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
