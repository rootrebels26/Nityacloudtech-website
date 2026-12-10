"use client";

import Link from "next/link";
import { programs } from "../live/data/programData";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles, BookOpen, Clock } from "lucide-react";
import Footer from "@/Components/Footer";

type Program = {
  title: string;
  description: string;
  duration: string;
};

export default function ProgramsLiveClient() {
  const programEntries = Object.entries(programs as Record<string, Program>);

  return (
    <>
      <main className="relative flex min-h-screen flex-col overflow-hidden bg-transparent pt-12 pb-20">
        {/* Decorative blurred background */}
        <div className="pointer-events-none absolute top-[-10%] right-[-5%] h-[50%] w-[50%] rounded-full bg-blue-500/5 blur-[120px] opacity-40" />
        <div className="pointer-events-none absolute bottom-[-10%] left-[-10%] h-[40%] w-[40%] rounded-full bg-indigo-500/5 blur-[100px] opacity-30" />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-6">
          {/* Header */}
          <div className="mb-20 pt-10 text-center">
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-6 py-2 text-xs font-bold uppercase tracking-widest text-blue-600 shadow-sm">
                <Sparkles size={16} />
                Instructor-Led Training
              </div>

              <h1 className="mb-6 text-4xl font-extrabold tracking-tight text-slate-900 md:text-5xl lg:text-6xl">
                Live <span className="text-blue-600">Programs</span>
              </h1>

              <p className="mx-auto max-w-3xl text-lg font-medium leading-relaxed text-slate-600">
                Explore instructor-led live programs in Microsoft Fabric, Data
                Engineering, Power BI, Python, Data Science, and AI/ML designed
                to build practical skills through real-world projects and guided
                learning.
              </p>
            </motion.div>
          </div>

          {/* Program Cards */}
          <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-2 lg:grid-cols-3">
            {programEntries.map(([slug, program], index) => (
              <motion.div
                key={slug}
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                whileHover={{ y: -8 }}
                className="group flex h-full flex-col rounded-3xl border border-slate-100 bg-white p-8 shadow-[0_15px_45px_rgba(0,0,0,0.03)] transition-all duration-300 hover:border-blue-100 hover:bg-slate-50 hover:shadow-[0_45px_80px_rgba(0,0,0,0.06)]"
              >
                <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 shadow-lg transition-colors duration-300 group-hover:bg-blue-600">
                  <BookOpen
                    className="text-white transition-colors duration-300"
                    size={24}
                    strokeWidth={2.5}
                  />
                </div>

                <h2 className="mb-4 text-2xl font-bold tracking-tight text-slate-900">
                  {program.title}
                </h2>

                <p className="mb-6 flex-grow text-sm font-medium leading-relaxed text-slate-500">
                  {program.description}
                </p>

                <div className="mb-8 flex items-center gap-2 border-t border-slate-100 pt-6 text-xs font-bold uppercase tracking-wider text-slate-400">
                  <Clock size={16} className="text-blue-600" />
                  {program.duration}
                </div>

                <Link
                  href={`/programs/live/${slug}`}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-900 px-6 py-4 text-xs font-bold uppercase tracking-widest text-white shadow-lg shadow-slate-900/10 transition-colors group-hover:bg-blue-600"
                >
                  View Program Details
                  <ArrowRight
                    size={18}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}