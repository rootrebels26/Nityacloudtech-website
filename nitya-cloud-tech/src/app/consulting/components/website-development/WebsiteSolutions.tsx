"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Building2,
  GraduationCap,
  Hotel,
  Landmark,
  LayoutTemplate,
  ShoppingCart,
} from "lucide-react";

const solutions = [
  {
    icon: Building2,
    title: "Business websites",
    description:
      "Clean service websites for companies that need stronger credibility, better communication, and easier customer response.",
    accent: "For growing local and service-led brands",
    featured: true,
  },
  {
    icon: Landmark,
    title: "Corporate websites",
    description:
      "Structured multi-page websites for organizations that need polished presentation and stronger information hierarchy.",
    accent: "Formal, clear, trust-oriented",
  },
  {
    icon: ShoppingCart,
    title: "E-commerce pages",
    description:
      "Conversion-aware storefronts and product presentation pages built to simplify browsing and enquiry decisions.",
    accent: "Sales flow and product visibility",
  },
  {
    icon: GraduationCap,
    title: "Education websites",
    description:
      "Admission-focused websites for institutes and training brands that need program clarity and stronger digital presence.",
    accent: "Course and admission communication",
  },
  {
    icon: Hotel,
    title: "Hospitality websites",
    description:
      "Visual-first websites for hotels and restaurants that highlight experience, services, ambience, and booking interest.",
    accent: "Experience-led browsing",
  },
  {
    icon: LayoutTemplate,
    title: "Landing pages",
    description:
      "Focused campaign and service pages designed to keep messaging tight and user action obvious.",
    accent: "Launches, ads, promotions",
  },
];

export default function WebsiteSolutions() {
  const featured = solutions.find((item) => item.featured);
  const secondary = solutions.filter((item) => !item.featured);
  const FeaturedIcon = featured?.icon;

  return (
    <section
      id="solutions"
      className="bg-white px-4 py-16 sm:px-6 lg:px-8 lg:py-20"
    >
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-end">
          <div>
            <span className="inline-flex rounded-full border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-900">
              What We Build
            </span>
           
          </div>

          
        </div>

        <div className="mt-10 grid gap-4 lg:grid-cols-3">
          {featured ? (
            <motion.div
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ amount: 0.18 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-2xl border-2 border-[#111111] bg-[#111111] p-6 text-white shadow-[6px_6px_0_#C9B3FF] lg:col-span-2 lg:row-span-2 lg:p-8"
            >
              {FeaturedIcon ? (
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#111111] bg-[#7CFF00] text-[#111111]">
                  <FeaturedIcon size={22} />
                </div>
              ) : null}
              <p className="font-y2k-mono mt-6 text-xs font-bold uppercase tracking-[0.2em] text-[#7CFF00]">
                Featured Format
              </p>
              <h3 className="font-jakarta mt-3 max-w-xl text-3xl font-extrabold tracking-tight text-white">
                {featured.title}
              </h3>
              <p className="mt-4 max-w-2xl text-base leading-8 text-white/80">
                {featured.description}
              </p>

              <div className="mt-8 grid gap-4 md:grid-cols-3">
                {[
                  "Clear offer explanation",
                  "High-trust page sections",
                  "Better lead intent support",
                ].map((item) => (
                  <div
                    key={item}
                    className="rounded-xl border border-white/20 bg-white/10 px-4 py-4 text-sm text-white"
                  >
                    {item}
                  </div>
                ))}
              </div>

              <Link
                href="/contact?type=consulting"
                className="y2k-btn-accent group mt-8 inline-flex items-center gap-2 px-6 py-3.5 text-sm"
              >
                Plan Your Website Scope
                <ArrowRight
                  size={16}
                  className="transition-transform group-hover:translate-x-1"
                />
              </Link>
            </motion.div>
          ) : null}

          {secondary.map((service, index) => {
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
                className="rounded-[1.75rem] border border-slate-200 bg-slate-50 p-6 transition-colors duration-300 hover:bg-white hover:shadow-[0_18px_50px_rgba(15,23,42,0.07)]"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-blue-900">
                    <Icon size={20} />
                  </div>
                  <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold tracking-[0.18em] text-slate-500">
                    {service.accent}
                  </span>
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
