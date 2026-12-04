"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Gauge,
  MonitorSmartphone,
  SearchCheck,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const features = [
  {
    icon: MonitorSmartphone,
    title: "Responsive experience",
    description:
      "Designed to feel clean and usable across phones, tablets, laptops, and larger screens.",
  },
  {
    icon: SearchCheck,
    title: "Search-ready structure",
    description:
      "Section hierarchy and service content are arranged to support visibility and better discoverability.",
  },
  {
    icon: Gauge,
    title: "Performance awareness",
    description:
      "The page structure avoids unnecessary clutter so content loads and scans more confidently.",
  },
  {
    icon: ShieldCheck,
    title: "Scalable foundation",
    description:
      "Built so you can add more service blocks, proof sections, or future pages without redesigning everything.",
  },
];

export default function WhyChooseWebsite() {
  return (
    <section className="bg-slate-50 px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <div className="mx-auto max-w-7xl">
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ amount: 0.18 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden rounded-[2.2rem] border border-slate-200 bg-white"
        >
          <div className="grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <div className="relative overflow-hidden bg-blue-950 px-6 py-10 text-white md:px-8 lg:px-10">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.14),_transparent_60%)]" />
              <div className="relative">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-medium text-white/90">
                  <Sparkles size={14} />
                  Why Businesses Choose This
                </div>

                

                <p className="mt-5 max-w-md text-base leading-8 text-blue-100/85">
                  Our approach ensures your website not only looks great but also performs well and scales with your business needs.
                </p>

                <div className="mt-8 space-y-4">
                  {[
                    "Clear communication, responsive design.",
                    "SEO-ready structure.",
                    "Scalable development support.",
                  ].map((item) => (
                    <div key={item} className="flex items-start gap-3">
                      <span className="mt-1.5 h-2.5 w-2.5 rounded-full bg-blue-200" />
                      <p className="text-sm leading-7 text-blue-100/85">{item}</p>
                    </div>
                  ))}
                </div>

                <Link
                  href="/contact?type=consulting"
                  className="group mt-8 inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-sm font-semibold text-blue-950 transition hover:bg-blue-50"
                >
                  Discuss Website Goals
                  <ArrowRight
                    size={16}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </Link>
              </div>
            </div>

            <div className="grid gap-0 md:grid-cols-2">
              {features.map((item, index) => {
                const Icon = item.icon;
                const borderClass = index % 2 === 0 ? "md:border-r" : "";
                const rowClass = index < 2 ? "border-b" : "";

                return (
                  <motion.div
                    key={item.title}
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ amount: 0.18 }}
                    transition={{
                      duration: 0.5,
                      delay: index * 0.05,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className={`border-slate-200 p-6 md:p-8 ${borderClass} ${rowClass}`}
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-900">
                      <Icon size={20} />
                    </div>
                    <h3 className="mt-5 text-lg font-semibold tracking-tight text-slate-950">
                      {item.title}
                    </h3>
                    <p className="mt-3 text-sm leading-7 text-slate-600">
                      {item.description}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
