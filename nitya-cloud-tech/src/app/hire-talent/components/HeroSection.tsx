"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  ShieldCheck,
  Workflow,
} from "lucide-react";

import Container from "./common/Container";
import { TechLogo } from "@/Components/TechLogos";

const proofPoints = [
  {
    value: "500+",
    label: "Learners trained in modern data workflows",
  },
  {
    value: "Fabric to AI",
    label: "Capability lanes across analytics, engineering, and ML",
  },
  {
    value: "Structured",
    label: "Shortlisting, evaluation, and onboarding support",
  },
];

const expertiseAreas = [
  "Microsoft Fabric",
  "Power BI",
  "Data Engineering",
  "Python",
  "SQL",
  "AI / ML",
];

const hiringPipeline = [
  {
    step: "01",
    title: "Role Need",
    description: "Clarify the stack, delivery context, and capability expectation.",
    icon: Workflow,
  },
  {
    step: "02",
    title: "Capability Match",
    description: "Map trained profiles against analytics, engineering, and AI needs.",
    icon: ShieldCheck,
  },
  {
    step: "03",
    title: "Shortlist",
    description: "Share interview-ready direction with clearer evaluation support.",
    icon: BriefcaseBusiness,
  },
];

const trustSignals = [
  "Consultancy-led communication",
  "Role-aligned capability mapping",
  "Clear process from discussion to onboarding",
];

export default function Hero() {
  return (
    <section className="relative overflow-hidden bg-white px-4 pb-14 pt-12 sm:px-6 lg:pb-20 lg:pt-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-[380px] w-[380px] rounded-full bg-[#EEF2FF] blur-3xl"
      />

      <Container className="relative z-10 w-full">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="max-w-2xl"
          >
            <span className="inline-flex items-center gap-2 rounded-full bg-[#EEF2FF] px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#4361EE]">
              <BriefcaseBusiness size={14} />
              Pre-Trained Tech Talent
            </span>

            <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-[#202658] sm:text-5xl">
              Hire Project-Ready Data &amp; AI Talent
              <span className="mt-1 block text-[#4F6DF5]">
                Trained on Modern Cloud Stacks
              </span>
            </h1>

            <p className="mt-4 text-base leading-relaxed text-[#4B5563] sm:text-lg">
              Access engineers trained on Microsoft Fabric, Power BI, Databricks,
              Python, SQL, and applied AI—evaluated through practical project
              delivery before reaching your interview panel.
            </p>

            {/* Expertise chips with real tech logos */}
            <div className="mt-6 flex flex-wrap gap-2">
              {expertiseAreas.map((area) => (
                <span
                  key={area}
                  className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-1.5 text-xs font-semibold text-[#202658]"
                >
                  <TechLogo nameOrSlug={area} className="h-4 w-4 shrink-0" />
                  {area}
                </span>
              ))}
            </div>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <Link
                href="/contact?type=hiring"
                className="y2k-btn-primary h-[48px] w-full justify-center px-7 text-sm sm:w-auto"
              >
                Request Candidate Shortlist
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#hire-cta"
                className="y2k-btn-secondary h-[48px] w-full justify-center px-6 text-sm sm:w-auto"
              >
                Talk to Hiring Team
              </a>
            </div>

            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-[#4B5563]">
              {trustSignals.map((sig) => (
                <li key={sig} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#4361EE]" />
                  {sig}
                </li>
              ))}
            </ul>
          </motion.div>

          {/* Right: Hiring Pipeline & Proof Points */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08 }}
            className="space-y-4"
          >
            <div className="rounded-2xl bg-gradient-to-br from-[#1A2156] to-[#283583] p-6 text-white shadow-lg sm:p-7">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
                Hiring Pipeline
              </p>
              <h2 className="mt-2 text-xl font-bold text-white">
                Structured Shortlisting in 3 Steps
              </h2>

              <div className="mt-5 space-y-3">
                {hiringPipeline.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.step}
                      className="flex items-start gap-3.5 rounded-xl border border-white/15 bg-white/10 p-4"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15 text-[#93C5FD]">
                        <Icon size={17} />
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
                          Step {item.step}
                        </p>
                        <h3 className="text-sm font-bold text-white">
                          {item.title}
                        </h3>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-200">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {proofPoints.map((pt) => (
                <div
                  key={pt.value}
                  className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4"
                >
                  <p className="text-lg font-bold text-[#202658]">{pt.value}</p>
                  <p className="mt-1 text-xs leading-snug text-[#4B5563]">
                    {pt.label}
                  </p>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </Container>
    </section>
  );
}
