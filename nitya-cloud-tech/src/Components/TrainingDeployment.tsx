"use client";

import { motion } from "framer-motion";
import {
  GraduationCap,
  Code2,
  BriefcaseBusiness,
  UsersRound,
  CheckCircle2,
} from "lucide-react";

const items = [
  {
    title: "Training Programs",
    icon: GraduationCap,
    desc: "Structured learning in Data Engineering, AI, Cloud, and Analytics with real-world focus.",
  },
  {
    title: "Consulting Solutions",
    icon: Code2,
    desc: "We design and build scalable dashboards, automation systems, and cloud solutions.",
  },
  {
    title: "Talent Deployment",
    icon: UsersRound,
    desc: "We connect skilled, project-ready talent with real business requirements.",
  },
  {
    title: "Enterprise Support",
    icon: BriefcaseBusiness,
    desc: "End-to-end guidance for digital transformation and operational optimization.",
  },
];

export default function TrainingToDeployment() {
  return (
    <section className="bg-white px-6 py-20">
      <div className="mx-auto max-w-7xl">

        {/* HEADER */}
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-900">
            Nitya CloudTech Ecosystem
          </p>

          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 md:text-4xl">
            A unified system of training, consulting & deployment
          </h2>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-slate-600">
            We operate as a connected ecosystem — transforming learners into professionals
            and enabling businesses to build, scale, and optimize systems.
          </p>
        </div>

        {/* MAIN LAYOUT (CONSULTANCY STYLE) */}
        <div className="mt-16 grid gap-12 lg:grid-cols-[1.1fr_0.9fr]">

          {/* LEFT - STRATEGIC POSITIONING */}
          <div>

            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-900">
              Our Approach
            </p>

            <h3 className="mt-3 text-2xl font-semibold text-slate-900">
              From learning to real business impact
            </h3>

            <p className="mt-4 text-sm leading-7 text-slate-600">
              We don’t operate as separate services. Every capability is part of one
              structured system designed to create outcomes — for individuals and organizations.
            </p>

            <div className="mt-6 space-y-3">
              {[
                "Structured learning pathways",
                "Real project-based execution",
                "Business consulting integration",
                "Talent-ready deployment system",
              ].map((item) => (
                <div key={item} className="flex items-start gap-2 text-sm text-slate-600">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 text-blue-900" />
                  <span>{item}</span>
                </div>
              ))}
            </div>

          </div>

          {/* RIGHT - CLEAN LIST (NO CARDS, CONSULTANCY STYLE) */}
          <div className="rounded-[1.75rem] border border-slate-200 bg-[#f5f9ff] p-6">

            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-900">
              Core Capabilities
            </p>

            <div className="mt-6 space-y-6">

              {items.map((item, index) => {
                const Icon = item.icon;

                return (
                  <motion.div
                    key={item.title}
                    initial={{ opacity: 0, x: 16 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: index * 0.08 }}
                    className="flex gap-4"
                  >

                    {/* ICON */}
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-900 text-white shrink-0">
                      <Icon size={18} />
                    </div>

                    {/* TEXT */}
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900">
                        {item.title}
                      </h4>

                      <p className="mt-1 text-xs leading-6 text-slate-600">
                        {item.desc}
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