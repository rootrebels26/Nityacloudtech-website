"use client";

import { motion } from "framer-motion";
import { ArrowRight, Building2, Briefcase, CheckCircle2} from "lucide-react";
import { useState } from "react";
import Link from "next/link";
import StudentCard from "./PlacedStudentCard";

const students = [
  {
    image: "",
    name: "Faiys",
    role: "Fabric Data Engineer",
    company: "Top MNC, Australia",
    testimonial:
      "The project-based learning helped me explain real-world data pipelines confidently in interviews.",
  },
  {
    image: "/images/placed_students/placed1.webp",
    name: "Deepak Chauhan",
    role: "SQL Developer",
    company: "Nitya CloudTech",
    testimonial:
      "Structured mock interviews and mentorship helped me secure my first role.",
  },
  {
    image: "/images/placed_students/placed2.webp",
    name: "Akash Mali",
    role: "Data Engineer",
    company: "Key Dynamics Solutions",
    testimonial:
      "Hands-on training gave me the confidence to clear technical rounds.",
  },
  {
    image: "/images/placed_students/placed3.webp",
    name: "Subhradyuti Jana",
    role: "Data Analyst",
    company: "Nitya CloudTech",
    testimonial:
      "The real datasets and projects made industry transition smooth.",
  },
];

export default function PlacedStudentSection() {
  const [activeIndex, setActiveIndex] = useState(0);

  const active = students[activeIndex];

  return (
    <section className="bg-white px-6 py-24">
      <div className="mx-auto max-w-6xl">

        {/* HEADER */}
        <div className="mb-12 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-900">
              Career Outcomes
            </p>

            <h2 className="mt-3 text-3xl font-semibold text-slate-900 md:text-4xl">
              From learning to real industry placements
            </h2>
          </div>

          <Link
            href="/proof"
            className="inline-flex items-center gap-2 text-sm font-semibold text-blue-900"
          >
            View All Outcomes
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* MAIN GRID */}
        <div className="grid overflow-hidden rounded-2xl border border-slate-200 lg:grid-cols-[40%_60%]">

          {/* LEFT PANEL (Outcome Summary) */}
          <div className="bg-slate-50 p-10 lg:p-12">

            <div className="flex items-center gap-2 text-blue-900">
              <Building2 className="h-4 w-4" />
              <span className="text-xs font-semibold uppercase tracking-[0.2em]">
                Placement Impact
              </span>
            </div>

            <h3 className="mt-6 text-3xl font-semibold leading-tight text-slate-900">
              Real learners achieving real job transitions
            </h3>

            <p className="mt-5 text-sm leading-7 text-slate-600">
              Structured training + projects + mentorship = industry-ready professionals.
            </p>

            <div className="mt-8 space-y-3 text-sm text-slate-600">
              <div className="flex gap-2">
               
                  <CheckCircle2 className="mt-0.5 h-4 w-4 text-blue-900" />
                Role-based training paths
              </div>

              <div className="flex gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 text-blue-900" />
                Interview preparation system
              </div>

              <div className="flex gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 text-blue-900" />
                Real project exposure
              </div>
            </div>

          </div>

          {/* RIGHT PANEL */}
          <div className="p-10 lg:p-14">

            <motion.div
              key={activeIndex}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >

              <div className="flex items-center gap-2 text-blue-900">
                <Briefcase className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-[0.2em]">
                  Case Study
                </span>
              </div>

              <h3 className="mt-4 text-2xl font-semibold text-slate-900">
                {active.role}
              </h3>

              <p className="mt-4 text-sm leading-7 text-slate-600">
                “{active.testimonial}”
              </p>

              <div className="mt-8 border-t border-slate-100 pt-6">
                <p className="text-sm font-semibold text-slate-900">
                  {active.name}
                </p>
                <p className="text-xs text-slate-500">
                  {active.company}
                </p>
              </div>

              {/* avatars */}
              <div className="mt-8 flex gap-3">
                {students.map((s, i) => (
                  <StudentCard
                    key={i}
                    student={s}
                    active={i === activeIndex}
                    onClick={() => setActiveIndex(i)}
                  />
                ))}
              </div>

            </motion.div>

          </div>

        </div>
      </div>
    </section>
  );
}