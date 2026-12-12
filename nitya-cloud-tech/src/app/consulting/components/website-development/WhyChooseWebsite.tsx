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
          className="overflow-hidden rounded-2xl border-2 border-[#111111] bg-white shadow-[6px_6px_0_#C9B3FF]"
        >
          <div className="grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <div className="relative overflow-hidden border-b-2 border-[#111111] bg-[#F3ECFF] px-6 py-10 text-[#111111] lg:border-b-0 lg:border-r-2 md:px-8 lg:px-10">
              <div className="relative">
                <div className="font-y2k-mono inline-flex items-center gap-2 rounded-full border border-[#111111] bg-[#7CFF00] px-4 py-1.5 text-xs font-bold text-[#111111]">
                  <Sparkles size={14} />
                  Why Businesses Choose This
                </div>

                

                <p className="mt-5 max-w-md text-base leading-8 text-[#4A4A5A]">
                  Our approach ensures your website not only looks great but also performs well and scales with your business needs.
                </p>

                <div className="mt-8 space-y-4">
                  {[
                    "Clear communication, responsive design.",
                    "SEO-ready structure.",
                    "Scalable development support.",
                  ].map((item) => (
                    <div key={item} className="flex items-start gap-3">
                      <span className="mt-2 h-2.5 w-2.5 rounded-full border border-[#111111] bg-[#7CFF00]" />
                      <p className="text-sm font-medium leading-7 text-[#111111]">{item}</p>
                    </div>
                  ))}
                </div>

                <Link
                  href="/contact?type=consulting"
                  className="y2k-btn-accent group mt-8 inline-flex items-center gap-2 px-6 py-3.5 text-sm"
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
