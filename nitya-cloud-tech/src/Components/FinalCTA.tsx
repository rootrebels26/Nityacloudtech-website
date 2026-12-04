"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { motion } from "framer-motion";

export default function FinalCTA() {
  return (
    <section className="bg-white px-6 py-16">
      <div className="mx-auto max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="relative overflow-hidden rounded-[32px] bg-blue-950 px-6 py-14 text-center text-slate-300 md:px-12"
        >
         
          <div className="relative z-10 mx-auto max-w-3xl">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.22em] text-blue-100">
              Start With Nitya CloudTech
            </p>

            <h2 className="text-3xl font-extrabold tracking-[-0.04em] md:text-5xl">
              Learn with us. Build with us. Hire from us.
            </h2>

            <p className="mx-auto mt-5 max-w-2xl text-sm leading-7 text-blue-100 md:text-base">
              Whether you are a learner building your career or a company
              looking for skilled technology talent, Nitya CloudTech helps you
              move forward with confidence.
            </p>

            <div className="mt-8 flex flex-col justify-center gap-4 sm:flex-row">
              <Link
                href="/programs"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-200 px-6 py-3 text-sm font-bold text-blue-900 transition hover:bg-blue-50"
              >
                Explore Training
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href="/contact?type=consulting"
                className="inline-flex items-center justify-center rounded-xl border border-white/30 bg-white/10 px-6 py-3 text-sm font-bold text-white backdrop-blur-xl transition hover:bg-white/20"
              >
                Book Consultation
              </Link>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
