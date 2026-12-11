"use client";

import WorkshopList from "./components/WorkshopList";
import { motion } from "framer-motion";
import { Sparkles, GraduationCap, BrainCircuit } from "lucide-react";

export default function WorkshopsPage() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#FAF8FF] px-6 py-16 text-[#111111] y2k-artboard-grid md:px-16">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4 }}
        className="mx-auto max-w-3xl text-center"
      >
        <div className="font-y2k-mono mb-5 inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#111111] bg-[#7CFF00] px-4 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#111111]">
          <Sparkles size={15} />
          Live Skill-Based Workshops
        </div>

        <h1 className="font-jakarta text-4xl font-extrabold leading-tight md:text-5xl">
          Upgrade Your Skills with{" "}
          <span className="text-[#6D28D9]">
            Nitya CloudTech Workshops
          </span>
        </h1>

        <p className="mt-5 text-lg leading-relaxed text-[#4A4A5A]">
          Join hands-on workshops designed by industry experts in{" "}
          <span className="font-bold text-[#111111]">AI, Data Science, Cloud</span> and more.
          Learn by building real-world projects and gain practical experience.
        </p>

        <div className="mt-8 flex flex-wrap justify-center gap-6 text-sm font-semibold text-[#111111]">
          <div className="flex items-center gap-2">
            <BrainCircuit size={18} className="text-[#6D28D9]" />
            AI &amp; Data Focus
          </div>

          <div className="flex items-center gap-2">
            <GraduationCap size={18} className="text-[#6D28D9]" />
            Beginner Friendly
          </div>

          <div className="flex items-center gap-2">
            <Sparkles size={18} className="text-[#6D28D9]" />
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