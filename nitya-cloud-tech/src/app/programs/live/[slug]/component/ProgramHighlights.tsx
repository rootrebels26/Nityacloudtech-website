"use client";

import { motion } from "framer-motion";
import { Sparkles, Rocket, BookOpen, LucideIcon } from "lucide-react";

interface HighlightItem {
  title: string;
  desc: string;
}

const icons: LucideIcon[] = [Sparkles, Rocket, BookOpen];

export default function ProgramHighlights({
  highlights,
}: {
  highlights: HighlightItem[];
}) {
  return (
    <section className="py-24 bg-slate-50 relative overflow-hidden">
      {/* Decorative blurred background element */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[10%] w-[40%] h-[40%] bg-indigo-500/5 rounded-full blur-[100px] pointer-events-none" />

      <div className="max-w-6xl mx-auto px-6 relative z-10">
        <motion.h2
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-4xl md:text-5xl font-bold text-center text-slate-900 mb-20 tracking-tight"
        >
          Program Highlights
        </motion.h2>

        <div className="grid md:grid-cols-3 gap-8">
          {highlights.map((item, i: number) => {
            const Icon = icons[i % icons.length];

            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
                whileHover={{ y: -8 }}
                className="group p-10 rounded-3xl bg-white border border-slate-200 shadow-[0_15px_40px_rgba(0,0,0,0.03)] hover:shadow-[0_40px_80px_rgba(0,0,0,0.06)] transition-all duration-500 hover:border-blue-200"
              >
                {/* Icon */}
                <div className="mb-6 w-14 h-14 flex items-center justify-center rounded-2xl bg-slate-900 group-hover:bg-blue-600 group-hover:scale-110 transition-all duration-300 shadow-md">
                  <Icon className="text-white transition-colors duration-300" size={26} />
                </div>

                {/* Title */}
                <h3 className="text-2xl font-bold text-slate-900 mb-4 tracking-tight">
                  {item.title}
                </h3>

                {/* Description */}
                <p className="text-slate-500 text-[0.95rem] leading-relaxed font-medium">
                  {item.desc}
                </p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
