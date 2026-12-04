"use client";

import { motion } from "framer-motion";
import { Building2, HeartHandshake, Telescope, Target } from "lucide-react";

const aboutData = [
  {
    title: "About Nitya CloudTech",
    description:
      "A training and consulting company focused on building industry-ready talent and delivering practical technology solutions for businesses.",
    icon: Building2,
  },
  {
    title: "How We Help",
    description:
      "We align learners, colleges, and companies through structured training, real projects, and industry-focused execution models.",
    icon: HeartHandshake,
  },
  {
    title: "Our Vision",
    description:
      "To become a trusted partner for skill development, consulting, and technology-driven career transformation.",
    icon: Telescope,
  },
  {
    title: "Our Mission",
    description:
      "To empower individuals with practical skills and help organizations access reliable, trained, project-ready talent.",
    icon: Target,
  },
];

export default function AboutOverviewSection() {
  return (
    <section className="bg-white px-6 py-20">
      <div className="mx-auto max-w-6xl">

        {/* HEADER */}
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-900">
            About Us
          </p>

          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 md:text-4xl">
            Bridging education with real industry execution
          </h2>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-slate-600">
            We focus on structured learning, consulting, and talent development that directly connects skills with industry requirements.
          </p>
        </div>

        {/* GRID */}
        <div className="mt-14 grid gap-6 md:grid-cols-2">

          {aboutData.map((item, index) => {
            const Icon = item.icon;

            return (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: index * 0.08 }}
                className="relative rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
              >

                {/* left accent line */}
                <div className="absolute left-0 top-6 h-10 w-[3px] rounded-r bg-blue-900" />

                <div className="flex items-start gap-4">

                  {/* icon */}
                  <div className="flex h-9 w-19 items-center justify-center rounded-xl bg-blue-900">
                    <Icon className="h-5 w-9 text-white" />
                  </div>

                  {/* content */}
                  <div>
                    <h4 className="text-lg font-semibold text-slate-900">
                      {item.title}
                    </h4>

                    <p className="mt-3 text-sm leading-7 text-slate-600">
                      {item.description}
                    </p>
                  </div>

                </div>

              </motion.div>
            );
          })}

        </div>
      </div>
    </section>
  );
}