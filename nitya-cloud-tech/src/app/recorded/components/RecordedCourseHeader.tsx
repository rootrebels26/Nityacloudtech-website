"use client";

import { motion } from "framer-motion";
import { Sparkles, Star, Users, Clock, Award } from "lucide-react";

type RecordedCourseHeaderProps = {
  title: string;
  overview: string;
  rating: number;
  students: number;
  duration: string;
};

export default function RecordedCourseHeader({
  title,
  overview,
  rating,
  students,
  duration,
}: RecordedCourseHeaderProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55 }}
    >
      <div className="font-y2k-mono mb-3 inline-flex items-center gap-2 rounded-full border border-[#111111] bg-[#7CFF00] px-3 py-1 text-xs font-bold text-[#111111]">
        <Sparkles size={15} />
        Recorded Course
      </div>

      <h1 className="font-jakarta text-4xl font-extrabold leading-tight text-[#111111] md:text-5xl">
        {title}
      </h1>

      <p className="mt-4 max-w-3xl leading-relaxed text-[#4A4A5A]">
        {overview}
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-6 text-sm font-medium text-[#111111]">
        <div className="flex items-center gap-1 text-[#CA8A04]">
          {Array.from({ length: 5 }).map((_, i) => (
            <motion.div key={i} whileHover={{ scale: 1.15 }}>
              <Star
                size={16}
                fill={i < Math.round(rating) ? "currentColor" : "none"}
              />
            </motion.div>
          ))}
          <span className="ml-2 font-bold text-[#111111]">{rating}</span>
        </div>

        <div className="flex items-center gap-2 text-[#4A4A5A]">
          <Users size={16} className="text-[#6D28D9]" />
          {students} learners
        </div>

        <div className="flex items-center gap-2 text-[#4A4A5A]">
          <Clock size={16} className="text-[#6D28D9]" />
          {duration}
        </div>

        <div className="flex items-center gap-2 text-[#4A4A5A]">
          <Award size={16} className="text-[#16A34A]" />
          Certificate Included
        </div>
      </div>
    </motion.div>
  );
}