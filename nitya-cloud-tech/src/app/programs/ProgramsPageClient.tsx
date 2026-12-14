"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Clock,
  PlayCircle,
  Radio,
  Video,
} from "lucide-react";
import Footer from "@/Components/Footer";
import { TechLogo } from "@/Components/TechLogos";

const categories = [
  {
    title: "Live Programs",
    description:
      "Instructor-led programs with structured mentorship, practical assignments, and guided learning.",
    icon: Radio,
    link: "/programs/live",
    badge: "Guided",
    fit: "Best for learners who want structure and mentor support.",
  },
  {
    title: "Workshops",
    description:
      "Short, focused sessions built around practical skills, specific tools, and fast hands-on understanding.",
    icon: Video,
    link: "/workshops",
    badge: "Focused",
    fit: "Best for learners who want compact skill-building sessions.",
  },
  {
    title: "Recorded Lectures",
    description:
      "Self-paced learning paths for building foundations in data, analytics, Python, and AI concepts with flexibility.",
    icon: PlayCircle,
    link: "/recorded",
    badge: "Flexible",
    fit: "Best for learners who want to learn at their own pace.",
  },
];

const learningSignals = [
  "Microsoft Fabric",
  "Power BI",
  "Databricks",
  "Snowflake",
  "AWS",
  "Python",
  "Data Science",
  "Agentic AI",
];

export default function ProgramsPageClient() {
  return (
    <>
      <main className="overflow-hidden bg-white text-[#111111]">
        <section className="relative px-6 pt-16 pb-16 lg:pt-20">
          <div className="relative z-10 mx-auto max-w-7xl">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="mx-auto max-w-5xl text-center"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-[#DBD6FF] bg-[#EEF2FF] px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#4361EE]">
                <BadgeCheck size={14} />
                Learning Programs
              </div>

              <h1 className="mt-6 text-4xl font-extrabold leading-tight tracking-tight text-[#202658] md:text-5xl">
                Choose The Learning Format That Fits Your Next Goal.
              </h1>

              <p className="mx-auto mt-6 max-w-3xl text-base leading-8 text-[#4b5563] md:text-lg">
                Explore practical learning options across live programs,
                workshops, and recorded courses, built around career-ready
                skills in data, analytics, cloud, and AI.
              </p>

              <div className="mt-9 flex flex-col justify-center gap-4 sm:flex-row">
                <Link
                  href="/programs/live"
                  className="y2k-btn-primary group inline-flex items-center justify-center gap-2 px-7 py-3.5 text-sm"
                >
                  Start with Live Programs
                  <ArrowRight
                    size={16}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </Link>

                <Link
                  href="/contact?type=general"
                  className="y2k-btn-secondary inline-flex items-center justify-center px-7 py-3.5 text-sm"
                >
                  Ask for Guidance
                </Link>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.16, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="mx-auto mt-12 flex max-w-4xl flex-wrap justify-center gap-3"
            >
              {learningSignals.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-2 rounded-full border border-[#E7E3FF] bg-white px-4 py-2 text-xs font-semibold text-[#202658] shadow-[0_8px_20px_-14px_rgba(32,38,88,0.35)]"
                >
                  <TechLogo nameOrSlug={item} className="h-4 w-4 shrink-0" />
                  {item}
                </span>
              ))}
            </motion.div>
          </div>
        </section>

        <section className="border-t border-[#EDE9FF] bg-white px-6 py-16 lg:py-20">
          <div className="mx-auto max-w-7xl">
            <div className="grid gap-5 lg:grid-cols-3">
              {categories.map((cat, index) => {
                const Icon = cat.icon;

                return (
                  <motion.article
                    key={cat.title}
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ delay: index * 0.07, duration: 0.55 }}
                    whileHover={{ y: -5 }}
                    className="y2k-card interactive-card group flex min-h-[380px] flex-col justify-between p-6"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#F1EDFF] text-[#4361EE] transition group-hover:bg-[#E7E1FF]">
                          <Icon size={24} />
                        </div>
                        <span className="rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#4361EE]">
                          {cat.badge}
                        </span>
                      </div>

                      <h2 className="mt-8 text-2xl font-bold tracking-tight text-[#202658]">
                        {cat.title}
                      </h2>

                      <p className="mt-4 text-sm leading-7 text-[#4b5563]">
                        {cat.description}
                      </p>

                      <div className="mt-6 rounded-xl bg-[#F8F6FF] p-4">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6D5AE6]">
                          Fit
                        </p>
                        <p className="mt-2 text-sm leading-6 text-[#202658]">
                          {cat.fit}
                        </p>
                      </div>
                    </div>

                    <Link
                      href={cat.link}
                      className="y2k-btn-accent mt-8 inline-flex items-center justify-center gap-2 px-6 py-3 text-sm"
                    >
                      Explore
                      <ArrowRight
                        size={16}
                        className="transition-transform group-hover:translate-x-1"
                      />
                    </Link>
                  </motion.article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="border-t border-[#EDE9FF] bg-[#FAF9FF] px-6 py-16 lg:py-20">
          <div className="mx-auto grid max-w-7xl gap-6 overflow-hidden rounded-2xl bg-gradient-to-br from-[#0b1226] via-[#172a4d] to-[#0e2b26] p-6 text-white shadow-[0_30px_70px_-34px_rgba(2,10,25,0.7)] md:p-8 lg:grid-cols-[0.9fr_1.1fr] lg:p-10">
            <div className="flex flex-col justify-center">
              <p className="inline-block w-fit rounded-full bg-[#7CFF00] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#0b1226]">
                Program Guidance
              </p>
              <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-white md:text-5xl">
                Not sure where to begin?
              </h2>
              <p className="mt-4 text-base leading-8 text-white/80">
                Start with live programs if you want guided structure,
                mentorship, and practical support while building your skills.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {[
                {
                  icon: CalendarDays,
                  title: "Guided",
                  desc: "Live structure and mentor-led direction.",
                },
                {
                  icon: Clock,
                  title: "Focused",
                  desc: "Short learning formats for specific skills.",
                },
                {
                  icon: CheckCircle2,
                  title: "Flexible",
                  desc: "Self-paced learning when you need control.",
                },
              ].map((item) => {
                const Icon = item.icon;

                return (
                  <div
                    key={item.title}
                    className="rounded-xl border border-white/15 bg-white/10 p-5"
                  >
                    <Icon size={22} className="text-[#7CFF00]" />
                    <h3 className="mt-5 text-lg font-bold text-white">{item.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-white/80">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
