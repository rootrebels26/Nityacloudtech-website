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
    <section id="hire-cta" className="bg-white py-16 lg:py-20">
      <Container>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45 }}
          className="rounded-3xl bg-gradient-to-br from-[#0B102E] via-[#172259] to-[#243B94] p-7 text-white shadow-xl sm:p-10 lg:p-12"
        >
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-center">
            <div className="max-w-2xl">
              <span className="inline-flex rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
                Let&apos;s Connect
              </span>

              <h2 className="mt-4 text-3xl font-bold tracking-tight text-white lg:text-4xl">
                Start a focused hiring conversation with a structured approach.
              </h2>

              <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">
                If you are hiring across analytics, data engineering, reporting,
                or AI workflows, we can help you move from requirement
                discussion to shortlist cleanly.
              </p>

              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                {callouts.map((item) => (
                  <div
                    key={item}
                    className="flex items-start gap-2 rounded-xl border border-white/15 bg-white/10 p-3 text-xs leading-5 text-slate-100"
                  >
                    <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[#F59E0B]" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-white/15 bg-white p-6 text-[#111827] shadow-lg">
              <p className="inline-block rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#3B5BDB]">
                Next Step
              </p>

              <h3 className="mt-3 text-xl font-bold tracking-tight text-[#202658]">
                Speak with our team about your hiring requirement.
              </h3>

              <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                Share the role, domain, and timeline. We&apos;ll help you review
                the process and identify the right shortlist direction.
              </p>

              <div className="mt-5 flex flex-col gap-2.5">
                <Link
                  href="/contact?type=hiring"
                  className="y2k-btn-primary w-full justify-center text-sm"
                >
                  Talk to Our Team
                  <ArrowRight size={16} />
                </Link>

                <Link
                  href="/contact?type=consulting"
                  className="y2k-btn-secondary w-full justify-center text-sm"
                >
                  <CalendarDays size={15} />
                  Book Consultation
                </Link>
              </div>
            </div>
          </div>
        </motion.div>
      </Container>
    </section>
  );
}
