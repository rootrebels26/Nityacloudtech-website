"use client";

import {
  AnimatePresence,
  motion,
} from "framer-motion";
import { useState } from "react";
import {
  ArrowRight,
  BriefcaseBusiness,
  GraduationCap,
  LayoutDashboard,
  Lightbulb,
  Sparkles,
  Users,
} from "lucide-react";
import Link from "next/link";

const tabs = [
  {
    title: "Training Programs",
    summary:
      "Structured learning journeys for students, freshers, and professionals building practical technology capability.",
    top: {
      label: "Train",
      desc: "Industry-focused learning with mentor-led structure and practical foundations.",
      icon: GraduationCap,
    },
    left: {
      label: "Build",
      desc: "Projects, and implementation exercises that make the learning useful in real work settings.",
      icon: Lightbulb,
    },
    right: {
      label: "Deploy",
      desc: "Support that helps learners move toward interviews, project readiness, and business contribution.",
      icon: Users,
    },
  },
  {
    title: "Live Workshops",
    summary:
      "Compact learning experiences focused on immediate understanding, guided collaboration, and faster applied execution.",
    top: {
      label: "Learn",
      desc: "Interactive workshops that introduce practical ideas through live explanation and examples.",
      icon: GraduationCap,
    },
    left: {
      label: "Collaborate",
      desc: "Participants work through live activities, mentor interaction, and real-time discussion.",
      icon: Users,
    },
    right: {
      label: "Execute",
      desc: "Concepts are applied directly through short exercises, guided tasks, and practical use cases.",
      icon: Sparkles,
    },
  },
  {
    title: "Business Solutions",
    summary:
      "Consulting-led delivery for analytics, reporting, automation, and modern operational system improvements.",
    top: {
      label: "Analyze",
      desc: "We understand the workflow, reporting need, and business problem before shaping the solution.",
      icon: LayoutDashboard,
    },
    left: {
      label: "Develop",
      desc: "Systems are designed around practical implementation across data, cloud, AI, and automation.",
      icon: Lightbulb,
    },
    right: {
      label: "Optimize",
      desc: "Solutions are refined to improve visibility, efficiency, and long-term operational usefulness.",
      icon: Sparkles,
    },
  },
  {
    title: "Project Development",
    summary:
      "Execution support for organizations building digital systems, dashboards, workflow tools, and business-facing applications.",
    top: {
      label: "Plan",
      desc: "Architecture, workflows, and business objectives are defined before implementation begins.",
      icon: BriefcaseBusiness,
    },
    left: {
      label: "Develop",
      desc: "Applications and technical solutions are built with practical scope and production readiness in mind.",
      icon: Lightbulb,
    },
    right: {
      label: "Launch",
      desc: "Deployment support helps the solution move into use with stronger structure and rollout confidence.",
      icon: ArrowRight,
    },
  },
  {
    title: "Talent Hiring",
    summary:
      "A practical support model for businesses looking to evaluate, align, and deploy trained technology talent.",
    top: {
      label: "Discover",
      desc: "Businesses identify the role, skill need, and project context for the right talent direction.",
      icon: BriefcaseBusiness,
    },
    left: {
      label: "Evaluate",
      desc: "Profiles are reviewed through practical exposure, project alignment, and capability fit.",
      icon: LayoutDashboard,
    },
    right: {
      label: "Hire",
      desc: "The process supports smoother selection and deployment into business or delivery teams.",
      icon: Users,
    },
  },
];

export default function WorkflowDashboard() {
  const [activeTab, setActiveTab] = useState(0);
  const active = tabs[activeTab];
  const TopIcon = active.top.icon;
  const LeftIcon = active.left.icon;
  const RightIcon = active.right.icon;

  return (
    <section className="bg-white px-6 py-16 lg:py-20">
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ amount: 0.18 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="lg:sticky lg:top-24 lg:self-start"
          >
            <span className="inline-flex rounded-full border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700">
              Our Workflow
            </span>

            <h2 className="mt-6 max-w-xl text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
              A connected model for training, building, consulting, and deploying.
            </h2>

            <p className="mt-5 max-w-xl text-base leading-8 text-slate-600 lg:text-lg">
               Nitya CloudTech moves from knowledge
              building to real execution, helping both learners and businesses
              progress through a clearer and more practical workflow.
            </p>

            <Link
              href="/services"
              className="group mt-8 inline-flex items-center gap-2 rounded-2xl bg-blue-900 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              Explore Services
              <ArrowRight
                size={16}
                className="transition-transform group-hover:translate-x-1"
              />
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ amount: 0.18 }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-[2rem] border border-slate-200 bg-slate-50 p-4 shadow-[0_18px_50px_rgba(15,23,42,0.05)] md:p-5"
          >
            <div className="grid gap-5">
              <div className="rounded-[1.75rem] bg-white p-4">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <p className="px-2 text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                    Workflow Areas
                  </p>

                  <div className="flex flex-wrap gap-2">
                    {tabs.map((item, index) => (
                      <button
                        key={item.title}
                        onClick={() => setActiveTab(index)}
                        className={`rounded-2xl px-4 py-3 text-left text-sm font-medium transition-all duration-300 ${
                          activeTab === index
                            ? "bg-blue-900 text-white shadow-sm"
                            : "bg-slate-50 text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {item.title}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={active.title}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -18 }}
                  transition={{ duration: 0.35 }}
                  className="rounded-[1.75rem] bg-white p-5 md:p-6"
                >
                  <div className="grid gap-4">
                    <div className="rounded-[1.5rem] bg-blue-950 p-5 text-white">
                      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-100/80">
                        {active.title}
                      </p>
                      <p className="mt-3 max-w-xl text-sm leading-7 text-blue-100/80">
                        {active.summary}
                      </p>
                    </div>

                    <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50 p-5 md:p-6">
                      <div className="max-w-2xl">
                        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                          Delivery Pipeline
                        </p>
                        <p className="mt-2 text-sm leading-7 text-slate-600">
                          A simple three-stage model showing how each area moves from the first step to execution.
                        </p>
                      </div>

                      <div className="relative mt-6">
                        <div className="absolute left-0 right-0 top-7 hidden h-px bg-slate-200 lg:block" />

                        <div className="grid gap-4 lg:grid-cols-3">
                          {[
                            {
                              icon: TopIcon,
                              label: active.top.label,
                              desc: active.top.desc,
                            },
                            {
                              icon: LeftIcon,
                              label: active.left.label,
                              desc: active.left.desc,
                            },
                            {
                              icon: RightIcon,
                              label: active.right.label,
                              desc: active.right.desc,
                            },
                          ].map((step, index) => {
                            const Icon = step.icon;

                            return (
                              <motion.div
                                key={step.label}
                                initial={{ opacity: 0, y: 12 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{
                                  duration: 0.35,
                                  delay: index * 0.06,
                                }}
                                className="w-full min-w-0"
                              >
                                <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-[1.25rem] bg-blue-900 text-white shadow-[0_12px_26px_rgba(29,78,216,0.16)]">
                                  <Icon size={20} />
                                </div>

                                <div className="mt-4 min-h-[190px] rounded-[1.35rem] border border-slate-200 bg-white p-5">
                                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-700">
                                    0{index + 1} {step.label}
                                  </p>
                                  <p className="mt-3 text-sm leading-6 text-slate-600">
                                    {step.desc}
                                  </p>
                                </div>
                              </motion.div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
