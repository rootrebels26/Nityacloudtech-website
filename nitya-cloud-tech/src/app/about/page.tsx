"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowDown,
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
    role: "CEO & Lead Mentor",
    image: "/team_members/aditya-chandak.webp",
    desc: "Leads the learning and consulting direction across Microsoft Fabric, Power BI, data engineering, cloud, and practical project delivery.",
    tags: ["Microsoft Fabric", "Power BI", "Data Engineering"],
    linkedin:"https://www.linkedin.com/in/aditya-chandak-24692825/",
  },
  {
    name: " Divya Maheshwari",
    role: "Marketing Head",
    image: "/team_members/divya-maheshwari.webp",
    desc: "Leads branding, outreach, partnerships, and growth initiatives while strengthening the company’s digital presence and marketing strategy.",
    tags: ["Marketing", "Brand Strategy", "Growth"],
    linkedin:"https://www.linkedin.com/in/divya-maheshwari-hr-at-nitya-cloudtech-8650231b9/",
  },
  {
    name: "Akash Chandak",
    role: "Tech Lead",
    image: "/team_members/akash-chandak.webp",
    desc: "Drives technical execution, solution architecture, development workflows, and implementation across modern cloud and software projects.",
    tags: ["Tech Leadership", "Architecture", "Development"],
    linkedin: "https://www.linkedin.com/in/akash-maheshwari-447860193/",
  },
];

