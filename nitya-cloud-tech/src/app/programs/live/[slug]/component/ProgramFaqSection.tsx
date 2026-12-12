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
      className="relative overflow-hidden border-t-2 border-[#111111] bg-[#FAF8FF] px-4 py-20 text-[#111111] sm:px-6 lg:px-10"
    >
      <div className="relative mx-auto max-w-4xl">
        <div className="text-center">
          <div className="font-y2k-mono mx-auto mb-5 inline-flex items-center gap-2 rounded-full border border-[#111111] bg-[#7CFF00] px-4 py-1.5 text-xs font-bold text-[#111111]">
            <HelpCircle size={15} />
            Frequently Asked Questions
          </div>

          <h2 className="font-jakarta text-3xl font-extrabold tracking-tight text-[#111111] sm:text-4xl lg:text-5xl">
            Clear Answers Before You{" "}
            <span className="text-[#6D28D9]">
              Join the Batch
            </span>
          </h2>

          <p className="mt-5 text-base leading-7 text-[#4A4A5A] sm:text-lg">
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
                className="y2k-card overflow-hidden"
              >
                <button
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left sm:px-6"
                >
                  <span className="font-jakarta text-sm font-bold text-[#111111] sm:text-base">
                    {faq.question}
                  </span>

                  <ChevronDown
                    size={20}
                    className={`shrink-0 text-[#6D28D9] transition-transform duration-300 ${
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
                    <p className="border-t border-[#111111]/15 px-5 py-5 text-sm leading-7 text-[#4A4A5A] sm:px-6">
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