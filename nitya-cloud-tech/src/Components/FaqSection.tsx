"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { CanvasSectionHeader } from "@/Components/y2k/Y2KPrimitives";

const faqs = [
  {
    q: "What technologies are covered in the training programs?",
    a: "Live and self-paced tracks cover Microsoft Fabric, Databricks, Snowflake, AWS Data Engineering, SQL, Power BI, Python, Data Science, and Agentic AI.",
  },
  {
    q: "Are classes instructor-led or self-paced?",
    a: "Both formats are available. Live cohorts include scheduled instructor-led sessions with Q&A, while recorded tracks allow self-paced study with downloadable materials.",
  },
  {
    q: "Do programs include practical projects?",
    a: "Yes. Every program includes hands-on assignments and an end-to-end capstone project using realistic datasets and production-style architectures.",
  },
  {
    q: "Are certification examination fees included?",
    a: "Training prepares you for vendor exams (such as DP-700, PL-300, or SnowPro Core), but official vendor examination vouchers are not included in course fees unless explicitly stated.",
  },
  {
    q: "What are the eligibility requirements?",
    a: "Most foundational tracks (Data Analyst, SQL, Python) are open to graduates and students from any stream. Advanced cloud tracks recommend basic SQL or programming familiarity.",
  },
  {
    q: "Are corporate training programs available?",
    a: "Yes. We deliver customized corporate workshops and team upskilling tailored to your organization's data stack and reporting workflows.",
  },
  {
    q: "How can I enquire about upcoming batches?",
    a: "You can check individual program pages under /programs or reach our team directly via the /contact form or +91 8879994576.",
  },
  {
    q: "What career support is available?",
    a: "Enrolled learners get access to the AI Resume Builder, AI Interview Coach, project portfolio reviews, and interview preparation guidance.",
  },
];

export default function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section className="border-t border-[#E5E7EB] bg-[#F8FAFC] px-4 py-14 sm:px-6 lg:py-20">
      <div className="mx-auto grid max-w-[1200px] gap-10 lg:grid-cols-[0.75fr_1.25fr]">
        <div>
          <CanvasSectionHeader
            eyebrow="FAQ"
            title="Questions Before You Enrol"
            subtitle="Clear answers on curriculum, live schedules, projects, certifications, and corporate training."
          />
          <Link href="/contact" className="y2k-btn-primary mt-6 text-sm">
            Ask About Upcoming Batches →
          </Link>
        </div>

        <div className="space-y-3">
          {faqs.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={item.q}
                className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-[#F8FAFC]"
                >
                  <span className="text-sm font-semibold text-[#202658] sm:text-base">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#4361EE] transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-[#E5E7EB] bg-[#F8FAFC]/60 px-5 py-3.5 text-sm leading-relaxed text-[#4B5563]">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
