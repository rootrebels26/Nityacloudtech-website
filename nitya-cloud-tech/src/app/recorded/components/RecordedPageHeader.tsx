"use client";

import { motion } from "framer-motion";
import { Sparkles, PlayCircle } from "lucide-react";

export default function RecordedPageHeader() {
  return (
    <div className="text-center mb-20">
      <motion.div
        initial={{ opacity: 0, y: -30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <div className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-white border shadow-sm text-xs font-bold text-blue-600 mb-6">
          <Sparkles size={16} />
          Self-Paced Learning
        </div>

        <h1 className="text-4xl md:text-5xl font-extrabold text-slate-900 mb-6">
          Recorded <span className="text-blue-600">Courses</span>
        </h1>

        <p className="text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed mb-10">
          Learn anytime, anywhere with our structured recorded courses designed
          to give you real-world skills in Data, AI, and Cloud — without time
          limitations.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-3xl mx-auto">
          <motion.div
            whileHover={{ y: -4 }}
            className="flex items-center justify-center gap-3 text-slate-700"
          >
            <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
              <PlayCircle size={18} className="text-blue-600" />
            </div>
            <span className="text-sm font-medium">Lifetime Access</span>
          </motion.div>

          <motion.div
            whileHover={{ y: -4 }}
            className="flex items-center justify-center gap-3 text-slate-700"
          >
            <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center">
              <Sparkles size={18} className="text-indigo-600" />
            </div>
            <span className="text-sm font-medium">Industry-Focused Content</span>
          </motion.div>

          <motion.div
            whileHover={{ y: -4 }}
            className="flex items-center justify-center gap-3 text-slate-700"
          >
            <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center">
              <PlayCircle size={18} className="text-purple-600" />
            </div>
            <span className="text-sm font-medium">Learn at Your Own Pace</span>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}