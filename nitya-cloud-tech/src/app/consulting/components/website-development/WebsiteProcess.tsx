"use client";

import { motion } from "framer-motion";
import {
  Brush,
  LayoutTemplate,
  Rocket,
  Search,
  Wrench,
} from "lucide-react";

const process = [
  {
    number: "01",
    title: "Discover",
    description:
      "We understand your business, audience, and what the website needs to do beyond simply looking good.",
    icon: Search,
  },
  {
    number: "02",
    title: "Map the structure",
    description:
      "We plan sections, content hierarchy, and how users should move through the page from first impression to enquiry.",
    icon: LayoutTemplate,
  },
  {
    number: "03",
    title: "Design the experience",
    description:
      "The visual direction is built around trust, clarity, responsiveness, and brand fit.",
    icon: Brush,
  },
  {
    number: "04",
    title: "Develop and refine",
    description:
      "We implement the website, test key sections, and fine-tune content presentation before launch.",
    icon: Wrench,
  },
  {
    number: "05",
    title: "Launch with confidence",
    description:
      "The site is prepared for release with a cleaner structure and a stronger foundation for future updates.",
    icon: Rocket,
  },
];

export default function WebsiteProcess() {
  return (
    <section
      id="process"
      className="bg-white px-4 py-16 sm:px-6 lg:px-8 lg:py-20"
    >
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-8 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-12">
          <motion.div
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ amount: 0.18 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="lg:sticky lg:top-24 lg:h-fit"
          >
            <span className="inline-flex rounded-full border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-900">
              Website Process
            </span>
            <h2 className="mt-6 text-3xl font-semibold tracking-tight text-slate-950 md:text-3xl">
              From Strategy to Launch — A Clear Website Delivery Process
            </h2>
            <p className="mt-5 text-base leading-8 text-slate-600 lg:text-lg">
            We follow a clear process to understand your business, plan the right structure, design the experience, develop the website, and prepare it for launch.
            </p>
          </motion.div>

          <div className="relative">
            <div className="absolute bottom-0 left-[1.55rem] top-0 w-px bg-slate-200 sm:left-8" />

            <div className="space-y-5">
              {process.map((step, index) => {
                const Icon = step.icon;

                return (
                  <motion.div
                    key={step.number}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ amount: 0.18 }}
                    transition={{
                      duration: 0.55,
                      delay: index * 0.05,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="relative pl-14 sm:pl-20"
                  >
                    <div className="absolute left-0 top-0 flex h-12 w-12 items-center justify-center rounded-xl border-[1.5px] border-[#111111] bg-[#7CFF00] text-[#111111] sm:left-2">
                      <Icon size={20} />
                    </div>

                    <div className="y2k-card p-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="font-y2k-mono text-xs font-bold tracking-[0.2em] text-[#6D28D9]">
                          STEP {step.number}
                        </span>
                        <span className="rounded-full border border-[#111111] bg-[#F3ECFF] px-3 py-1 text-xs font-bold tracking-[0.14em] text-[#111111]">
                          Website Delivery
                        </span>
                      </div>

                      <h3 className="font-jakarta mt-3 text-xl font-extrabold tracking-tight text-[#111111]">
                        {step.title}
                      </h3>
                      <p className="mt-3 max-w-2xl text-sm leading-7 text-[#4A4A5A]">
                        {step.description}
                      </p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
