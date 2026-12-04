"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  CheckCircle2,
  GraduationCap,
  Image as ImageIcon,
  Quote,
  ShieldCheck,
  Star,
  Trophy,
  Users,
} from "lucide-react";
import { proofItems, reviews, successStories } from "./data/proofData";
import type { ProofItem } from "./data/proofData";

const stats = [
  {
    value: "500+",
    label: "Learners trained",
    icon: Users,
  },
  {
    value: "20+",
    label: "Proof screenshots",
    icon: ImageIcon,
  },
  {
    value: "4.9/5",
    label: "Learner satisfaction",
    icon: Star,
  },
  {
    value: "Real",
    label: "Placement outcomes",
    icon: Trophy,
  },
];

const filters: Array<"All" | ProofItem["category"]> = [
  "All",
  "Placement",
  "Feedback",
  "LinkedIn Review",
  "Certification",
  "Project Outcomes",
  "Inquiry",
];

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-blue-700">
        {eyebrow}
      </p>
      <h2 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950 md:text-5xl">
        {title}
      </h2>
      <p className="mt-5 text-base leading-8 text-slate-600">
        {description}
      </p>
    </div>
  );
}

function StarRating({ count }: { count: number }) {
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: count }).map((_, i) => (
        <Star key={i} className="h-4 w-4 fill-amber-400 text-amber-400" />
      ))}
    </div>
  );
}

