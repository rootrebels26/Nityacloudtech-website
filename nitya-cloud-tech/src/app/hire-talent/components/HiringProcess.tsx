"use client";

import { motion } from "framer-motion";

import {
  BriefcaseBusiness,
  CheckCircle2,
  ClipboardCheck,
  MessagesSquare,
  UserSearch,
  Users,
} from "lucide-react";

import Container from "./common/Container";

const steps = [
  {
    number: "01",
    title: "Requirement Discussion",
    description:
      "We align on the role, delivery context, and technical expectations before shortlisting begins.",
    icon: MessagesSquare,
  },
  {
    number: "02",
    title: "Candidate Shortlisting",
    description:
      "Profiles are mapped to the role based on domain fit, practical skill exposure, and business relevance.",
    icon: UserSearch,
  },
  {
    number: "03",
    title: "Technical Evaluation",
    description:
      "Assessment stays focused on analytics, engineering, reporting, and applied implementation capability.",
    icon: ClipboardCheck,
  },
  {
    number: "04",
    title: "Interview Coordination",
    description:
      "We help keep the conversation efficient with structured communication and smooth interview planning.",
    icon: Users,
  },
  {
    number: "05",
    title: "Onboarding Support",
    description:
      "Final onboarding support helps teams move from selection to contribution with less friction.",
    icon: BriefcaseBusiness,
  },
];

const processPoints = [
  "A consultancy-style process designed for faster alignment",
  "Clear progress from discovery to onboarding",
  "Responsive timeline layout with scroll-based reveal",
];

const itemVariants = {
  hidden: { opacity: 0, y: 28 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  },
};

export default function HiringProcess() {
  return (
    <section id="hiring-process" className="bg-slate-50 py-20 lg:py-24">
      <Container>
        <div className="grid gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ amount: 0.2 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="lg:sticky lg:top-24 lg:self-start"
          >
            <span className="inline-flex rounded-full border border-blue-100 bg-white px-4 py-2 text-sm font-medium text-blue-900">
              Hiring Process
            </span>

            <h2 className="mt-6 max-w-xl text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
              A structured hiring workflow for modern consultancy teams.
            </h2>

            <p className="mt-5 max-w-xl text-base leading-8 text-slate-600 lg:text-lg">
              The process is designed to keep hiring clear, consultative, and
              easy to follow, from the first conversation to onboarding.
            </p>

            <div className="mt-8 rounded-[1.75rem] border border-slate-200 bg-white p-6">
              <div className="space-y-3">
                {processPoints.map((point) => (
                  <div key={point} className="flex items-start gap-3">
                    <CheckCircle2 size={18} className="mt-0.5 text-blue-900" />
                    <p className="text-sm leading-7 text-slate-600">{point}</p>
                  </div>
                ))}
              </div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ amount: 0.2 }}
              transition={{ duration: 0.6, delay: 0.12 }}
              className="mt-8 flex items-center gap-4 text-slate-500"
            >
              <div className="flex flex-col items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">
                  Scroll
                </span>
                <motion.div
                  animate={{ y: [0, 6, 0] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                  className="h-10 w-px bg-blue-300"
                />
              </div>
              <p className="max-w-xs text-sm leading-6 text-slate-500">
                Follow the timeline to see how the hiring flow stays simple and
                decision-focused.
              </p>
            </motion.div>
          </motion.div>

          <motion.div
            initial="hidden"
            whileInView="show"
            viewport={{ amount: 0.14 }}
            className="relative"
          >
            <div className="absolute left-6 top-0 hidden h-full w-px bg-blue-100 md:block" />

            <div className="space-y-5">
              {steps.map((step, index) => {
                const Icon = step.icon;

                return (
                  <motion.div
                    key={step.number}
                    variants={itemVariants}
                    whileHover={{
                      y: -4,
                      transition: { duration: 0.22, ease: "easeOut" },
                    }}
                    className={`relative rounded-[1.75rem] border border-slate-200 bg-white p-6 shadow-sm transition-shadow duration-300 hover:shadow-[0_18px_50px_rgba(15,23,42,0.08)] md:pl-20 ${
                      index % 2 === 0 ? "md:ml-0" : "md:ml-10"
                    }`}
                  >
          
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-900">
                          <Icon size={20} />
                        </div>
                        <span className="text-sm font-semibold tracking-[0.18em] text-blue-900">
                          {step.number}
                        </span>
                      </div>
                    </div>

                    <h3 className="mt-5 text-xl font-semibold tracking-tight text-slate-900">
                      {step.title}
                    </h3>

                    <p className="mt-3 text-sm leading-7 text-slate-600">
                      {step.description}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        </div>
      </Container>
    </section>
  );
}
