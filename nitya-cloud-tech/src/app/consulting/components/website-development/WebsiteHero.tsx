"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Globe2,
  LayoutPanelTop,
  MonitorSmartphone,
  SearchCheck,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const proofPoints = [
  "Lead-focused website strategy",
  "Mobile-first responsive experience",
  "SEO-ready architecture",
];

const serviceAreas = [
  {
    title: "Corporate Websites",
    icon: Globe2,
  },
  {
    title: "Business Landing Pages",
    icon: LayoutPanelTop,
  },
  {
    title: "Website Redesign & Modernization",
    icon: MonitorSmartphone,
  },
  {
    title: "SEO-Optimized Development",
    icon: SearchCheck,
  },
];

const quickStats = [
  {
    value: "01",
    label: "100% Responsive",
  },
  {
    value: "02",
    label: "SEO Ready",
  },
  {
    value: "03",
    label: "Fast Loading",
  },
];

export default function WebsiteHero() {
  return (
    <section className="relative overflow-hidden bg-[linear-gradient(180deg,#eff6ff_0%,#ffffff_58%,#f8fafc_100%)] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      {/* <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(circle_at_top,_rgba(29,78,216,0.16),_transparent_58%)]" />
      <div className="pointer-events-none absolute -left-16 top-32 h-64 w-64 rounded-full bg-blue-100/40 blur-3xl" />
      <div className="pointer-events-none absolute -right-12 bottom-8 h-64 w-64 rounded-full bg-sky-100/50 blur-3xl" /> */}

      <div className="relative mx-auto max-w-7xl">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_30rem] lg:items-center">
          <motion.div
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white/90 px-4 py-2 text-sm font-medium text-blue-900 shadow-sm backdrop-blur">
              <MonitorSmartphone size={14} />
              Website Development Services
            </div>

            <h1 className="mt-7 max-w-3xl text-4xl font-semibold leading-tight tracking-tight text-slate-950 md:text-4xl">
              Websites that look professional, load smoothly, and turn visitors into enquiries.
            </h1>

            <p className="mt-6 max-w-2xl text-base leading-8 text-slate-600 lg:text-lg">
              We design and develop business websites, landing pages, and redesigns with clear messaging, responsive layouts, SEO-ready structure, and smooth enquiry flow.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/contact?type=consulting"
                className="group inline-flex items-center gap-2 rounded-2xl bg-blue-900 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-blue-800"
              >
               Request a Website Proposal
                <ArrowRight
                  size={16}
                  className="transition-transform group-hover:translate-x-1"
                />
              </Link>

              <Link
                href="#solutions"
                className="inline-flex items-center rounded-2xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
              >
                See What We Build
              </Link>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              {proofPoints.map((item) => (
                <div
                  key={item}
                  className="rounded-2xl border border-slate-200 bg-white/90 px-4 py-4 text-sm leading-6 text-slate-700 shadow-sm backdrop-blur"
                >
                  <div className="flex items-start gap-3">
                    <CheckCircle2 size={18} className="mt-0.5 text-blue-900" />
                    <span>{item}</span>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 26, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="relative"
          >
            <div className="rounded-[2rem] border border-slate-200 bg-white p-4 shadow-[0_24px_70px_rgba(15,23,42,0.08)]">
              <div className="rounded-[1.6rem] bg-slate-950 p-5 text-white">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-white/35" />
                    <span className="h-2.5 w-2.5 rounded-full bg-white/35" />
                    <span className="h-2.5 w-2.5 rounded-full bg-white/35" />
                  </div>
                  <span className="text-xs font-medium tracking-[0.2em] text-white/60">
                   OUR APPROACH
                  </span>
                </div>

                <div className="mt-5 rounded-[1.4rem] bg-white p-4 text-slate-900">
                  <div className="rounded-[1.2rem] bg-blue-50 p-5">
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-900">
                      Website strategy
                    </p>
                    <h2 className="mt-3 text-2xl font-semibold tracking-tight text-slate-950">
                     Built for Credibility, Visibility, and Business Growth
                    </h2>
                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                      {serviceAreas.map((item) => {
                        const Icon = item.icon;

                        return (
                          <div
                            key={item.title}
                            className="rounded-2xl border border-blue-100 bg-white px-4 py-3"
                          >
                            <div className="flex items-center gap-3">
                              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-900">
                                <Icon size={17} />
                              </div>
                              <p className="text-sm font-medium text-slate-800">
                                {item.title}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                 
                </div>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {quickStats.map((item) => (
                <div
                  key={item.label}
                  className="rounded-[1.4rem] border border-slate-200 bg-white/90 px-4 py-4 shadow-sm backdrop-blur"
                >
                  <p className="text-sm font-semibold tracking-[0.18em] text-blue-900">
                    {item.value}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    {item.label}
                  </p>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
