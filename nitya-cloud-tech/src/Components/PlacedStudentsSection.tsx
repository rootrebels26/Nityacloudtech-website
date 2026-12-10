"use client";

import { useState } from "react";
import { Award, CheckCircle2, Code2, Star, Users } from "lucide-react";
import { CanvasSectionHeader, PurpleCollagePill } from "@/Components/y2k/Y2KPrimitives";

const trustIndicators = [
  { label: "Learners Trained", value: "500+", icon: Users },
  { label: "Learner Rating", value: "4.9/5", icon: Star },
  { label: "Project-Based", value: "100%", icon: Code2 },
  { label: "Placement Proof", value: "Verified", icon: Award },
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
    <section className="border-t-[1.5px] border-[#111111] px-5 py-14 sm:px-8 lg:py-16">
      <div className="mx-auto max-w-[1140px]">
        <CanvasSectionHeader
          eyebrow="Verified Outcomes"
          title="career outcomes & placements"
          tag="(verified)"
          subtitle="Engineers trained on real data architectures and placed across technical roles."
          align="center"
        />

        {/* 4-Card Verified Trust Indicators */}
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {trustIndicators.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="y2k-card p-4 text-center">
                <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg border border-[#111111] bg-[#7CFF00]">
                  <Icon className="h-4 w-4 text-[#111111]" />
                </div>
                <p className="font-jakarta mt-2.5 text-2xl font-extrabold text-[#111111]">
                  {item.value}
                </p>
                <p className="font-y2k-mono mt-0.5 text-[10px] font-bold uppercase tracking-wider text-[#4A4A5A]">
                  {item.label}
                </p>
              </div>
            );
          })}
        </div>

        {/* 2-Column Split Frame */}
        <div className="mt-8 grid overflow-hidden rounded-2xl border-2 border-[#111111] bg-white shadow-[6px_6px_0_#59FF00] lg:grid-cols-[0.85fr_1.15fr]">
          {/* Left Selector */}
          <div className="border-b-2 border-[#111111] bg-[#FAF8FF] p-4 lg:border-b-0 lg:border-r-2">
            <p className="font-y2k-mono mb-3 px-2 text-[10px] font-bold uppercase tracking-wider text-[#4A4A5A]">
              SELECT LEARNER // 0{selectedIndex + 1}
            </p>
            <div className="space-y-2.5">
              {placedStudents.map((student, idx) => {
                const isActive = idx === selectedIndex;
                return (
                  <button
                    key={student.name}
                    type="button"
                    onClick={() => setSelectedIndex(idx)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border-[1.5px] border-[#111111] px-4 py-3 text-left transition ${
                      isActive
                        ? "bg-[#7CFF00] shadow-[3px_3px_0_#111111]"
                        : "bg-white hover:bg-[#FAF8FF]"
                    }`}
                  >
                    <div>
                      <p className="font-jakarta text-sm font-extrabold text-[#111111]">
                        {student.name}
                      </p>
                      <p className="text-xs text-[#4A4A5A]">
                        {student.role} • {student.company}
                      </p>
                    </div>
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#111111]" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Detail */}
          <div className="flex flex-col justify-between p-6 sm:p-8">
            <div>
              <div className="flex flex-wrap items-center gap-4">
                <img
                  src={activeStudent.avatar}
                  alt={activeStudent.name}
                  className="h-16 w-16 rounded-2xl border-2 border-[#111111] object-cover shadow-[3px_3px_0_#C9B3FF]"
                />
                <div>
                  <PurpleCollagePill>VERIFIED PLACEMENT</PurpleCollagePill>
                  <h3 className="font-jakarta mt-2 text-2xl font-extrabold text-[#111111]">
                    {activeStudent.name}
                  </h3>
                  <p className="font-y2k-mono text-xs font-bold text-[#4A4A5A]">
                    {activeStudent.role} — {activeStudent.company}
                  </p>
                </div>
              </div>

              <blockquote className="font-editorial mt-6 border-l-4 border-[#59FF00] pl-4 text-2xl italic leading-snug text-[#111111] sm:text-3xl">
                &ldquo;{activeStudent.quote}&rdquo;
              </blockquote>
            </div>

            <div className="font-y2k-mono mt-6 flex items-center justify-between border-t border-[#111111]/15 pt-4 text-[11px] font-bold uppercase tracking-wider text-[#4A4A5A]">
              <span>PORTFOLIO + MOCK INTERVIEWS</span>
              <span>NITYA CLOUDTECH ALUMNI</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
