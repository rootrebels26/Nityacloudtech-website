"use client";

import { motion } from "framer-motion";
import { ArrowRight, Clock } from "lucide-react";
import Link from "next/link";
import { programs } from "../../data/programData";

interface HeroSectionProps {
  title: string;
  description: string;
  duration: string;
  slug: string;
}

export default function HeroSection({ title, description, duration, slug }: HeroSectionProps) {
  // Get the PDF path dynamically from programs object
  const hasPDF = Boolean(programs[slug]?.pdf && programs[slug]?.pdf.trim() !== "" && programs[slug]?.pdf !== "#");
  const syllabusPDF = hasPDF ? programs[slug]?.pdf : "#curriculum";

  const handleSyllabusClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!hasPDF) {
      e.preventDefault();
      const elem = document.getElementById("curriculum");
      if (elem) {
        elem.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  };

  return (
    <section className="relative overflow-hidden text-white min-h-[85vh] flex items-center justify-center bg-[#020617] text-center">
      {/* Subtle Grid */}
      <div
        className="absolute inset-0 -z-40 bg-[linear-gradient(to_right,rgba(255,255,255,0.03)_1px,transparent_1px), linear-gradient(to_bottom,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[length:70px_70px]"
      />

      {/* Animated Gradient Mesh */}
      <div
        className="absolute inset-0 -z-30 animate-gradient bg-[radial-gradient(circle_at_20%_30%,rgba(37,99,235,0.2),transparent_40%), radial-gradient(circle_at_80%_70%,rgba(14,165,233,0.15),transparent_40%), radial-gradient(circle_at_50%_50%,rgba(99,102,241,0.1),transparent_60%)]"
      />

      {/* Particle Layer */}
      <div className="absolute inset-0 -z-20 pointer-events-none">
        <div className="particles absolute inset-0"></div>
      </div>

      <div className="max-w-4xl mx-auto px-6 relative z-10 py-20 flex flex-col items-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="flex flex-col items-center"
        >
          {/* Duration Badge */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2 }}
            className="inline-flex items-center gap-2 px-6 py-2 rounded-full text-xs font-bold tracking-widest uppercase bg-blue-500/10 border border-blue-500/30 text-blue-400 mb-8 backdrop-blur"
          >
            <Clock size={16} />
            {duration}
          </motion.div>

          <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold leading-tight tracking-tight text-white mb-8">
            <span className="gradient-text">{title}</span>
          </h1>

          <p className="text-slate-300 text-lg md:text-xl max-w-2xl leading-relaxed mb-12">
            {description}
          </p>

          <div className="flex flex-wrap justify-center gap-6">
            {/* Apply Button */}
            <Link href={`/programs/live/${slug}/apply`} className="inline-block">
              <button
                className="relative px-10 py-5 rounded-2xl font-bold gradient-primary text-white overflow-hidden group glow-primary transition duration-300 hover:scale-105 flex items-center gap-2"
              >
                <span className="relative z-10 flex items-center gap-3">
                  Apply For Program
                  <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
                </span>
                <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-out" />
              </button>
            </Link>

            {/* Download Syllabus Button */}
            <a
              href={syllabusPDF}
              target={hasPDF ? "_blank" : undefined}
              rel={hasPDF ? "noopener noreferrer" : undefined}
              onClick={handleSyllabusClick}
              className="px-10 py-5 rounded-2xl font-bold border border-slate-700 hover:bg-slate-800/60 transition text-slate-200 inline-block cursor-pointer"
            >
              Download Syllabus
            </a>
          </div>

          {/* Key Stats Bar */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
            className="mt-20 pt-10 border-t border-white/5 w-full flex flex-wrap justify-center gap-12"
          >
            <div className="text-center group">
              <p className="text-3xl font-black text-white group-hover:text-blue-400 transition-colors">500+</p>
              <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mt-1">Alumni Placed</p>
            </div>
            <div className="text-center md:border-x border-white/10 px-0 md:px-12 group">
              <p className="text-3xl font-black text-white group-hover:text-blue-400 transition-colors">100%</p>
              <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mt-1">Live Classes</p>
            </div>
            <div className="text-center group">
              <p className="text-3xl font-black text-white group-hover:text-blue-400 transition-colors">2+</p>
              <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mt-1">Industry Projects</p>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}