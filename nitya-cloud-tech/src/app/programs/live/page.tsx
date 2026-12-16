"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { programs } from "../live/data/programData";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles, Clock } from "lucide-react";
import Footer from "@/Components/Footer";
import { TechLogo } from "@/Components/TechLogos";

type Program = {
  title: string;
  description: string;
  duration: string;
  logo_key?: string | null;
};

export default function ProgramsLiveClient() {
  const [mergedPrograms, setMergedPrograms] = useState<Record<string, Program>>(
    () => programs as Record<string, Program>,
  );

  useEffect(() => {
    let active = true;
    fetch("/api/public/courses", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: Array<{ slug: string; title: string; short_description?: string; duration?: string; logo_key?: string | null }> } | null) => {
        if (!active || !data?.items) return;
        setMergedPrograms((prev) => {
          const next = { ...prev };
          for (const c of data.items ?? []) {
            const existing = next[c.slug];
            next[c.slug] = {
              title: c.title || existing?.title || c.slug,
              description: c.short_description || existing?.description || "",
              duration: c.duration || existing?.duration || "Instructor-Led Program",
              logo_key: c.logo_key ?? existing?.logo_key ?? null,
            };
          }
          return next;
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const programEntries = Object.entries(mergedPrograms);

  return (
    <>
      <main className="relative flex min-h-screen flex-col overflow-hidden bg-transparent pt-12 pb-20">
        {/* Decorative blurred background */}
        <div className="pointer-events-none absolute top-[-10%] right-[-5%] h-[50%] w-[50%] rounded-full bg-blue-500/5 blur-[120px] opacity-40" />
        <div className="pointer-events-none absolute bottom-[-10%] left-[-10%] h-[40%] w-[40%] rounded-full bg-indigo-500/5 blur-[100px] opacity-30" />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-6">
          {/* Header */}
          <div className="mb-20 pt-10 text-center">
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-6 py-2 text-xs font-bold uppercase tracking-widest text-blue-600 shadow-sm">
                <Sparkles size={16} />
                Instructor-Led Training
              </div>

              <h1 className="mb-6 text-4xl font-extrabold tracking-tight text-slate-900 md:text-5xl lg:text-6xl">
                Live <span className="text-blue-600">Programs</span>
              </h1>

              <p className="mx-auto max-w-3xl text-lg font-medium leading-relaxed text-slate-600">
                Explore instructor-led live programs in Microsoft Fabric, Data
                Engineering, Power BI, Python, Data Science, and AI/ML designed
                to build practical skills through real-world projects and guided
                learning.
              </p>
            </motion.div>
          </div>

          {/* Program Cards */}
          <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-2 lg:grid-cols-3">
            {programEntries.map(([slug, program], index) => (
              <motion.div
                key={slug}
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                whileHover={{ y: -8 }}
                className="y2k-card group flex h-full flex-col p-8 transition-all duration-300"
              >
                <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-2 shadow-sm transition-transform duration-300 group-hover:scale-105">
                  <TechLogo nameOrSlug={program.logo_key || slug} className="h-full w-full" />
                </div>

                <h2 className="mb-4 text-2xl font-bold tracking-tight text-[#202658]">
                  {program.title}
                </h2>

                <p className="mb-6 flex-grow text-sm leading-relaxed text-[#4B5563]">
                  {program.description}
                </p>

                <div className="mb-6 flex items-center gap-2 border-t border-[#E5E7EB] pt-5 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  <Clock size={16} className="text-[#4361EE]" />
                  {program.duration}
                </div>

                <Link
                  href={`/programs/live/${slug}`}
                  className="y2k-btn-primary inline-flex items-center justify-center gap-2 px-6 py-3 text-xs uppercase tracking-wider"
                >
                  View Program Details
                  <ArrowRight
                    size={18}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}