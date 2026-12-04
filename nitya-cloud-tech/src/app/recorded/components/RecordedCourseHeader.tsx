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
      <div className="flex items-center gap-2 text-blue-400 text-sm mb-3 font-medium">
        <Sparkles size={16} />
        Premium Recorded Course
      </div>

      <h1 className="text-4xl md:text-5xl font-extrabold leading-tight">
        {title}
      </h1>

      <p className="text-slate-400 mt-4 max-w-3xl leading-relaxed">
        {overview}
      </p>

      <div className="flex flex-wrap items-center gap-6 mt-6 text-sm">
        <div className="flex items-center gap-1 text-yellow-400">
          {Array.from({ length: 5 }).map((_, i) => (
            <motion.div key={i} whileHover={{ scale: 1.15 }}>
              <Star
                size={16}
                fill={i < Math.round(rating) ? "currentColor" : "none"}
              />
            </motion.div>
          ))}
          <span className="ml-2 text-white font-medium">{rating}</span>
        </div>

        <div className="flex items-center gap-2 text-slate-300">
          <Users size={16} className="text-blue-400" />
          {students} learners
        </div>

        <div className="flex items-center gap-2 text-slate-300">
          <Clock size={16} className="text-indigo-400" />
          {duration}
        </div>

        <div className="flex items-center gap-2 text-slate-300">
          <Award size={16} className="text-emerald-400" />
          Certificate Included
        </div>
      </div>
    </motion.div>
  );
}