const proof = [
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

export default function AboutPage() {
  return (
    <main className="overflow-hidden bg-[#f5f9ff] text-slate-950">
      <section className="relative px-6 pt-20 pb-16 lg:pt-24">
        <div className="pointer-events-none absolute left-0 top-24 h-72 w-24 rounded-r-full bg-blue-100/70" />
        <div className="pointer-events-none absolute right-0 bottom-14 h-80 w-28 rounded-l-full bg-blue-100/70" />

        <div className="relative z-10 mx-auto max-w-7xl">
          <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white px-4 py-2 text-xs font-semibold uppercase tracking-[0.22em] text-blue-700 shadow-sm">
                <BadgeCheck size={14} />
                About Nitya CloudTech
              </div>

              <h1 className="mt-7 text-4xl font-semibold leading-tight tracking-tight text-slate-700 md:text-4xl">
                We build the bridge between learning and real technology work.
              </h1>

              <p className="mt-7 max-w-2xl text-base leading-8 text-slate-600 md:text-lg">
                Nitya CloudTech exists to help learners gain practical
                confidence and help businesses access clearer technology
                capability through training, consulting, project execution, and
                talent support.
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
                  Start a Conversation
                </Link>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12, duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-[2.25rem] border border-slate-200 bg-white p-4 shadow-[0_24px_70px_rgba(15,23,42,0.07)]"
            >
              <div className="relative overflow-hidden rounded-[1.8rem] bg-blue-950 p-6 text-white md:p-8">
                <div className="absolute left-8 right-8 top-1/2 hidden h-px bg-white/15 md:block" />
                <div className="grid gap-4 md:grid-cols-3">
                  {[
                    { label: "Training", icon: GraduationCap },
                    { label: "Consulting", icon: Lightbulb },
                    { label: "Talent", icon: UsersRound },
                  ].map((item, index) => {
                    const Icon = item.icon;

                    return (
                      <motion.div
                        key={item.label}
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.24 + index * 0.08 }}
                        className="relative rounded-[1.5rem] border border-white/10 bg-white/10 p-5 backdrop-blur"
                      >
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-blue-950">
                          <Icon size={22} />
                        </div>
                        <p className="mt-8 text-xl font-semibold">
                          {item.label}
                        </p>
                        <p className="mt-2 text-sm leading-6 text-blue-100/80">
                          A connected lane in one practical capability system.
                        </p>
                      </motion.div>
                    );
                  })}
                </div>

                <div className="mt-5 rounded-[1.5rem] bg-white p-5 text-slate-950">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-900">
                      <Network size={20} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">
                        The Nitya CloudTech bridge
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Learn practical skills, build real projects, apply them
                        in career and business settings.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
          className="absolute bottom-5 left-1/2 hidden -translate-x-1/2 items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-slate-400 lg:flex"
        >
          Scroll
          <motion.span
            animate={{ y: [0, 5, 0] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
          >
            <ArrowDown size={14} />
          </motion.span>
        </motion.div>
      </section>

      <section className="bg-white px-6 py-20 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <SectionIntro
            eyebrow="Company Journey"
            title="A story shaped by practical learning and business outcomes"
            description="The company has grown around one belief: technology education becomes more valuable when it connects to projects, business problems, and career readiness."
          />

          <div className="mt-14 grid gap-4 lg:grid-cols-4">
            {timeline.map((item, index) => (
              <motion.article
                key={item.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ delay: index * 0.06 }}
                className="relative rounded-[2rem] border border-slate-200 bg-slate-50 p-6"
              >
                <span className="text-xs font-semibold uppercase tracking-[0.24em] text-blue-700">
                  {item.year}
                </span>
                <h3 className="mt-8 text-xl font-semibold tracking-tight text-slate-950">
                  {item.title}
                </h3>
                <p className="mt-4 text-sm leading-7 text-slate-600">
                  {item.desc}
                </p>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#f5f9ff] px-6 py-20 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <SectionIntro
            eyebrow="Operating Architecture"
            title="How our ecosystem connects learners and businesses"
            description="This is the operating map behind Nitya CloudTech: one side develops capability, the other side applies capability through consulting, hiring, and implementation."
          />

          <div className="mt-14 rounded-[2.25rem] border border-slate-200 bg-white p-5 shadow-[0_24px_70px_rgba(15,23,42,0.06)] md:p-7">
            <div className="grid gap-6 lg:grid-cols-2">
              {architecture.map((lane, laneIndex) => {
                const Icon = lane.icon;

                return (
                  <motion.div
                    key={lane.lane}
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ delay: laneIndex * 0.1 }}
                    className="rounded-[1.8rem] bg-slate-50 p-5"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-900 text-white">
                        <Icon size={22} />
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-700">
                          Lane
                        </p>
                        <h3 className="text-2xl font-semibold text-slate-950">
                          {lane.lane}
                        </h3>
                      </div>
                    </div>

                    <div className="relative mt-8 grid gap-4">
                      <div className="absolute bottom-6 left-5 top-6 w-px bg-slate-200" />
                      {lane.steps.map((step, index) => (
                        <div key={step} className="relative flex gap-4">
                          <div className="z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-sm font-semibold text-blue-900 ring-1 ring-slate-200">
                            {index + 1}
                          </div>
                          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700">
                            {step}
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white px-6 py-20 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:items-stretch">
            <motion.div
              initial={{ opacity: 0, x: -26 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.22 }}
              transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
              className="relative overflow-hidden rounded-[2.25rem] border border-slate-200 bg-slate-50 p-4 shadow-[0_24px_70px_rgba(15,23,42,0.06)]"
            >
              <div className="relative min-h-[520px] overflow-hidden rounded-[1.8rem] bg-blue-50">
                <Image
                  src="/team_members/aditya-chandak.webp"
                  alt="Aditya Chandak"
                  fill
                  sizes="(min-width: 1024px) 42vw, 100vw"
                  className="object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent p-5">
                  <div className="rounded-[1.5rem] border border-white/15 bg-white/10 p-5 text-white backdrop-blur">
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-100">
                      Founder & Lead Mentor
                    </p>
                    <h3 className="mt-2 text-2xl font-semibold">
                      Aditya Chandak
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-slate-200">
                      Building practical learning systems around data, cloud,
                      analytics, and real project confidence.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>

           <motion.div
  initial={{ opacity: 0, x: 26 }}
  whileInView={{ opacity: 1, x: 0 }}
  viewport={{ once: true, amount: 0.22 }}
  transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
  className="rounded-[2rem] border border-slate-200 bg-[#f5f9ff] p-4 md:p-5"
>
  <div className="rounded-[1.7rem] bg-white p-5 md:p-6">
    {/* Top */}
    <div className="flex items-center justify-between gap-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-blue-900">
        Founder Story
      </p>

      <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1.5 text-[11px] font-semibold text-blue-900">
        <ShieldCheck size={13} />
        Practical-first
      </span>
    </div>

    {/* Heading */}
    <h2 className="mt-4 text-2xl font-semibold leading-tight tracking-tight text-slate-950 md:text-3xl">
      Practical learning should create real confidence.
    </h2>

    {/* Description */}
    <p className="mt-4 text-sm leading-7 text-slate-600">
      Nitya CloudTech focuses on practical implementation, guided learning,
      and helping learners confidently explain and build real solutions.
    </p>

    {/* Quote */}
    <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-4">
      <p className="text-sm leading-7 text-slate-700">
        “Technology learning becomes valuable when people can apply it
        confidently in real work.”
      </p>
    </div>

    {/* Skills */}
    <div className="mt-5 flex flex-wrap gap-2">
      {[
        "Microsoft Fabric",
        "Power BI",
        "Data Engineering",
        "Cloud & AI",
      ].map((tag) => (
        <div
          key={tag}
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
        >
          <CheckCircle2 className="h-3.5 w-3.5 text-blue-900" />
          {tag}
        </div>
      ))}
    </div>
  </div>

  {/* Leadership Focus */}
  <div className="mt-4">
    <div className="mb-3 flex items-center justify-between px-1">
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">
        Leadership Focus
      </p>

      <p className="hidden text-[11px] text-slate-400 sm:block">
        Scroll →
      </p>
    </div>

    <div className="flex snap-x gap-3 overflow-x-auto overflow-y-hidden pb-1 scrollbar-hide">
      {founderFocus.map((item, index) => (
        <motion.div
          key={item.title}
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: index * 0.05 }}
          whileHover={{ y: -3 }}
          className="min-w-[220px] snap-start rounded-[1.3rem] border border-slate-200 bg-white p-4 shadow-[0_10px_30px_rgba(15,23,42,0.04)]"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-900 text-xs font-semibold text-white">
            {index + 1}
          </div>

          <h3 className="mt-4 text-base font-semibold text-slate-900">
            {item.title}
          </h3>

          <p className="mt-2 text-sm leading-6 text-slate-600">
            {item.desc}
          </p>
        </motion.div>
      ))}
    </div>
  </div>
</motion.div>
          </div>
        </div>
      </section>

     <section className="bg-[#f5f9ff] px-6 py-24">
  <div className="mx-auto max-w-7xl text-center text-blue-900">
    <SectionIntro
      eyebrow="People Behind The Work"
      title="A focused team driving innovation, learning, and execution."
      description="Meet the professionals behind our training programs, consulting solutions, and technology initiatives."
    />

    <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {team.map((member, index) => (
        <motion.div
          key={member.name}
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: index * 0.08 }}
          className="group relative rounded-[2rem] border border-blue-100 bg-white px-6 pb-7 pt-16 shadow-[0_10px_40px_rgba(37,99,235,0.06)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_60px_rgba(37,99,235,0.12)]"
        >
          {/* Profile Image */}
          <div className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2">
            <div className="relative h-24 w-24 overflow-hidden rounded-full border-4 border-white ring-4 ring-blue-100">
              <Image
                src={member.image}
                alt={member.name}
                fill
                className="object-cover"
              />
            </div>
          </div>

          {/* Content */}
          <div className="text-center">
            <h3 className="text-xl font-semibold text-slate-900">
              {member.name}
            </h3>

            <p className="mt-1 text-sm font-medium text-blue-900">
              {member.role}
            </p>

            
            {/* LinkedIn */}
            <Link href={member.linkedin} target="_blank" rel="noopener noreferrer">
              <button className="mt-6 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-900 transition-all duration-300 hover:bg-blue-900 hover:text-white">
                <Linkedin size={18} />
              </button>
            </Link>
          </div>
        </motion.div>
      ))}
    </div>
  </div>
</section>

      <section className="bg-white px-6 py-20 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <SectionIntro
            eyebrow="Decision Principles"
            title="The standards that shape how we teach and collaborate"
            description="These principles keep the company grounded: practical, honest, outcome-focused, and useful to both learners and businesses."
          />

          <div className="mt-14 grid gap-4 md:grid-cols-2">
            {principles.map((principle, index) => (
              <motion.div
                key={principle.title}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ delay: index * 0.05 }}
                className="flex gap-4 rounded-[1.75rem] border border-slate-200 bg-slate-50 p-5"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-900 text-white">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-slate-950">
                    {principle.title}
                  </h3>
                  <p className="mt-2 text-sm leading-7 text-slate-600">
                    {principle.desc}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>

          <div className="mt-12 flex flex-wrap justify-center gap-3">
            {proof.map((item) => (
              <span
                key={item}
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600"
              >
                <CheckCircle2 className="mr-2 inline h-4 w-4 text-blue-700" />
                {item}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#f5f9ff] px-6 py-20 lg:py-24">
        <div className="mx-auto grid max-w-7xl gap-6 rounded-[2.25rem] bg-blue-950 p-6 text-white md:p-8 lg:grid-cols-[0.9fr_1.1fr] lg:p-10">
          <div className="flex flex-col justify-center">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-blue-100/80">
              Work With Us
            </p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight md:text-5xl">
              Choose the path that matches your next step.
            </h2>
            <p className="mt-5 text-base leading-8 text-blue-100/80">
              Whether you are learning, hiring, or exploring a consulting
              project, Nitya CloudTech is built to help you move from idea to
              practical progress.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Link
              href="/programs"
              className="group rounded-[1.75rem] border border-white/10 bg-white/10 p-6 transition hover:bg-white/15"
            >
              <GraduationCap size={24} />
              <h3 className="mt-6 text-xl font-semibold">I want to learn</h3>
              <p className="mt-3 text-sm leading-7 text-blue-100/80">
                Explore practical training programs and project-focused
                learning paths.
              </p>
              <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold">
                View Programs
                <ArrowRight
                  size={16}
                  className="transition-transform group-hover:translate-x-1"
                />
              </span>
            </Link>

            <Link
              href="/contact?type=consulting"
              className="group rounded-[1.75rem] border border-white/10 bg-white/10 p-6 transition hover:bg-white/15"
            >
              <BriefcaseBusiness size={24} />
              <h3 className="mt-6 text-xl font-semibold">I want to collaborate</h3>
              <p className="mt-3 text-sm leading-7 text-blue-100/80">
                Talk to us about consulting, technology delivery, or hiring
                trained talent.
              </p>
              <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold">
                Start Conversation
                <ArrowRight
                  size={16}
                  className="transition-transform group-hover:translate-x-1"
                />
              </span>
            </Link>
          </div>
        </div>
      </section>
      <Footer/>
    </main>
  );
}
