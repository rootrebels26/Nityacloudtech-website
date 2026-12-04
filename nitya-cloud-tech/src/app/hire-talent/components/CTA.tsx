"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, CalendarDays, CheckCircle2 } from "lucide-react";

import Container from "./common/Container";

const callouts = [
  "Consultative hiring conversation",
  "Role-aligned shortlisting support",
  "Clear onboarding-oriented process",
];

export default function CTA() {
  return (
    <section id="hire-cta" className="bg-white py-20 lg:py-24">
      <Container>
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ amount: 0.2 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,0.06)] md:p-8 lg:p-10"
        >
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
            <div className="max-w-2xl">
              <span className="inline-flex rounded-full border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-900">
                Let&apos;s Connect
              </span>

              <h2 className="mt-6 text-3xl font-semibold tracking-tight text-slate-950 lg:text-4xl">
                Start a focused hiring conversation with a more structured approach.
              </h2>

              <p className="mt-5 max-w-xl text-base leading-8 text-slate-600">
                If you are hiring across analytics, data engineering, reporting,
                or AI workflows, we can help you move from requirement discussion
                to shortlist with a cleaner and more professional process.
              </p>

              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {callouts.map((item) => (
                  <div
                    key={item}
                    className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4"
                  >
                    <CheckCircle2 size={18} className="mt-0.5 text-blue-900" />
                    <p className="text-sm leading-6 text-slate-700">{item}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[1.75rem] border border-slate-200 bg-slate-50 p-5 lg:p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                Next Step
              </p>

              <h3 className="mt-4 text-xl font-semibold tracking-tight text-slate-950">
                Speak with our team about your hiring requirement.
              </h3>

              <p className="mt-3 text-sm leading-7 text-slate-600">
                Share the role, domain, and timeline. We&apos;ll help you review
                the process and identify the right direction for shortlisting.
              </p>

              <div className="mt-6 flex flex-col gap-3">
                <Link
                  href="/contact?type=hiring"
                  className="group inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-900 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-blue-800"
                >
                  Talk to Our Team
                  <ArrowRight
                    size={16}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </Link>

                <Link
                  href="#hiring-process"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
                >
                  <CalendarDays size={16} />
                  Review Hiring Process
                </Link>
              </div>
            </div>
          </div>
        </motion.div>
      </Container>
    </section>
  );
}
