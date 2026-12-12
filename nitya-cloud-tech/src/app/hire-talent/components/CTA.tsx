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
          className="y2k-card p-6 md:p-8 lg:p-10"
        >
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
            <div className="max-w-2xl">
              <span className="font-y2k-mono inline-flex rounded-full border border-[#111111] bg-[#7CFF00] px-4 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#111111]">
                Let&apos;s Connect
              </span>

              <h2 className="font-jakarta mt-6 text-3xl font-extrabold tracking-tight text-[#111111] lg:text-4xl">
                Start a focused hiring conversation with a more structured approach.
              </h2>

              <p className="mt-5 max-w-xl text-base leading-8 text-[#4A4A5A]">
                If you are hiring across analytics, data engineering, reporting,
                or AI workflows, we can help you move from requirement discussion
                to shortlist with a cleaner and more professional process.
              </p>

              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {callouts.map((item) => (
                  <div
                    key={item}
                    className="flex items-start gap-3 rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] px-4 py-4"
                  >
                    <CheckCircle2 size={18} className="mt-0.5 text-[#6D28D9]" />
                    <p className="text-sm font-medium leading-6 text-[#111111]">{item}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border-2 border-[#111111] bg-[#F3ECFF] p-5 shadow-[5px_5px_0_#111111] lg:p-6">
              <p className="font-y2k-mono text-xs font-bold uppercase tracking-[0.2em] text-[#6D28D9]">
                Next Step
              </p>

              <h3 className="font-jakarta mt-4 text-xl font-extrabold tracking-tight text-[#111111]">
                Speak with our team about your hiring requirement.
              </h3>

              <p className="mt-3 text-sm leading-7 text-[#4A4A5A]">
                Share the role, domain, and timeline. We&apos;ll help you review
                the process and identify the right direction for shortlisting.
              </p>

              <div className="mt-6 flex flex-col gap-3">
                <Link
                  href="/contact?type=hiring"
                  className="y2k-btn-accent group inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm"
                >
                  Talk to Our Team
                  <ArrowRight
                    size={16}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </Link>

                <Link
                  href="#hiring-process"
                  className="y2k-btn-secondary inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm"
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
