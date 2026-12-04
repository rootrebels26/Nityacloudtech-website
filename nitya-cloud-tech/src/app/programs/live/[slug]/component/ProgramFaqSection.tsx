"use client";

import { useState } from "react";
import { ChevronDown, HelpCircle } from "lucide-react";

const faqs = [
  {
    question: "What is the duration of this Microsoft Fabric program?",
    answer:
      "The Microsoft Fabric Data Engineer Program is a 6-week enterprise training program focused on Fabric, OneLake, Lakehouse, Spark, pipelines, and real-world cloud data engineering workflows.",
  },
  {
    question: "Is this a live instructor-led program?",
    answer:
      "Yes, this is a live instructor-led program where learners get structured sessions, practical implementation, and guided learning support.",
  },
  {
    question: "Will I work on real-world projects?",
    answer:
      "Yes, you will work on enterprise-style data engineering use cases including Bronze-Silver-Gold architecture, Lakehouse workflows, data pipelines, and performance optimization.",
  },
  {
    question: "Is internship support included?",
    answer:
      "Yes, the program includes project-based internship support and certification to help learners build practical experience.",
  },
  {
    question: "Will I get career support?",
    answer:
      "Yes, learners get support for resume optimization, LinkedIn improvement, mock technical sessions, and placement assistance guidance.",
  },
  {
    question: "Who can join this program?",
    answer:
      "Freshers, MCA/BCA/B.Tech students, data analysts, BI learners, and working professionals who want to build skills in Microsoft Fabric and cloud data engineering can join.",
  },
  {
    question: "What is the fee for the program?",
    answer:
      "The current discounted fee is ₹15,000 for the Microsoft Fabric Data Engineer Program.",
  },
  {
    question: "How can I enroll?",
    answer:
      "You can enroll through the program pricing section or contact the team on WhatsApp for guidance before joining.",
  },
];

export default function ProgramFAQSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      id="faqs"
      className="relative overflow-hidden bg-slate-950 px-4 py-20 text-white sm:px-6 lg:px-10"
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.14),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(37,99,235,0.14),transparent_35%)]" />

      <div className="relative mx-auto max-w-4xl">
        <div className="text-center">
          <div className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/10 px-4 py-2 text-sm font-semibold text-cyan-200">
            <HelpCircle size={16} />
            Frequently Asked Questions
          </div>

          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
            Clear Answers Before You{" "}
            <span className="bg-gradient-to-r from-cyan-300 to-blue-400 bg-clip-text text-transparent">
              Join the Batch
            </span>
          </h2>

          <p className="mt-5 text-base leading-7 text-slate-300 sm:text-lg">
            Everything learners usually ask before enrolling in the Microsoft
            Fabric Data Engineer live program.
          </p>
        </div>

        <div className="mt-12 space-y-4">
          {faqs.map((faq, index) => {
            const isOpen = openIndex === index;

            return (
              <div
                key={faq.question}
                className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] shadow-xl backdrop-blur-xl"
              >
                <button
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left sm:px-6"
                >
                  <span className="text-sm font-semibold text-white sm:text-base">
                    {faq.question}
                  </span>

                  <ChevronDown
                    size={20}
                    className={`shrink-0 text-cyan-300 transition-transform duration-300 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                <div
                  className={`grid transition-all duration-300 ${
                    isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                  }`}
                >
                  <div className="overflow-hidden">
                    <p className="border-t border-white/10 px-5 py-5 text-sm leading-7 text-slate-300 sm:px-6">
                      {faq.answer}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}