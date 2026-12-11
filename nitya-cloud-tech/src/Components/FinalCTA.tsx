"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, MessageSquare } from "lucide-react";
import { NeonSuperscriptTag, TextSelectionHighlight } from "@/Components/y2k/Y2KPrimitives";

export default function FinalCTA() {
  return (
    <section className="border-t-[1.5px] border-[#111111] px-5 py-14 sm:px-8 lg:py-16">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.4 }}
        className="relative mx-auto max-w-[1060px] rounded-2xl border-2 border-[#111111] bg-[#C9B3FF]/35 p-8 text-center shadow-[6px_6px_0_#59FF00] sm:p-12"
      >
        {/* 4 Neon Corner Nodes */}
        <span className="pointer-events-none absolute -left-1.5 -top-1.5 h-3 w-3 border border-[#111111] bg-[#59FF00]" />
        <span className="pointer-events-none absolute -right-1.5 -top-1.5 h-3 w-3 border border-[#111111] bg-[#59FF00]" />
        <span className="pointer-events-none absolute -bottom-1.5 -left-1.5 h-3 w-3 border border-[#111111] bg-[#59FF00]" />
        <span className="pointer-events-none absolute -bottom-1.5 -right-1.5 h-3 w-3 border border-[#111111] bg-[#59FF00]" />

        <div className="flex justify-center">
          <TextSelectionHighlight>Start With Nitya CloudTech</TextSelectionHighlight>
        </div>

        <h2 className="font-jakarta mt-6 text-3xl font-extrabold tracking-[-0.04em] text-[#111111] sm:text-5xl">
          ready to build or upskill{" "}
          <NeonSuperscriptTag>(now)</NeonSuperscriptTag>
        </h2>

        <p className="font-editorial mt-2 text-3xl italic text-[#111111] sm:text-4xl">
          Talk with our engineering &amp; admissions team.
        </p>

        <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#4A4A5A] sm:text-base">
          Explore upcoming live batches, schedule corporate training, or discuss
          cloud data consulting and pre-trained hiring for your team.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
          <Link href="/programs/live" className="y2k-btn-primary px-6 py-3 text-sm">
            Explore Training Programs
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link href="/contact" className="y2k-btn-accent px-6 py-3 text-sm">
            <MessageSquare className="h-4 w-4" />
            Contact Our Team
          </Link>
        </div>
      </motion.div>
    </section>
  );
}
