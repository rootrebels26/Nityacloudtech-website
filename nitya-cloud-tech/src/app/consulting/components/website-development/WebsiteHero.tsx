"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  MonitorSmartphone,
} from "lucide-react";

const proofPoints = [
  "Lead-focused website strategy",
  "Mobile-first responsive experience",
  "SEO-ready architecture",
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
                className="y2k-btn-accent group inline-flex items-center gap-2 px-6 py-3.5 text-sm"
              >
               Request a Website Proposal
                <ArrowRight
                  size={16}
                  className="transition-transform group-hover:translate-x-1"
                />
              </Link>

              <Link
                href="#solutions"
                className="y2k-btn-secondary inline-flex items-center px-6 py-3.5 text-sm"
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
            <Image
              src="/icons/webdev.png"
              alt="Website Development Services illustration"
              width={520}
              height={420}
              priority
              className="mx-auto h-auto w-full max-w-[420px] object-contain"
            />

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
