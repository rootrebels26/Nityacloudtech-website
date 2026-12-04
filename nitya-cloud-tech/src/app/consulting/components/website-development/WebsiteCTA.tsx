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
          className="overflow-hidden rounded-[2.2rem] bg-blue-950"
        >
          <div className="grid lg:grid-cols-[minmax(0,1.05fr)_24rem]">
            <div className="px-6 py-10 text-white md:px-8 lg:px-10">
              <span className="inline-flex rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-medium text-white/90">
                Start Your Website Project
              </span>

              <h2 className="mt-6 max-w-2xl text-3xl font-semibold tracking-tight text-white lg:text-4xl">
                Let’s build a website that feels modern, credible, and easier for customers to trust.

              </h2>

              <p className="mt-5 max-w-2xl text-base leading-8 text-blue-100/85">
                If you already know the kind of website you need, or you only
                know that the current one is not working well enough, we can
                help define the right next version.
              </p>

              <div className="mt-8 grid gap-3 md:grid-cols-3">
                {checklist.map((item) => (
                  <div
                    key={item}
                    className="rounded-[1.4rem] border border-white/10 bg-white/5 px-4 py-4 text-sm leading-6 text-blue-50"
                  >
                    {item}
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-white/10 bg-white px-6 py-8 lg:border-l lg:border-t-0 lg:px-7">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-900">
                Next Step
              </p>
              <h3 className="mt-4 text-xl font-semibold tracking-tight text-slate-950">
                Talk with us about your website requirement.
              </h3>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                Share your business type, pages you need, and what feels missing
                from your current online presence.
              </p>

              <div className="mt-6 flex flex-col gap-3">
                <Link
                  href="/contact?type=consulting"
                  className="group inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-950 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800"
                >
                  Book a Website Discussion
                  <ArrowRight
                    size={16}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </Link>

                <Link
                  href="/contact?type=consulting"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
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
