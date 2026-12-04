"use client";

import { motion } from "framer-motion";
import {
  Globe2,
  Cloud,
  BarChart3,
  Bot,
  Users,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";

const services = [
  {
    icon: Globe2,
    title: "Website & Web App Development",
    desc: "Modern websites, landing pages, dashboards, and scalable web applications.",
  },
  {
    icon: Cloud,
    title: "Cloud & Data Engineering",
    desc: "Data pipelines, cloud workflows, lakehouse architecture, and ETL systems.",
  },
  {
    icon: BarChart3,
    title: "BI Dashboards",
    desc: "Power BI dashboards, KPI tracking, reporting systems, and analytics solutions.",
  },
  {
    icon: Bot,
    title: "AI Automation",
    desc: "Chatbots, smart workflows, lead automation, and AI-powered business tools.",
  },
  {
    icon: Users,
    title: "IT Staffing Support",
    desc: "Access trained, project-ready talent for short-term or long-term business needs.",
  },
];

export default function ConsultingServices() {
  return (
    <section className="bg-[#f8fbff] px-6 py-16">
      <div className="mx-auto max-w-6xl">
        <div className="mb-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-blue-600">
              Consulting Services
            </p>

            <h2 className="text-3xl font-extrabold tracking-[-0.04em] text-[#0b1220] md:text-4xl">
              Technology solutions for growing businesses.
            </h2>
          </div>

          <Link
            href="/consulting"
            className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600"
          >
            View Consulting
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {services.map((item, index) => {
            const Icon = item.icon;

            return (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: index * 0.06 }}
                className="rounded-[24px] border border-blue-100 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
              >
                <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-md">
                  <Icon className="h-5 w-5" />
                </div>

                <h3 className="text-lg font-bold tracking-[-0.03em] text-[#0b1220]">
                  {item.title}
                </h3>

                <p className="mt-3 text-sm leading-7 text-[#5b6475]">
                  {item.desc}
                </p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}