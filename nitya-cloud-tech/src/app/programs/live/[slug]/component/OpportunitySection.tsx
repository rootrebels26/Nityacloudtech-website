"use client";

import { motion } from "framer-motion";
import { Briefcase, Code, Laptop, Users, Globe, Target, LucideIcon } from "lucide-react";

interface Props {
  opportunities: string[];
}

const icons: LucideIcon[] = [
  Briefcase,
  Code,
  Laptop,
  Users,
  Globe,
  Target,
];

export default function OpportunitySection({ opportunities }: Props) {
  return (
    <section className="py-24 bg-white text-center relative overflow-hidden">
      {/* Decorative blurred background element */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none opacity-40" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-500/5 rounded-full blur-[100px] pointer-events-none opacity-30" />

      <div className="relative max-w-6xl mx-auto px-6 z-10">
        {/* Heading */}
        <motion.h2
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
          className="text-4xl md:text-5xl font-bold text-slate-900 mb-16 tracking-tight"
        >
          Career Outcomes
        </motion.h2>

        {/* Opportunities List */}
        <div className="flex flex-wrap justify-center gap-4 px-6 mb-10">
          {opportunities.map((role, i: number) => {
            const Icon = icons[i % icons.length];

            return (
              <motion.span
                key={i}
                initial={{ opacity: 0, scale: 0.8 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.05 }}
                className="px-6 py-3 rounded-full flex items-center gap-3 bg-white border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 hover:text-blue-600 hover:border-blue-200 hover:-translate-y-1 transition-all duration-300 cursor-default shadow-sm"
              >
                <Icon size={18} className="text-blue-600" />
                {role}
              </motion.span>
            );
          })}
        </div>
      </div>
    </section>
  );
}