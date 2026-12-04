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
  "Data Analytics",
  "Python",
  "Data Science",
  "AI / ML",
];

export default function ProgramsPageClient() {
  return (
    <>
      <main className="overflow-hidden bg-[#f5f9ff] text-slate-950">
        <section className="relative px-6 pt-20 pb-16 lg:pt-24">
          <div className="pointer-events-none absolute left-0 top-28 h-72 w-24 rounded-r-full bg-blue-100/70" />
          <div className="pointer-events-none absolute right-0 bottom-12 h-80 w-28 rounded-l-full bg-blue-100/70" />

          <div className="relative z-10 mx-auto max-w-7xl">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="mx-auto max-w-5xl text-center"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white px-4 py-2 text-xs font-semibold uppercase tracking-[0.22em] text-blue-900 shadow-sm">
                <BadgeCheck size={14} />
                Learning Programs
              </div>

             <h1 className="mt-7 text-4xl font-semibold leading-tight tracking-tight text-slate-700 md:text-4xl">
                Choose The Learning Format That Fits Your Next Goal.
              </h1>

              <p className="mx-auto mt-7 max-w-3xl text-base leading-8 text-slate-600 md:text-lg">
                Explore practical learning options across live programs,
                workshops, and recorded courses, built around career-ready
                skills in data, analytics, cloud, and AI.
              </p>

              <div className="mt-9 flex flex-col justify-center gap-4 sm:flex-row">
                <Link
                  href="/programs/live"
                  className="group inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-900 px-7 py-4 text-sm font-semibold text-white shadow-[0_16px_35px_rgba(29,78,216,0.22)] transition hover:-translate-y-0.5 hover:bg-blue-800"
                >
                  Start with Live Programs
                  <ArrowRight
                    size={16}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </Link>

                <Link
                  href="/contact?type=general"
                  className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-7 py-4 text-sm font-semibold text-slate-900 transition hover:-translate-y-0.5 hover:border-blue-200 hover:text-blue-900"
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
                  className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600"
                >
                  {item}
                </span>
              ))}
            </motion.div>
          </div>
        </section>

        <section className="bg-white px-6 py-20 lg:py-24">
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
                    className="group flex min-h-[380px] flex-col justify-between rounded-[2rem] border border-slate-200 bg-slate-50 p-6 transition-all duration-300 hover:border-blue-200 hover:bg-white hover:shadow-[0_20px_55px_rgba(15,23,42,0.08)]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-blue-900 ring-1 ring-slate-200 transition group-hover:bg-blue-900 group-hover:text-white">
                          <Icon size={24} />
                        </div>
                        <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-900">
                          {cat.badge}
                        </span>
                      </div>

                      <h2 className="mt-8 text-2xl font-semibold tracking-tight text-slate-950">
                        {cat.title}
                      </h2>

                      <p className="mt-4 text-sm leading-7 text-slate-600">
                        {cat.description}
                      </p>

                      <div className="mt-6 rounded-[1.25rem] border border-slate-200 bg-white p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                          Fit
                        </p>
                        <p className="mt-2 text-sm leading-6 text-slate-600">
                          {cat.fit}
                        </p>
                      </div>
                    </div>

                    <Link
                      href={cat.link}
                      className="mt-8 inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-900 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-blue-800"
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

        <section className="bg-[#f5f9ff] px-6 py-20 lg:py-24">
          <div className="mx-auto grid max-w-7xl gap-6 rounded-[2.25rem] bg-blue-950 p-6 text-white md:p-8 lg:grid-cols-[0.9fr_1.1fr] lg:p-10">
            <div className="flex flex-col justify-center">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-blue-100/80">
                Program Guidance
              </p>
              <h2 className="mt-4 text-3xl font-semibold tracking-tight md:text-5xl">
                Not sure where to begin?
              </h2>
              <p className="mt-5 text-base leading-8 text-blue-100/80">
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
                    className="rounded-[1.5rem] border border-white/10 bg-white/10 p-5"
                  >
                    <Icon size={22} />
                    <h3 className="mt-5 text-lg font-semibold">{item.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-blue-100/80">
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
