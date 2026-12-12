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
    <section className="relative flex min-h-[78vh] items-center justify-center overflow-hidden bg-[#FAF8FF] text-center text-[#111111] y2k-artboard-grid">
      <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center px-6 py-20">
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
            className="font-y2k-mono mb-8 inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#111111] bg-[#7CFF00] px-5 py-2 text-xs font-bold tracking-widest uppercase text-[#111111]"
          >
            <Clock size={16} />
            {duration}
          </motion.div>

          <h1 className="font-jakarta mb-6 text-4xl font-extrabold leading-tight tracking-tight text-[#111111] md:text-6xl">
            {title}
          </h1>

          <p className="mb-10 max-w-2xl text-lg leading-relaxed text-[#4A4A5A] md:text-xl">
            {description}
          </p>

          <div className="flex flex-wrap justify-center gap-4">
            {/* Apply Button */}
            <Link href={`/programs/live/${slug}/apply`} className="inline-block">
              <button
                className="y2k-btn-accent group flex items-center gap-3 px-8 py-4 text-sm"
              >
                <span className="flex items-center gap-2">
                  Apply For Program
                  <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
                </span>
              </button>
            </Link>

            {/* Download Syllabus Button */}
            <a
              href={syllabusPDF}
              target={hasPDF ? "_blank" : undefined}
              rel={hasPDF ? "noopener noreferrer" : undefined}
              onClick={handleSyllabusClick}
              className="y2k-btn-secondary inline-block cursor-pointer px-8 py-4 text-sm"
            >
              Download Syllabus
            </a>
          </div>

          {/* Key Stats Bar */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
            className="mt-16 flex w-full flex-wrap justify-center gap-12 border-t-2 border-[#111111] pt-10"
          >
            <div className="group text-center">
              <p className="font-jakarta text-3xl font-black text-[#111111]">Live</p>
              <p className="font-y2k-mono mt-1 text-[10px] font-bold uppercase tracking-widest text-[#4A4A5A]">Mentor Cohort</p>
            </div>
            <div className="group border-[#111111]/20 px-0 text-center md:border-x md:px-12">
              <p className="font-jakarta text-3xl font-black text-[#6D28D9]">100%</p>
              <p className="font-y2k-mono mt-1 text-[10px] font-bold uppercase tracking-widest text-[#4A4A5A]">Live Classes</p>
            </div>
            <div className="group text-center">
              <p className="font-jakarta text-3xl font-black text-[#111111]">Hands-on</p>
              <p className="font-y2k-mono mt-1 text-[10px] font-bold uppercase tracking-widest text-[#4A4A5A]">Industry Projects</p>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}