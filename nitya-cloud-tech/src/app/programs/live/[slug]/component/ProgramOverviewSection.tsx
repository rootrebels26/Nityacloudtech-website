"use client";

import { motion } from "framer-motion";
import { BookOpen, Sparkles, Target } from "lucide-react";

export default function ProgramOverviewSection({
  overview,
}: {
  overview: string;
}) {
  return (
    <section className="relative py-24 bg-white overflow-hidden">

      {/* Decorative blurred background element */}
      <div className="absolute top-[-10%] right-[-5%] w-[50%] h-[50%] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none opacity-40" />
      <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-500/5 rounded-full blur-[100px] pointer-events-none opacity-30" />

      <div className="max-w-5xl mx-auto px-6 text-center relative z-10">

        {/* Badge */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6 }}
          className="inline-flex items-center gap-2 px-6 py-2 rounded-full bg-slate-50 border border-slate-200 text-xs font-bold uppercase tracking-widest text-slate-500 mb-8"
        >
          <Sparkles size={16} className="text-blue-600" />
          About Program
        </motion.div>

        {/* Heading */}
        <motion.h2
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.8 }}
          className="text-4xl md:text-5xl font-bold text-slate-900 mb-14 tracking-tight"
        >
          Program Overview
        </motion.h2>

        {/* Content Card */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.7 }}
          className="p-10 md:p-14 rounded-3xl bg-white border border-slate-200 shadow-[0_20px_50px_rgba(0,0,0,0.05)] relative overflow-hidden"
        >

          <p className="text-slate-600 text-lg md:text-xl leading-relaxed mb-12 font-medium">
            {overview}
          </p>

          <div className="grid md:grid-cols-2 gap-8 text-left border-t border-slate-100 pt-10">

            <div className="flex gap-5 items-start group">
              <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center shrink-0 border border-blue-100 group-hover:bg-blue-600 transition-all duration-300">
                <BookOpen className="w-5 h-5 text-blue-600 group-hover:text-white transition-colors duration-300" />
              </div>
              <div>
                <h3 className="text-[1.1rem] font-bold text-slate-900 mb-1">
                  Structured Learning
                </h3>
                <p className="text-sm text-slate-500 leading-relaxed font-medium">
                  Industry standard curriculum with comprehensive practical experience on live projects.
                </p>
              </div>
            </div>

            <div className="flex gap-5 items-start group">
              <div className="w-12 h-12 rounded-xl bg-slate-900 flex items-center justify-center shrink-0 border border-slate-800 group-hover:bg-blue-600 group-hover:border-blue-500 transition-all duration-300 shadow-lg">
                <Target className="w-5 h-5 text-white transition-colors duration-300" />
              </div>
              <div>
                <h3 className="text-[1.1rem] font-bold text-slate-900 mb-1">
                  Career Preparation
                </h3>
                <p className="text-sm text-slate-500 leading-relaxed font-medium">
                  Become fully industry-ready with intensive career-focused guidance and mentorship.
                </p>
              </div>
            </div>

          </div>

        </motion.div>

      </div>
    </section>
  );
}