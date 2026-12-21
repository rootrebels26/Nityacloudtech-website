"use client";

import { motion } from "framer-motion";
import { BookOpen, Code, Target, Sparkles, LucideIcon } from "lucide-react";

// Type Definitions
interface CurriculumPhase {
  phase: string;
  topics: string[];
}

interface Props {
  curriculum: CurriculumPhase[];
}

// Icon Rotation List
const iconList: LucideIcon[] = [BookOpen, Code, Target, Sparkles];

//  Main Component
export default function CurriculumTimeline({ curriculum }: Props) {
  return (
    <section className="py-24 bg-white relative overflow-hidden">
      {/* Decorative blurred background element */}
      <div className="absolute top-[-5%] left-[-5%] w-[40%] h-[40%] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none opacity-40" />
      <div className="absolute bottom-[-5%] right-[-5%] w-[40%] h-[40%] bg-indigo-500/5 rounded-full blur-[100px] pointer-events-none opacity-30" />

      <div className="max-w-6xl mx-auto px-6 relative z-10">
        {/* Heading */}
        <motion.h2
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-4xl md:text-5xl font-bold text-center text-slate-900 mb-20 tracking-tight"
        >
          Learning Roadmap
        </motion.h2>

        {/* Timeline Container */}
        <div className="relative">
          {/* Timeline Line */}
          <div className="absolute left-1/2 top-4 bottom-4 -translate-x-1/2 w-[2px] bg-slate-100 hidden md:block" />

          <div className="space-y-16 md:space-y-24">
            {(curriculum ?? []).map((phase: CurriculumPhase, index: number) => {
              const Icon = iconList[index % iconList.length];

              return (
                <div key={index} className="flex flex-col md:grid md:grid-cols-9 items-center gap-8 md:gap-0">
                  {/* LEFT CARD */}
                  <div className={`order-2 md:order-1 col-span-4 w-full ${index % 2 !== 0 ? 'md:invisible md:pointer-events-none' : ''}`}>
                    <motion.div
                      initial={{ opacity: 0, x: -40 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.7 }}
                      viewport={{ once: true }}
                    >
                      <TimelineCard phase={phase} Icon={Icon} index={index} />
                    </motion.div>
                  </div>

                  {/* Timeline Dot */}
                  <div className="order-1 md:order-2 col-span-1 flex justify-center relative">
                    <motion.div
                      initial={{ scale: 0 }}
                      whileInView={{ scale: 1 }}
                      transition={{ duration: 0.5 }}
                      viewport={{ once: true }}
                      className="w-10 h-10 rounded-full bg-blue-600 border-4 border-white shadow-[0_0_20px_rgba(37,99,235,0.2)] flex items-center justify-center relative z-20"
                    >
                      <div className="w-2 h-2 rounded-full bg-white animate-pulse" />
                    </motion.div>
                  </div>

                  {/* RIGHT CARD */}
                  <div className={`order-3 col-span-4 w-full ${index % 2 === 0 ? 'md:invisible md:pointer-events-none' : ''}`}>
                    <motion.div
                      initial={{ opacity: 0, x: 40 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.7 }}
                      viewport={{ once: true }}
                    >
                      <TimelineCard phase={phase} Icon={Icon} index={index} />
                    </motion.div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

//  Timeline Card Component
function TimelineCard({
  phase,
  Icon,
  index,
}: {
  phase: CurriculumPhase;
  Icon: LucideIcon;
  index: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      whileInView={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.6 }}
      viewport={{ once: true }}
      className="group p-8 rounded-3xl bg-white border border-slate-100 shadow-[0_15px_40px_rgba(0,0,0,0.02)] hover:shadow-[0_25px_60px_rgba(0,0,0,0.06)] transition-all duration-300 hover:border-blue-100"
    >
      {/* Title Row */}
      <div className="flex items-center gap-5 mb-8">
        <div className={`w-12 h-12 rounded-xl bg-slate-50 flex items-center justify-center border border-slate-100 group-hover:bg-blue-600 transition-colors duration-300 shadow-sm`}>
          <Icon className="text-blue-600 group-hover:text-white transition-colors duration-300" size={24} />
        </div>
        <h3 className="text-2xl font-bold text-slate-900 tracking-tight">
          {phase.phase}
        </h3>
      </div>

      {/* Topics */}
      <ul className="space-y-4">
        {(phase.topics ?? []).map((topic: string, i: number) => (
          <li key={i} className="flex items-start gap-3 group/item">
            <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-2 shrink-0 group-hover/item:scale-150 transition-transform" />
            <span className="text-slate-500 font-medium text-[0.95rem] leading-relaxed group-hover/item:text-slate-800 transition-colors">
              {topic}
            </span>
          </li>
        ))}
      </ul>
    </motion.div>
  );
}