"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Phone } from "lucide-react";

const checklist = [
  "New website for your business or service",
  "Redesign of an outdated website",
  "Landing page for a new campaign or offer",
];

export default function WebsiteCTA() {
  return (
    <section className="bg-white px-4 pb-16 sm:px-6 lg:px-8 lg:pb-20">
      <div className="mx-auto max-w-7xl">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ amount: 0.18 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden rounded-2xl border-2 border-[#111111] bg-[#111111] shadow-[8px_8px_0_#C9B3FF]"
        >
          <div className="grid lg:grid-cols-[minmax(0,1.05fr)_24rem]">
            <div className="px-6 py-10 text-white md:px-8 lg:px-10">
              <span className="font-y2k-mono inline-flex rounded-full bg-[#7CFF00] px-4 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-[#111111]">
                Start Your Website Project
              </span>

              <h2 className="font-jakarta mt-6 max-w-2xl text-3xl font-extrabold tracking-tight text-white lg:text-4xl">
                Let’s build a website that feels modern, credible, and easier for customers to trust.

              </h2>

              <p className="mt-5 max-w-2xl text-base leading-8 text-white/80">
                If you already know the kind of website you need, or you only
                know that the current one is not working well enough, we can
                help define the right next version.
              </p>

              <div className="mt-8 grid gap-3 md:grid-cols-3">
                {checklist.map((item) => (
                  <div
                    key={item}
                    className="rounded-xl border border-white/20 bg-white/10 px-4 py-4 text-sm leading-6 text-white"
                  >
                    {item}
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t-2 border-[#111111] bg-white px-6 py-8 lg:border-l-2 lg:border-t-0 lg:px-7">
              <p className="font-y2k-mono text-xs font-bold uppercase tracking-[0.2em] text-[#6D28D9]">
                Next Step
              </p>
              <h3 className="font-jakarta mt-4 text-xl font-extrabold tracking-tight text-[#111111]">
                Talk with us about your website requirement.
              </h3>
              <p className="mt-3 text-sm leading-7 text-[#4A4A5A]">
                Share your business type, pages you need, and what feels missing
                from your current online presence.
              </p>

              <div className="mt-6 flex flex-col gap-3">
                <Link
                  href="/contact?type=consulting"
                  className="y2k-btn-accent group inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm"
                >
                  Book a Website Discussion
                  <ArrowRight
                    size={16}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </Link>

                <Link
                  href="/contact?type=consulting"
                  className="y2k-btn-secondary inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm"
                >
                  <Phone size={16} />
                  Contact Our Team
                </Link>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
