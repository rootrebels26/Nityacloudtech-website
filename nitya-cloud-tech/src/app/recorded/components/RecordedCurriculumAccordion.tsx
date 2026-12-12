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
    <div className="y2k-card p-6">
      <h2 className="font-jakarta mb-6 flex items-center gap-2 text-xl font-extrabold text-[#111111]">
        <BookOpen size={18} className="text-[#6D28D9]" />
        Course Curriculum
      </h2>

      <div className="space-y-4">
        {curriculum.map((item, index) => (
          <div
            key={index}
            className="overflow-hidden rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF]"
          >
            <button
              onClick={() => onToggle(index)}
              className="flex w-full items-center justify-between p-4 font-medium text-[#111111] transition hover:bg-[#F3ECFF]"
            >
              <span className="text-sm font-bold">{item}</span>

              <ChevronDown
                size={18}
                className={`transition ${openIndex === index ? "rotate-180" : ""}`}
              />
            </button>

            {openIndex === index && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                className="border-t border-[#111111]/15 px-4 py-3 text-sm text-[#4A4A5A]"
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