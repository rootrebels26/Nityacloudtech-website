"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  CheckCircle2,
  GraduationCap,
  Lightbulb,
  Linkedin,
  Network,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import Footer from "@/Components/Footer";

const HERO_PHRASES = [
  "real technology work.",
  "production data engineering.",
  "cloud & AI delivery.",
  "project-ready careers.",
];

const HERO_LEAD_WORDS = ["We", "build", "the", "bridge", "between", "learning", "and"];

const timeline = [
  {
    year: "01",
    title: "Training foundation",
    desc: "Started with practical learning experiences built around clarity, mentorship, and hands-on technology skills.",
  },
  {
    year: "02",
    title: "Project-first learning",
    desc: "Moved beyond lectures into dashboards, workflows, datasets, cloud tools, and implementation-oriented exercises.",
  },
  {
    year: "03",
    title: "Consulting mindset",
    desc: "Connected learning with real business needs across reporting, data, cloud, automation, and AI use cases.",
  },
  {
    year: "04",
    title: "Talent ecosystem",
    desc: "Built a bridge between trained learners and companies looking for practical, role-aligned capability.",
  },
];

const architecture = [
  {
    lane: "Learners",
    icon: GraduationCap,
    steps: ["Skill discovery", "Training lab", "Project studio", "Career readiness"],
  },
  {
    lane: "Businesses",
    icon: BriefcaseBusiness,
    steps: ["Problem discovery", "Solution design", "Implementation", "Talent support"],
  },
];

const principles = [
  {
    title: "Practical over theoretical",
    desc: "Concepts matter most when learners can apply them in real workflows.",
  },
  {
    title: "Mentorship over content dumping",
    desc: "People need guidance, review, and confidence, not just recorded material.",
  },
  {
    title: "Outcomes over vanity metrics",
    desc: "We care about project confidence, clearer interviews, and business usefulness.",
  },
  {
    title: "Business context over isolated skills",
    desc: "Training and consulting both improve when they are tied to actual business problems.",
  },
];

const team = [
  {
    name: "Aditya Chandak",
    role: "Founder & Lead Mentor",
    image: "/team_members/aditya-chandak.webp",
    desc: "Leads the learning and consulting direction across Microsoft Fabric, Power BI, data engineering, cloud, and practical project delivery.",
    tags: ["Microsoft Fabric", "Power BI", "Data Engineering"],
    linkedin: "https://www.linkedin.com/in/aditya-chandak-24692825/",
  },
  {
    name: "Akash Chandak",
    role: "Tech Lead & Solution Architect",
    image: "/team_members/akash-chandak.webp",
    desc: "Drives technical execution, solution architecture, development workflows, and implementation across modern cloud and software projects.",
    tags: ["Tech Leadership", "Architecture", "Development"],
    linkedin: "https://www.linkedin.com/in/akash-maheshwari-447860193/",
  },
];

const proofPoints = [
  "500+ learners trained",
  "Real project-based learning",
  "LinkedIn and WhatsApp proof",
  "Training, consulting, and talent support",
];

const founderFocus = [
  {
    title: "Practical explanation",
    desc: "Complex tools are broken into clear workflows learners can actually use.",
  },
  {
    title: "Project confidence",
    desc: "Training is connected to dashboards, pipelines, datasets, and interview-ready stories.",
  },
  {
    title: "Business relevance",
    desc: "Every learning path is shaped around how technology is used in real organizations.",
  },
  {
    title: "Mentored execution",
    desc: "Learners get direction, review, and support while moving from concept to output.",
  },
];

function SectionIntro({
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
        transition={{ duration: 0.4, delay: 0.14 }}
        className="mt-4 text-sm leading-relaxed text-[#4B5563] sm:text-base"
      >
        {description}
      </motion.p>
    </div>
  );
}

