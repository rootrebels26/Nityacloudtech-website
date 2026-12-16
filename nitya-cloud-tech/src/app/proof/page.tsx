"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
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
import Footer from "@/Components/Footer";
import { proofItems, reviews, successStories } from "./data/proofData";
import type { ProofItem } from "./data/proofData";

const ROTATING_PHRASES = [
  "practical confidence.",
  "production pipelines.",
  "verified career outcomes.",
  "real engineering portfolios.",
];

const stats = [
  { target: 500, suffix: "+", label: "Learners trained", icon: Users },
  { target: 20, suffix: "+", label: "Proof screenshots", icon: ImageIcon },
  { target: 4.9, decimals: 1, suffix: "/5", label: "Learner satisfaction", icon: Star },
  { text: "Real", label: "Placement outcomes", icon: Trophy },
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

function AnimatedSectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  const words = title.split(" ");
  return (
    <div className="mx-auto max-w-3xl text-center">
      <motion.p
        initial={{ opacity: 0, y: 8 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.35 }}
        className="text-xs font-semibold uppercase tracking-[0.14em] text-[#4F6DF5]"
      >
        {eyebrow}
      </motion.p>
      <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#202658] sm:text-4xl">
        {words.map((word, idx) => (
          <motion.span
            key={`${word}-${idx}`}
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.35, delay: idx * 0.04 }}
            className="mr-[0.26em] inline-block"
          >
            {word}
          </motion.span>
        ))}
      </h2>
      <motion.p
        initial={{ opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.4, delay: 0.15 }}
        className="mt-4 text-sm leading-relaxed text-[#4B5563] sm:text-base"
      >
        {description}
      </motion.p>
    </div>
  );
}

function StarRating({ count }: { count: number }) {
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: count }).map((_, i) => (
        <Star key={i} className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]" />
      ))}
    </div>
  );
}

