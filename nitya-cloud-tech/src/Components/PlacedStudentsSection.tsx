"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import SkeletonImage from "@/Components/SkeletonImage";
import { CanvasSectionHeader } from "@/Components/y2k/Y2KPrimitives";

const placementPillars = [
  {
    title: "Profile Building",
    points: [
      "ATS-calibrated data & cloud resumes",
      "GitHub lakehouse & pipeline portfolios",
      "LinkedIn & technical positioning",
    ],
  },
  {
    title: "Mock Interviews",
    points: [
      "SQL, PySpark & system design drills",
      "Live mentor feedback on trade-offs",
      "AI Interview Coach practice rounds",
    ],
  },
  {
    title: "Industry Referrals",
    points: [
      "Verified project evaluation reports",
      "Direct hiring partner shortlisting",
      "Ongoing career guidance until offer",
    ],
  },
];

const placedStudents = [
  {
    name: "Faiys",
    role: "Fabric Data Engineer",
    company: "Australia",
    avatar: "/images/placed_students/placed1.webp",
    quote:
      "The Microsoft Fabric lakehouse labs and real medallion pipeline reviews gave me the confidence to clear my technical interviews.",
  },
  {
    name: "Deepak Chauhan",
    role: "SQL Developer",
    company: "Nitya CloudTech",
    avatar: "/images/placed_students/placed1.webp",
    quote:
      "Working on real database performance tuning and analytics models bridged the gap between theory and production work.",
  },
  {
    name: "Akash Mali",
    role: "Data Engineer",
    company: "Key Dynamics Solutions",
    avatar: "/images/placed_students/placed2.webp",
    quote:
      "Hands-on guidance in PySpark, ETL orchestration, and architecture design directly prepared me for client delivery roles.",
  },
  {
    name: "Subhradyuti Jana",
    role: "Data Analyst",
    company: "Nitya CloudTech",
    avatar: "/images/placed_students/placed3.webp",
    quote:
      "Structured feedback on SQL, Power BI semantic models, and mock interviews made my transition smooth and practical.",
  },
];

export default function PlacedStudentsSection() {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const activeStudent = placedStudents[selectedIndex];

  return (
    <section className="border-t border-[#E5E7EB] bg-[#F8FAFC] px-4 py-14 sm:px-6 lg:py-20">
      <div className="mx-auto max-w-[1200px]">
        <CanvasSectionHeader
          eyebrow="Placement Support & Outcomes"
          title="Verified Career Outcomes"
          subtitle="Structured preparation paired with real engineering portfolio proof."
          align="center"
        />

        {/* Bosscoder 3 Tall Dark-Navy Gradient Cards */}
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {placementPillars.map((pillar, idx) => (
            <div
              key={pillar.title}
              className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-[#1A2156] to-[#283583] p-6 text-white shadow-md"
            >
              <div>
                <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-slate-200">
                  Step 0{idx + 1}
                </span>
                <h3 className="mt-4 text-xl font-bold text-white">
                  {pillar.title}
                </h3>
                <ul className="mt-4 space-y-2.5">
                  {pillar.points.map((pt) => (
                    <li
                      key={pt}
                      className="flex items-start gap-2.5 text-sm text-slate-200"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#8AB8FE]" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>

        {/* Interactive Alumni Spotlight */}
        <div className="mt-10 grid overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm lg:grid-cols-[0.85fr_1.15fr]">
          <div className="border-b border-[#E5E7EB] bg-[#F8FAFC] p-5 lg:border-b-0 lg:border-r">
            <p className="mb-3 px-2 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Alumni Spotlight
            </p>
            <div className="space-y-2.5">
              {placedStudents.map((student, idx) => {
                const isActive = idx === selectedIndex;
                return (
                  <button
                    key={student.name}
                    type="button"
                    onClick={() => setSelectedIndex(idx)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition ${
                      isActive
                        ? "border-[#4361EE] bg-[#EEF2FF] shadow-sm"
                        : "border-[#E5E7EB] bg-white hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <div>
                      <p className="text-sm font-bold text-[#202658]">
                        {student.name}
                      </p>
                      <p className="text-xs text-[#4B5563]">
                        {student.role} • {student.company}
                      </p>
                    </div>
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? "text-[#4361EE]" : "text-[#94A3B8]"
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col justify-between p-6 sm:p-8">
            <div>
              <div className="flex flex-wrap items-center gap-4">
                <SkeletonImage
                  src={activeStudent.avatar}
                  alt={activeStudent.name}
                  wrapperClassName="relative h-16 w-16 overflow-hidden rounded-2xl border border-[#E5E7EB] shadow-sm"
                  className="h-16 w-16 object-cover"
                />
                <div>
                  <span className="inline-block rounded-full bg-[#EEF2FF] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#3B5BDB]">
                    Verified Placement
                  </span>
                  <h3 className="mt-2 text-2xl font-bold text-[#202658]">
                    {activeStudent.name}
                  </h3>
                  <p className="text-xs font-medium text-[#64748B]">
                    {activeStudent.role} — {activeStudent.company}
                  </p>
                </div>
              </div>

              <blockquote className="font-editorial mt-6 border-l-4 border-[#4361EE] pl-4 text-2xl italic leading-snug text-[#111827] sm:text-3xl">
                &ldquo;{activeStudent.quote}&rdquo;
              </blockquote>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-[#E5E7EB] pt-4 text-xs font-medium text-[#64748B]">
              <span>Portfolio + Mock Interviews</span>
              <span>Nitya CloudTech Alumni</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
