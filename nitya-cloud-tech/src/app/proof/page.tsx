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
    <main className="overflow-hidden bg-[#FAF8FF] text-[#111111] y2k-artboard-grid">
      <section className="relative px-6 pt-16 pb-16 lg:pt-20">
        <div className="relative z-10 mx-auto max-w-7xl">
          <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,0.94fr)_minmax(0,1.06fr)]">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="font-y2k-mono inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#111111] bg-[#7CFF00] px-4 py-1.5 text-xs font-bold uppercase tracking-[0.2em] text-[#111111]">
                <BadgeCheck size={14} />
                Trust &amp; Outcomes
              </div>

              <h1 className="font-jakarta mt-6 max-w-3xl text-5xl font-extrabold leading-[1.02] tracking-tight text-[#111111] md:text-6xl">
                Real proof from learners who built practical confidence.
              </h1>

              <p className="mt-6 max-w-2xl text-base leading-8 text-[#4A4A5A] md:text-lg">
                Explore learner reviews, LinkedIn appreciation, placement
                messages, certification milestones, and project outcomes from
                the Nitya CloudTech learning ecosystem.
              </p>

              <div className="mt-9 flex flex-col gap-4 sm:flex-row">
                <Link
                  href="/programs"
                  className="y2k-btn-accent group inline-flex items-center justify-center gap-2 px-7 py-3.5 text-sm"
                >
                  Explore Programs
                  <ArrowRight
                    size={16}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </Link>

                <Link
                  href="/contact?type=general"
                  className="y2k-btn-secondary inline-flex items-center justify-center px-7 py-3.5 text-sm"
                >
                  Contact Team
                </Link>
              </div>

              <div className="mt-8 inline-flex items-start gap-2 rounded-xl border-[1.5px] border-[#111111] bg-white px-4 py-3 text-sm leading-6 text-[#4A4A5A]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#6D28D9]" />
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
                        src="/images/proof/australia1.webp"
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

            <div className="mt-12 grid overflow-hidden rounded-2xl border-2 border-[#111111] bg-white shadow-[6px_6px_0_#C9B3FF] lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
              <div className="flex flex-col justify-center border-b-2 border-[#111111] bg-[#F3ECFF] p-6 text-[#111111] lg:border-b-0 lg:border-r-2 md:p-8">
                {/* <div className="inline-flex rounded-full border border-[#111111] bg-white px-4 py-2 text-xs font-semibold uppercase tracking-[0.22em]">
                  {featuredStory.source} proof
                </div> */}

                <h3 className="font-jakarta mt-4 text-3xl font-extrabold tracking-tight text-[#111111] md:text-5xl">
                  {featuredStory.role}
                </h3>

                <div className="mt-6 flex flex-wrap gap-2 text-xs font-bold text-[#111111]">
                  <span className="rounded-full border border-[#111111] bg-white px-3.5 py-1.5">
                    {featuredStory.location}
                  </span>
                  <span className="rounded-full border border-[#111111] bg-[#7CFF00] px-3.5 py-1.5">
                    {featuredStory.outcome}
                  </span>
                  <span className="rounded-full border border-[#111111] bg-white px-3.5 py-1.5">
                    {featuredStory.course}
                  </span>
                </div>

                <blockquote className="mt-8 rounded-xl border-[1.5px] border-[#111111] bg-white p-5 text-base leading-8 text-[#111111]">
                  “{featuredStory.summary}”
                </blockquote>

                <div className="mt-8 space-y-3 text-sm font-medium text-[#111111]">
                  {[
                    "Project work helped the learner explain real implementation.",
                    "Interview confidence improved through practical understanding.",
                    "Outcome is supported by actual learner message screenshots.",
                  ].map((item) => (
                    <div key={item} className="flex gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#6D28D9]" />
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
                      src="/images/proof/australia1.webp"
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
                      image: "/images/proof/australia4.webp",
                    },
                    {
                      label: "Confidence & support",
                      image: "/images/proof/australia5.webp",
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

      <section className="border-t-2 border-[#111111] bg-[#FAF8FF] px-6 py-16 lg:py-20">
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
                className="y2k-card p-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-jakarta text-lg font-extrabold text-[#111111]">
                      {review.name}
                    </h3>
                    <p className="mt-1 text-sm leading-6 text-[#4A4A5A]">
                      {review.course}
                    </p>
                  </div>
                  <Quote className="h-7 w-7 text-[#C9B3FF]" />
                </div>

                <div className="mt-5">
                  <StarRating count={review.rating} />
                </div>

                <p className="mt-5 text-sm leading-7 text-[#4A4A5A]">
                  {review.feedback}
                </p>

                <div className="mt-6 flex flex-wrap gap-2">
                  <span className="rounded-full border border-[#111111] bg-[#7CFF00] px-3 py-1 text-xs font-bold text-[#111111]">
                    {review.tag}
                  </span>
                  {review.source && (
                    <span className="rounded-full border border-[#111111]/30 px-3 py-1 text-xs font-medium text-[#4A4A5A]">
                      {review.source}
                    </span>
                  )}
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t-2 border-[#111111] bg-white px-6 py-16 lg:py-20">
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
                className={`rounded-full border-[1.5px] border-[#111111] px-4 py-2 text-sm font-bold transition ${
                  activeFilter === filter
                    ? "bg-[#7CFF00] text-[#111111] shadow-[3px_3px_0_#111111]"
                    : "bg-white text-[#4A4A5A] hover:bg-[#F3ECFF] hover:text-[#111111]"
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

      <section className="border-t-2 border-[#111111] bg-[#FAF8FF] px-6 py-16 lg:py-20">
        <div className="mx-auto grid max-w-7xl gap-6 rounded-2xl border-2 border-[#111111] bg-[#111111] p-6 text-white shadow-[8px_8px_0_#C9B3FF] md:p-8 lg:grid-cols-[0.9fr_1.1fr] lg:p-10">
          <div className="flex flex-col justify-center">
            <p className="font-y2k-mono inline-block w-fit rounded-full bg-[#7CFF00] px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] text-[#111111]">
              Choose your next step
            </p>
            <h2 className="font-jakarta mt-4 text-3xl font-extrabold tracking-tight text-white md:text-5xl">
              Turn proof into your next decision.
            </h2>
            <p className="mt-4 text-base leading-8 text-white/80">
              Whether you want to build your career or hire trained talent,
              the proof on this page should make the next conversation easier.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-white/20 bg-white p-6 text-[#111111]">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#111111] bg-[#F3ECFF] text-[#111111]">
                <GraduationCap size={22} />
              </div>
              <h3 className="font-jakarta mt-6 text-xl font-extrabold">For learners</h3>
              <p className="mt-3 text-sm leading-7 text-[#4A4A5A]">
                Join practical programs designed around projects, mentorship,
                and career-ready confidence.
              </p>
              <Link
                href="/programs"
                className="y2k-btn-accent mt-6 inline-flex items-center gap-2 px-5 py-3 text-sm"
              >
                Explore Programs
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="rounded-xl border border-white/20 bg-white p-6 text-[#111111]">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#111111] bg-[#7CFF00] text-[#111111]">
                <BriefcaseBusiness size={22} />
              </div>
              <h3 className="font-jakarta mt-6 text-xl font-extrabold">For companies</h3>
              <p className="mt-3 text-sm leading-7 text-[#4A4A5A]">
                Speak with us about trained talent, practical hiring support,
                and consulting-led capability.
              </p>
              <Link
                href="/contact?type=hiring"
                className="y2k-btn-secondary mt-6 inline-flex items-center gap-2 px-5 py-3 text-sm"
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
