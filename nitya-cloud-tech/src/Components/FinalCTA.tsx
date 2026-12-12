"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, MessageSquare } from "lucide-react";

const perks = [
  "Live instructor-led cohorts & labs",
  "1:1 architecture & portfolio reviews",
  "AI Resume Builder & Mock Interviews",
  "Corporate training & consulting options",
];

export default function FinalCTA() {
  return (
    <section className="bg-white px-4 py-14 sm:px-6 lg:py-20">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.4 }}
        className="mx-auto grid max-w-[1140px] items-center gap-8 rounded-[20px] bg-gradient-to-br from-[#0B102E] via-[#172259] to-[#243B94] p-8 text-white shadow-xl sm:p-12 lg:grid-cols-[1.15fr_0.85fr]"
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#F59E0B]">
            Ready To Take The Next Step
          </p>

          <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            The time to think is over:{" "}
            <span className="font-editorial font-normal italic text-[#93C5FD]">
              It&apos;s time to act.
            </span>
          </h2>

          <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">
            Explore upcoming live batches, schedule corporate upskilling, or
            discuss cloud data consulting and pre-trained hiring for your team.
          </p>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5">
            <Link
              href="/contact?type=consulting"
              className="inline-flex h-[48px] w-full items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-[#202658] shadow-md transition hover:bg-[#EEF2FF] sm:w-auto"
            >
              <MessageSquare className="h-4 w-4" />
              Get Instant Callback
            </Link>
            <Link
              href="/programs/live"
              className="inline-flex h-[48px] w-full items-center justify-center gap-2 rounded-full border border-white/30 px-6 text-sm font-semibold text-white transition hover:bg-white/10 sm:w-auto"
            >
              Explore Live Programs
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
            What You Get With Nitya CloudTech
          </p>
          <ul className="mt-4 space-y-3">
            {perks.map((perk) => (
              <li
                key={perk}
                className="flex items-center gap-2.5 text-sm text-slate-100"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#F59E0B]" />
                <span>{perk}</span>
              </li>
            ))}
          </ul>
        </div>
      </motion.div>
    </section>
  );
}