export default function ProofPage() {
  const [activeFilter, setActiveFilter] =
    useState<(typeof filters)[number]>("All");
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [counts, setCounts] = useState<number[]>([0, 0, 0]);

  useEffect(() => {
    const timer = setInterval(() => {
      setPhraseIdx((prev) => (prev + 1) % ROTATING_PHRASES.length);
    }, 2800);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      const rafId = requestAnimationFrame(() => {
        setCounts([500, 20, 4.9]);
      });
      return () => cancelAnimationFrame(rafId);
    }

    const duration = 1400;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCounts([
        Math.round(500 * eased),
        Math.round(20 * eased),
        Number((4.9 * eased).toFixed(1)),
      ]);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const featuredStory =
    successStories.find((story) => story.featured) ?? successStories[0];

  const filteredProof = useMemo(() => {
    if (activeFilter === "All") return proofItems;
    return proofItems.filter((item) => item.category === activeFilter);
  }, [activeFilter]);

  const heroLeadWords = ["Real", "proof", "from", "learners", "who", "built"];

  return (
    <main className="overflow-hidden bg-white text-[#111827]">
      {/* Hero with Staggered & Rotating Typography Animation */}
      <section className="relative bg-white px-4 pb-14 pt-12 sm:px-6 lg:pb-20 lg:pt-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-[380px] w-[380px] rounded-full bg-[#EEF2FF] blur-3xl"
        />

        <div className="relative z-10 mx-auto max-w-7xl">
          <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
            <div>
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className="inline-flex items-center gap-2 rounded-full bg-[#EEF2FF] px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#4361EE]"
              >
                <BadgeCheck size={14} />
                Trust &amp; Verified Outcomes
              </motion.div>

              <h1 className="mt-5 text-3xl font-bold leading-[1.15] tracking-tight text-[#202658] sm:text-5xl">
                {heroLeadWords.map((word, idx) => (
                  <motion.span
                    key={`${word}-${idx}`}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, delay: idx * 0.05 }}
                    className="mr-[0.26em] inline-block"
                  >
                    {word}
                  </motion.span>
                ))}
                <span className="mt-1 block min-h-[1.25em] overflow-hidden text-[#4F6DF5]">
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={ROTATING_PHRASES[phraseIdx]}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -16 }}
                      transition={{ duration: 0.35 }}
                      className="inline-block"
                    >
                      {ROTATING_PHRASES[phraseIdx]}
                    </motion.span>
                  </AnimatePresence>
                </span>
              </h1>

              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.25 }}
                className="mt-5 max-w-2xl text-base leading-relaxed text-[#4B5563] sm:text-lg"
              >
                Explore learner reviews, LinkedIn appreciation, placement
                messages, certification milestones, and project outcomes from
                the Nitya CloudTech learning ecosystem.
              </motion.p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/programs"
                  className="y2k-btn-primary h-[48px] w-full justify-center px-7 text-sm sm:w-auto"
                >
                  Explore Programs
                  <ArrowRight size={16} />
                </Link>

                <Link
                  href="/contact?type=general"
                  className="y2k-btn-secondary h-[48px] w-full justify-center px-6 text-sm sm:w-auto"
                >
                  Contact Team
                </Link>
              </div>

              <div className="mt-7 inline-flex items-start gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-4 py-3 text-xs leading-5 text-[#4B5563] sm:text-sm">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#4361EE]" />
                <span>
                  Some screenshots may be cropped or partially blurred to
                  protect learner privacy.
                </span>
              </div>
            </div>

            {/* Right: Featured Outcome + Animated Stat Cards */}
            <div className="grid gap-4 sm:grid-cols-2">
              {featuredStory && (
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15, duration: 0.45 }}
                  className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 shadow-sm sm:col-span-2"
                >
                  <div className="grid gap-4 sm:grid-cols-[0.78fr_1.22fr] sm:items-center">
                    <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
                      <Image
                        src="/images/proof/australia1.webp"
                        alt="Featured proof preview"
                        width={700}
                        height={520}
                        className="h-48 w-full object-contain"
                        priority
                      />
                    </div>

                    <div className="p-1">
                      <span className="inline-flex rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#3B5BDB]">
                        Featured Learner Outcome
                      </span>
                      <h2 className="mt-3 text-xl font-bold tracking-tight text-[#202658] sm:text-2xl">
                        {featuredStory.outcome} outcome in{" "}
                        {featuredStory.location}
                      </h2>
                      <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                        A real placement proof supported by learner messages and
                        practical project-based training experience.
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}

              {stats.map((item, index) => {
                const Icon = item.icon;
                const val =
                  item.text ??
                  `${(counts[index] ?? 0).toFixed(item.decimals ?? 0)}${item.suffix ?? ""}`;
                return (
                  <motion.div
                    key={item.label}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 + index * 0.06 }}
                    className="y2k-card p-5"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4361EE]">
                      <Icon size={18} />
                    </div>
                    <p className="mt-5 text-2xl font-bold tabular-nums tracking-tight text-[#202658] sm:text-3xl">
                      {val}
                    </p>
                    <p className="mt-1 text-xs font-medium text-[#64748B] sm:text-sm">
                      {item.label}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Featured Story */}
      {featuredStory && (
        <section className="border-t border-[#E5E7EB] bg-[#F8FAFC] px-4 py-14 sm:px-6 lg:py-20">
          <div className="mx-auto max-w-7xl">
            <AnimatedSectionHeading
              eyebrow="Featured Outcome"
              title="A placement story backed by real proof"
              description="The outcome, program context, and supporting learner screenshots presented clearly."
            />

            <div className="mt-10 grid overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
              <div className="flex flex-col justify-center bg-gradient-to-br from-[#1A2156] to-[#283583] p-6 text-white sm:p-8">
                <span className="inline-block w-fit rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
                  Verified Placement
                </span>

                <h3 className="mt-4 text-2xl font-bold tracking-tight text-white sm:text-4xl">
                  {featuredStory.role}
                </h3>

                <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold">
                  <span className="rounded-full bg-white/15 px-3 py-1 text-white">
                    {featuredStory.location}
                  </span>
                  <span className="rounded-full bg-[#4361EE] px-3 py-1 text-white">
                    {featuredStory.outcome}
                  </span>
                  <span className="rounded-full bg-white/15 px-3 py-1 text-white">
                    {featuredStory.course}
                  </span>
                </div>

                <blockquote className="font-editorial mt-6 border-l-4 border-[#93C5FD] pl-4 text-xl italic leading-relaxed text-slate-100 sm:text-2xl">
                  &ldquo;{featuredStory.summary}&rdquo;
                </blockquote>

                <div className="mt-6 space-y-2.5 text-sm text-slate-200">
                  {[
                    "Project work helped the learner explain real implementation.",
                    "Interview confidence improved through practical understanding.",
                    "Outcome is supported by actual learner message screenshots.",
                  ].map((item) => (
                    <div key={item} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#8AB8FE]" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 p-5 md:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] md:p-6 lg:p-8">
                <div className="min-w-0">
                  <div className="mb-3 flex items-center justify-between gap-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                      Primary Proof
                    </p>
                    <span className="rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#3B5BDB]">
                      Placement
                    </span>
                  </div>

                  <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-2">
                    <Image
                      src="/images/proof/australia1.webp"
                      alt="Featured placement outcome proof screenshot"
                      width={1000}
                      height={1100}
                      className="h-auto w-full rounded-lg object-contain"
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
                      className="min-w-0 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3"
                    >
                      <p className="mb-2.5 px-1 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                        {item.label}
                      </p>
                      <div className="overflow-hidden rounded-lg bg-white">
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

      {/* Learner Reviews */}
      <section className="bg-white px-4 py-14 sm:px-6 lg:py-20">
        <div className="mx-auto max-w-7xl">
          <AnimatedSectionHeading
            eyebrow="Learner Reviews"
            title="Feedback that explains the learning experience"
            description="Clear learner name, program, source, and what improved for them."
          />

          <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {reviews.map((review, index) => (
              <motion.article
                key={review.id}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.05 }}
                className="y2k-card flex flex-col justify-between p-6"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-[#202658]">
                        {review.name}
                      </h3>
                      <p className="mt-0.5 text-xs font-medium text-[#64748B]">
                        {review.course}
                      </p>
                    </div>
                    <Quote className="h-6 w-6 shrink-0 text-[#C7D2FE]" />
                  </div>

                  <div className="mt-4">
                    <StarRating count={review.rating} />
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-[#4B5563]">
                    {review.feedback}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap gap-2">
                  <span className="rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#3B5BDB]">
                    {review.tag}
                  </span>
                  {review.source && (
                    <span className="rounded-full border border-[#E5E7EB] px-3 py-1 text-xs font-medium text-[#64748B]">
                      {review.source}
                    </span>
                  )}
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      {/* Proof Wall */}
      <section className="border-t border-[#E5E7EB] bg-[#F8FAFC] px-4 py-14 sm:px-6 lg:py-20">
        <div className="mx-auto max-w-7xl">
          <AnimatedSectionHeading
            eyebrow="Proof Wall"
            title="Browse real screenshots, feedback, and outcomes"
            description="Filter by proof category to inspect placement messages, LinkedIn reviews, certifications, and project outcomes."
          />

          <div className="mt-8 flex flex-wrap justify-center gap-2.5">
            {filters.map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setActiveFilter(filter)}
                className={`rounded-full border px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                  activeFilter === filter
                    ? "border-[#202658] bg-[#202658] text-white shadow-sm"
                    : "border-[#E5E7EB] bg-white text-[#4B5563] hover:border-[#CBD5E1] hover:text-[#202658]"
                }`}
              >
                {filter}
              </button>
            ))}
          </div>

          <p className="mt-4 text-center text-xs font-medium text-[#64748B] sm:text-sm">
            Showing {filteredProof.length}{" "}
            {activeFilter === "All" ? "proof items" : `${activeFilter} proofs`}
          </p>

          <motion.div
            layout
            className="mt-10 columns-1 gap-5 md:columns-2 xl:columns-3"
          >
            {filteredProof.map((item) => (
              <motion.article
                layout
                key={item.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-5 break-inside-avoid rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm"
              >
                <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#F8FAFC]">
                  <Image
                    src={item.image}
                    alt={item.title}
                    width={900}
                    height={1200}
                    className="h-auto w-full object-contain"
                  />
                </div>

                <div className="px-1 pb-1 pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#3B5BDB]">
                      {item.category}
                    </span>
                    <span className="rounded-full bg-[#F8FAFC] px-3 py-1 text-xs text-[#64748B] ring-1 ring-[#E5E7EB]">
                      {item.source}
                    </span>
                  </div>

                  <h3 className="mt-3 text-base font-bold leading-snug text-[#202658]">
                    {item.title}
                  </h3>
                  {item.person && (
                    <p className="mt-1 text-xs font-medium text-[#64748B]">
                      {item.person}
                    </p>
                  )}
                </div>
              </motion.article>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Bottom Conversion Banner */}
      <section className="bg-white px-4 py-14 sm:px-6 lg:py-20">
        <div className="mx-auto grid max-w-7xl gap-8 rounded-3xl bg-gradient-to-br from-[#0B102E] via-[#172259] to-[#243B94] p-7 text-white shadow-xl sm:p-10 lg:grid-cols-[0.9fr_1.1fr] lg:p-12">
          <div className="flex flex-col justify-center">
            <span className="inline-block w-fit rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
              Choose Your Next Step
            </span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Turn proof into your next decision.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-200 sm:text-base">
              Whether you want to build your career or hire trained talent, the
              outcomes on this page show what structured execution delivers.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl bg-white p-6 text-[#111827] shadow-md">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4361EE]">
                <GraduationCap size={20} />
              </div>
              <h3 className="mt-5 text-lg font-bold text-[#202658]">
                For Learners
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                Join practical programs designed around projects, mentorship,
                and career-ready confidence.
              </p>
              <Link
                href="/programs"
                className="y2k-btn-primary mt-5 w-full justify-center text-sm"
              >
                Explore Programs
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="rounded-2xl bg-white p-6 text-[#111827] shadow-md">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4361EE]">
                <BriefcaseBusiness size={20} />
              </div>
              <h3 className="mt-5 text-lg font-bold text-[#202658]">
                For Companies
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                Speak with us about trained talent, practical hiring support,
                and consulting-led capability.
              </p>
              <Link
                href="/contact?type=hiring"
                className="y2k-btn-secondary mt-5 w-full justify-center text-sm"
              >
                Hire Talent
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
