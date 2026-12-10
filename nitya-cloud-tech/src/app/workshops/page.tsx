"use client";

import WorkshopList from "./components/WorkshopList";
import { motion } from "framer-motion";
import { Sparkles, GraduationCap, BrainCircuit } from "lucide-react";

export default function WorkshopsPage() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 text-white px-6 py-16 md:px-16">
      <div className="pointer-events-none absolute left-[-80px] top-[-80px] h-[260px] w-[260px] rounded-full bg-blue-500/10 blur-[90px]" />
      <div className="pointer-events-none absolute bottom-[-80px] right-[-80px] h-[260px] w-[260px] rounded-full bg-cyan-500/10 blur-[90px]" />

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4 }}
        className="mx-auto max-w-3xl text-center"
      >
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-4 py-2 text-sm text-slate-300">
          <Sparkles size={16} className="text-cyan-400" />
          Live Skill-Based Workshops
        </div>

        <h1 className="text-4xl font-bold leading-tight md:text-5xl">
          Upgrade Your Skills with{" "}
          <span className="bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
            Nitya CloudTech Workshops
          </span>
        </h1>

        <p className="mt-5 text-lg leading-relaxed text-slate-400">
          Join hands-on workshops designed by industry experts in{" "}
          <span className="font-medium text-white">AI, Data Science, Cloud</span> and more.
          Learn by building real-world projects and gain practical experience.
        </p>

        <div className="mt-8 flex flex-wrap justify-center gap-6 text-sm text-slate-300">
          <div className="flex items-center gap-2">
            <BrainCircuit size={18} className="text-cyan-400" />
            AI & Data Focus
          </div>

          <div className="flex items-center gap-2">
            <GraduationCap size={18} className="text-cyan-400" />
            Beginner Friendly
          </div>

          <div className="flex items-center gap-2">
            <Sparkles size={18} className="text-cyan-400" />
            Certificate Included
          </div>
        </div>
      </motion.div>

      <div className="mt-16">
        <WorkshopList />
      </div>
    </div>
  );
}