export default function AboutPage() {
  const [phraseIdx, setPhraseIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setPhraseIdx((prev) => (prev + 1) % HERO_PHRASES.length);
    }, 2800);
    return () => clearInterval(timer);
  }, []);

  return (
    <main className="overflow-hidden bg-white text-[#111827]">
      {/* Hero with Typography Animation */}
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
                About Nitya CloudTech
              </motion.div>

              <h1 className="mt-5 text-3xl font-bold leading-[1.15] tracking-tight text-[#202658] sm:text-5xl">
                {HERO_LEAD_WORDS.map((word, idx) => (
                  <motion.span
                    key={`${word}-${idx}`}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, delay: idx * 0.04 }}
                    className="mr-[0.26em] inline-block"
                  >
                    {word}
                  </motion.span>
                ))}
                <span className="mt-1 block min-h-[1.25em] overflow-hidden text-[#4F6DF5]">
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={HERO_PHRASES[phraseIdx]}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -14 }}
                      transition={{ duration: 0.35 }}
                      className="inline-block"
                    >
                      {HERO_PHRASES[phraseIdx]}
                    </motion.span>
                  </AnimatePresence>
                </span>
              </h1>

              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.2 }}
                className="mt-5 max-w-2xl text-base leading-relaxed text-[#4B5563] sm:text-lg"
              >
                Nitya CloudTech exists to help learners gain practical
                confidence and help businesses access clearer technology
                capability through training, consulting, project execution, and
                talent support.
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
                  Start a Conversation
                </Link>
              </div>
            </div>

            {/* Right: 3-Pillar Ecosystem Card */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12, duration: 0.5 }}
              className="rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-5 shadow-sm sm:p-6"
            >
              <div className="grid gap-4 sm:grid-cols-3">
                {[
                  { label: "Training", icon: GraduationCap },
                  { label: "Consulting", icon: Lightbulb },
                  { label: "Talent", icon: UsersRound },
                ].map((item, index) => {
                  const Icon = item.icon;
                  return (
                    <motion.div
                      key={item.label}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.2 + index * 0.08 }}
                      className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-sm"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4361EE]">
                        <Icon size={20} />
                      </div>
                      <p className="mt-4 text-base font-bold text-[#202658]">
                        {item.label}
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#4B5563]">
                        A connected lane in one practical capability system.
                      </p>
                    </motion.div>
                  );
                })}
              </div>

              <div className="mt-4 rounded-xl bg-gradient-to-br from-[#1A2156] to-[#283583] p-5 text-white shadow-md">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-[#93C5FD]">
                    <Network size={20} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">
                      The Nitya CloudTech Bridge
                    </p>
                    <p className="mt-0.5 text-xs text-slate-200">
                      Learn practical skills, build real projects, and apply
                      them directly in enterprise delivery.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Evolution Timeline */}
      <section className="border-t border-[#E5E7EB] bg-[#F8FAFC] px-4 py-14 sm:px-6 lg:py-20">
        <div className="mx-auto max-w-7xl">
          <SectionIntro
            eyebrow="Our Evolution"
            title="Built step by step around practical outcomes"
            description="Every stage of Nitya CloudTech grew from a simple observation: learners need real implementation experience, and teams need talent that can contribute."
          />

          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {timeline.map((item, idx) => (
              <motion.div
                key={item.year}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.06 }}
                className="y2k-card p-6"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#EEF2FF] text-xs font-bold text-[#4361EE]">
                  {item.year}
                </span>
                <h3 className="mt-4 text-lg font-bold text-[#202658]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                  {item.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Dual Ecosystem Architecture */}
      <section className="bg-white px-4 py-14 sm:px-6 lg:py-20">
        <div className="mx-auto max-w-7xl">
          <SectionIntro
            eyebrow="Connected Ecosystem"
            title="Serving both learners and engineering teams"
            description="Training informs consulting execution, and real enterprise projects keep our curriculum grounded in current industry standards."
          />

          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            {architecture.map((block) => {
              const Icon = block.icon;
              return (
                <div
                  key={block.lane}
                  className="rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-6 sm:p-8"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#202658] text-white">
                      <Icon size={20} />
                    </div>
                    <h3 className="text-xl font-bold text-[#202658]">
                      For {block.lane}
                    </h3>
                  </div>

                  <div className="mt-6 grid grid-cols-2 gap-3">
                    {block.steps.map((step, sIdx) => (
                      <div
                        key={step}
                        className="rounded-xl border border-[#E5E7EB] bg-white p-4"
                      >
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#4F6DF5]">
                          0{sIdx + 1}
                        </span>
                        <p className="mt-1 text-sm font-bold text-[#202658]">
                          {step}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Core Principles & Leadership */}
      <section className="border-t border-[#E5E7EB] bg-[#F8FAFC] px-4 py-14 sm:px-6 lg:py-20">
        <div className="mx-auto max-w-7xl">
          <SectionIntro
            eyebrow="Leadership & Principles"
            title="Guided by practicing cloud & data builders"
            description="Our mentors combine live cohort teaching with real consulting delivery across data engineering, BI, and cloud architectures."
          />

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {team.map((member, idx) => (
              <motion.article
                key={member.name}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.08 }}
                className="y2k-card flex flex-col gap-5 p-6 sm:flex-row sm:items-start"
              >
                <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] shadow-sm">
                  <Image
                    src={member.image}
                    alt={`${member.name} — ${member.role}`}
                    fill
                    sizes="112px"
                    className="object-cover object-top"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xl font-bold text-[#202658]">
                        {member.name}
                      </h3>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#4361EE]">
                        {member.role}
                      </p>
                    </div>
                    <a
                      href={member.linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${member.name} LinkedIn`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] text-[#202658] transition hover:border-[#4361EE] hover:bg-[#EEF2FF] hover:text-[#4361EE]"
                    >
                      <Linkedin className="h-4 w-4" />
                    </a>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-[#4B5563]">
                    {member.desc}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {member.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#3B5BDB]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </motion.article>
            ))}
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {principles.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm"
              >
                <h4 className="text-base font-bold text-[#202658]">
                  {item.title}
                </h4>
                <p className="mt-2 text-xs leading-relaxed text-[#4B5563] sm:text-sm">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Teaching Focus & Proof */}
      <section className="bg-white px-4 py-14 sm:px-6 lg:py-20">
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="rounded-2xl bg-gradient-to-br from-[#1A2156] to-[#283583] p-7 text-white shadow-lg sm:p-9">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
              <ShieldCheck size={15} />
              Verified Signals
            </div>
            <h2 className="mt-4 text-2xl font-bold text-white sm:text-3xl">
              Grounded in real delivery and learner proof.
            </h2>
            <ul className="mt-6 space-y-3">
              {proofPoints.map((pt) => (
                <li
                  key={pt}
                  className="flex items-center gap-2.5 text-sm text-slate-100"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#8AB8FE]" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/proof"
              className="mt-7 inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-[#202658] transition hover:bg-[#EEF2FF]"
            >
              View Learner Proof
              <ArrowRight size={15} />
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {founderFocus.map((item) => (
              <div key={item.title} className="y2k-card p-6">
                <h3 className="text-lg font-bold text-[#202658]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom Conversion Banner */}
      <section className="bg-white px-4 pb-16 pt-4 sm:px-6 lg:pb-20">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 rounded-3xl bg-gradient-to-br from-[#0B102E] via-[#172259] to-[#243B94] p-7 text-white shadow-xl sm:p-10 lg:flex-row lg:items-center">
          <div className="max-w-xl">
            <span className="inline-block rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
              Connect With Us
            </span>
            <h2 className="mt-3 text-2xl font-bold text-white sm:text-3xl">
              Ready to learn, build, or hire with Nitya CloudTech?
            </h2>
            <p className="mt-2 text-sm text-slate-200 sm:text-base">
              Explore upcoming cohorts or talk directly with our team about
              training, consulting, and hiring.
            </p>
          </div>

          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Link
              href="/programs/live"
              className="inline-flex h-[48px] w-full items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-[#202658] shadow-md transition hover:bg-[#EEF2FF] sm:w-auto"
            >
              Explore Live Programs
              <ArrowRight size={15} />
            </Link>
            <Link
              href="/contact"
              className="inline-flex h-[48px] w-full items-center justify-center rounded-full border border-white/30 px-6 text-sm font-semibold text-white transition hover:bg-white/10 sm:w-auto"
            >
              Contact Team
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