export default function ProofPage() {
  const [activeFilter, setActiveFilter] =
    useState<(typeof filters)[number]>("All");

  const featuredStory =
    successStories.find((story) => story.featured) ?? successStories[0];

  const filteredProof = useMemo(() => {
    if (activeFilter === "All") {
      return proofItems;
    }

    return proofItems.filter((item) => item.category === activeFilter);
  }, [activeFilter]);

  return (
    <main className="overflow-hidden bg-[#f5f9ff] text-slate-950">
      <section className="relative px-6 pt-20 pb-16 lg:pt-24">
        <div className="pointer-events-none absolute left-0 top-28 h-72 w-24 rounded-r-full bg-blue-100/70" />
        <div className="pointer-events-none absolute right-0 bottom-12 h-80 w-28 rounded-l-full bg-blue-100/70" />

        <div className="relative z-10 mx-auto max-w-7xl">
          <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,0.94fr)_minmax(0,1.06fr)]">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white px-4 py-2 text-xs font-semibold uppercase tracking-[0.22em] text-blue-700 shadow-sm">
                <BadgeCheck size={14} />
                Trust & Outcomes
              </div>

              <h1 className="mt-7 max-w-3xl text-5xl font-semibold leading-[1.02] tracking-tight text-slate-950 md:text-7xl">
                Real proof from learners who built practical confidence.
              </h1>

              <p className="mt-7 max-w-2xl text-base leading-8 text-slate-600 md:text-lg">
                Explore learner reviews, LinkedIn appreciation, placement
                messages, certification milestones, and project outcomes from
                the Nitya CloudTech learning ecosystem.
              </p>

              <div className="mt-9 flex flex-col gap-4 sm:flex-row">
                <Link
                  href="/programs"
                  className="group inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-900 px-7 py-4 text-sm font-semibold text-white shadow-[0_16px_35px_rgba(29,78,216,0.22)] transition hover:-translate-y-0.5 hover:bg-blue-800"
                >
                  Explore Programs
                  <ArrowRight
                    size={16}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </Link>

                <Link
                  href="/contact?type=general"
                  className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-7 py-4 text-sm font-semibold text-slate-900 transition hover:-translate-y-0.5 hover:border-blue-200 hover:text-blue-700"
                >
                  Contact Team
                </Link>
              </div>

              <div className="mt-8 inline-flex items-start gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm leading-6 text-slate-600">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-900" />
                Some screenshots may be cropped or partially hidden to protect
                learner privacy.
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12, duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
              className="grid gap-4 sm:grid-cols-2"
            >
              {featuredStory && (
                <motion.div
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.18 }}
                  className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white p-4 shadow-[0_20px_50px_rgba(15,23,42,0.06)] sm:col-span-2"
                >
                  <div className="grid gap-4 sm:grid-cols-[0.78fr_1.22fr] sm:items-center">
                    <div className="overflow-hidden rounded-[1.35rem] border border-slate-200 bg-slate-50">
                      <Image
                        src="/images/proof/australia1.jpeg"
                        alt="Featured proof preview"
                        width={700}
                        height={520}
                        className="h-52 w-full object-contain"
                        priority
                      />
                    </div>

                    <div className="p-1">
                      <div className="inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                        Featured learner outcome
                      </div>
                      <h2 className="mt-4 text-2xl font-semibold tracking-tight text-slate-950">
                        {featuredStory.outcome} outcome in {featuredStory.location}
                      </h2>
                      <p className="mt-3 text-sm leading-7 text-slate-600">
                        A real placement proof supported by learner messages
                        and practical project-based training experience.
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}

              {stats.map((item, index) => {
                const Icon = item.icon;

                return (
                  <motion.div
                    key={item.label}
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 + index * 0.06 }}
                    className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-[0_20px_50px_rgba(15,23,42,0.06)]"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-900">
                      <Icon size={22} />
                    </div>
                    <p className="mt-7 text-3xl font-semibold tracking-tight text-slate-950">
                      {item.value}
                    </p>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      {item.label}
                    </p>
                  </motion.div>
                );
              })}
            </motion.div>
          </div>
        </div>
      </section>

      {featuredStory && (
        <section className="bg-white px-6 py-20 lg:py-24">
          <div className="mx-auto max-w-7xl">
            <SectionHeading
              eyebrow="Featured Outcome"
              title="A placement story that gives the page instant credibility"
              description="The strongest proof should appear early, with the outcome, program context, and real supporting screenshots presented cleanly."
            />

            <div className="mt-12 grid overflow-hidden rounded-[2.25rem] border border-slate-200 bg-slate-50 shadow-[0_24px_70px_rgba(15,23,42,0.07)] lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
              <div className="flex flex-col justify-center bg-blue-950 p-6 text-white md:p-8">
                {/* <div className="inline-flex rounded-full border border-white/10 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.22em] text-blue-100">
                  {featuredStory.source} proof
                </div> */}

                <h3 className="mt-7 text-3xl font-semibold tracking-tight md:text-5xl">
                  {featuredStory.role}
                </h3>

                <div className="mt-6 flex flex-wrap gap-3 text-sm text-blue-50">
                  <span className="rounded-full bg-white/10 px-4 py-2">
                    {featuredStory.location}
                  </span>
                  <span className="rounded-full bg-white/10 px-4 py-2">
                    {featuredStory.outcome}
                  </span>
                  <span className="rounded-full bg-white/10 px-4 py-2">
                    {featuredStory.course}
                  </span>
                </div>

                <blockquote className="mt-8 rounded-[1.5rem] border border-white/10 bg-white/10 p-5 text-base leading-8 text-blue-50">
                  “{featuredStory.summary}”
                </blockquote>

                <div className="mt-8 space-y-3 text-sm text-blue-50">
                  {[
                    "Project work helped the learner explain real implementation.",
                    "Interview confidence improved through practical understanding.",
                    "Outcome is supported by actual learner message screenshots.",
                  ].map((item) => (
                    <div key={item} className="flex gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-200" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 p-5 md:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] md:p-6 lg:p-8">
                <div className="min-w-0">
                  <div className="mb-3 flex items-center justify-between gap-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                      Primary proof
                    </p>
                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-900">
                      Placement
                    </span>
                  </div>

                  <div className="overflow-hidden rounded-[1.7rem] border border-slate-200 bg-white p-2 shadow-sm">
                    <Image
                      src="/images/proof/australia1.jpeg"
                      alt="Featured placement outcome proof screenshot"
                      width={1000}
                      height={1100}
                      className="h-auto w-full rounded-[1.35rem] object-contain"
                    />
                  </div>
                </div>

                <div className="grid gap-4">
                  {[
                    {
                      label: "Interview impact",
                      image: "/images/proof/australia4.jpeg",
                    },
                    {
                      label: "Confidence & support",
                      image: "/images/proof/australia5.jpeg",
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="min-w-0 rounded-[1.7rem] border border-slate-200 bg-white p-3 shadow-sm"
                    >
                      <p className="mb-3 px-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                        {item.label}
                      </p>
                      <div className="overflow-hidden rounded-[1.25rem] bg-slate-50">
                        <Image
                          src={item.image}
                          alt={`${item.label} proof screenshot`}
                          width={900}
                          height={640}
                          className="h-auto w-full object-contain"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="bg-[#f5f9ff] px-6 py-20 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <SectionHeading
            eyebrow="Learner Reviews"
            title="Feedback that explains the learning experience"
            description="These reviews work best as clean trust cards: clear learner name, program, source, and what improved for them."
          />

          <div className="mt-12 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {reviews.map((review, index) => (
              <motion.article
                key={review.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ delay: index * 0.05 }}
                className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-[0_20px_50px_rgba(15,23,42,0.05)]"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-950">
                      {review.name}
                    </h3>
                    <p className="mt-1 text-sm leading-6 text-slate-500">
                      {review.course}
                    </p>
                  </div>
                  <Quote className="h-7 w-7 text-blue-200" />
                </div>

                <div className="mt-5">
                  <StarRating count={review.rating} />
                </div>

                <p className="mt-5 text-sm leading-7 text-slate-600">
                  {review.feedback}
                </p>

                <div className="mt-6 flex flex-wrap gap-2">
                  <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-900">
                    {review.tag}
                  </span>
                  {review.source && (
                    <span className="rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-500">
                      {review.source}
                    </span>
                  )}
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white px-6 py-20 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <SectionHeading
            eyebrow="Proof Wall"
            title="Browse real screenshots, feedback, and learner outcomes"
            description="Filter the wall by proof type so visitors can quickly see placement messages, LinkedIn reviews, certifications, feedback, and project outcomes."
          />

          <div className="mt-10 flex flex-wrap justify-center gap-3">
            {filters.map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setActiveFilter(filter)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                  activeFilter === filter
                    ? "bg-blue-900 text-white shadow-[0_12px_28px_rgba(29,78,216,0.22)]"
                    : "border border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:text-blue-900"
                }`}
              >
                {filter}
              </button>
            ))}
          </div>

          <p className="mt-5 text-center text-sm font-medium text-slate-500">
            Showing {filteredProof.length}{" "}
            {activeFilter === "All" ? "proof items" : `${activeFilter} proofs`}
          </p>

          <motion.div layout className="mt-12 columns-1 gap-6 md:columns-2 xl:columns-3">
            {filteredProof.map((item) => (
              <motion.article
                layout
                key={item.id}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-6 break-inside-avoid rounded-[2rem] border border-slate-200 bg-slate-50 p-4"
              >
                <div className="overflow-hidden rounded-[1.5rem] border border-slate-200 bg-white">
                  <Image
                    src={item.image}
                    alt={item.title}
                    width={900}
                    height={1200}
                    className="h-auto w-full object-contain"
                  />
                </div>

                <div className="px-2 pb-2 pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-900">
                      {item.category}
                    </span>
                    <span className="rounded-full bg-white px-3 py-1 text-xs text-slate-500 ring-1 ring-slate-200">
                      {item.source}
                    </span>
                  </div>

                  <h3 className="mt-4 text-base font-semibold leading-6 text-slate-950">
                    {item.title}
                  </h3>
                  {item.person && (
                    <p className="mt-1 text-sm text-slate-500">{item.person}</p>
                  )}
                </div>
              </motion.article>
            ))}
          </motion.div>
        </div>
      </section>

      <section className="bg-[#f5f9ff] px-6 py-20 lg:py-24">
        <div className="mx-auto grid max-w-7xl gap-6 rounded-[2.25rem] bg-blue-950 p-6 text-white md:p-8 lg:grid-cols-[0.9fr_1.1fr] lg:p-10">
          <div className="flex flex-col justify-center">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-blue-100/80">
              Choose your next step
            </p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight md:text-5xl">
              Turn proof into your next decision.
            </h2>
            <p className="mt-5 text-base leading-8 text-blue-100/80">
              Whether you want to build your career or hire trained talent,
              the proof on this page should make the next conversation easier.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-[1.75rem] border border-white/10 bg-white/10 p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-blue-950">
                <GraduationCap size={22} />
              </div>
              <h3 className="mt-6 text-xl font-semibold">For learners</h3>
              <p className="mt-3 text-sm leading-7 text-blue-100/80">
                Join practical programs designed around projects, mentorship,
                and career-ready confidence.
              </p>
              <Link
                href="/programs"
                className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-blue-50"
              >
                Explore Programs
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="rounded-[1.75rem] border border-white/10 bg-white/10 p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-blue-950">
                <BriefcaseBusiness size={22} />
              </div>
              <h3 className="mt-6 text-xl font-semibold">For companies</h3>
              <p className="mt-3 text-sm leading-7 text-blue-100/80">
                Speak with us about trained talent, practical hiring support,
                and consulting-led capability.
              </p>
              <Link
                href="/contact?type=hiring"
                className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-blue-50"
              >
                Hire Talent
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
