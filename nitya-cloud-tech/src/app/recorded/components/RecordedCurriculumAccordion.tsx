"use client";

import { motion } from "framer-motion";
import { BookOpen, ChevronDown } from "lucide-react";

type RecordedCurriculumAccordionProps = {
  curriculum: string[];
  openIndex: number | null;
  onToggle: (index: number) => void;
};

export default function RecordedCurriculumAccordion({
  curriculum,
  openIndex,
  onToggle,
}: RecordedCurriculumAccordionProps) {
  return (
    <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 shadow-[0_0_40px_rgba(59,130,246,0.1)]">
      <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
        <BookOpen size={18} />
        Course Curriculum
      </h2>

      <div className="space-y-4">
        {curriculum.map((item, index) => (
          <div
            key={index}
            className="border border-white/10 rounded-xl overflow-hidden"
          >
            <button
              onClick={() => onToggle(index)}
              className="w-full flex justify-between items-center p-4 hover:bg-white/5 transition"
            >
              <span className="text-sm">{item}</span>

              <ChevronDown
                size={18}
                className={`transition ${openIndex === index ? "rotate-180" : ""}`}
              />
            </button>

            {openIndex === index && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                className="px-4 pb-4 text-sm text-slate-400"
              >
                Detailed implementation and real-world examples included.
              </motion.div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}