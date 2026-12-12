"use client";

import Container from "./common/Container";
import { CanvasSectionHeader, WaveRibbon } from "@/Components/y2k/Y2KPrimitives";

function StepIllustration({ step }: { step: string }) {
  switch (step) {
    case "01":
      return (
        <svg viewBox="0 0 110 80" className="h-full w-full" aria-hidden="true">
          <g transform="rotate(-6 55 40)">
            <rect x="24" y="10" width="54" height="62" rx="8" fill="#FFFFFF" stroke="#202658" strokeWidth="2" />
            <rect x="38" y="4" width="26" height="10" rx="4" fill="#EEF2FF" stroke="#4361EE" strokeWidth="2" />
            <path d="M34 30 L39 35 L48 25" fill="none" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="54" y1="30" x2="68" y2="30" stroke="#202658" strokeWidth="2" strokeLinecap="round" />
            <path d="M34 45 L39 50 L48 40" fill="none" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="54" y1="45" x2="68" y2="45" stroke="#202658" strokeWidth="2" strokeLinecap="round" />
          </g>
        </svg>
      );
    case "02":
      return (
        <svg viewBox="0 0 110 80" className="h-full w-full" aria-hidden="true">
          <rect x="14" y="20" width="38" height="48" rx="6" fill="#EEF2FF" stroke="#4361EE" strokeWidth="1.5" />
          <rect x="54" y="20" width="38" height="48" rx="6" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.5" />
          <rect x="34" y="10" width="42" height="54" rx="7" fill="#FFFFFF" stroke="#202658" strokeWidth="2" />
          <circle cx="55" cy="28" r="7" fill="#4F6DF5" />
          <line x1="43" y1="44" x2="67" y2="44" stroke="#202658" strokeWidth="2" strokeLinecap="round" />
          <circle cx="72" cy="14" r="7" fill="#10B981" />
          <path d="M69 14 L71 16.5 L75.5 11.5" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "03":
      return (
        <svg viewBox="0 0 110 80" className="h-full w-full" aria-hidden="true">
          <rect x="18" y="14" width="66" height="42" rx="6" fill="#FFFFFF" stroke="#202658" strokeWidth="2" />
          <path d="M10 58 L92 58 L86 66 L16 66 Z" fill="#EEF2FF" stroke="#4361EE" strokeWidth="1.8" />
          <text x="34" y="40" fontSize="14" fontWeight="bold" fill="#4361EE" fontFamily="monospace">
            &lt;/&gt;
          </text>
          <circle cx="84" cy="24" r="9" fill="#4361EE" />
        </svg>
      );
    case "04":
      return (
        <svg viewBox="0 0 110 80" className="h-full w-full" aria-hidden="true">
          <rect x="18" y="16" width="58" height="50" rx="7" fill="#FFFFFF" stroke="#202658" strokeWidth="2" />
          <rect x="18" y="16" width="58" height="14" rx="5" fill="#4F6DF5" />
          <rect x="26" y="36" width="10" height="8" rx="2" fill="#E2E8F0" />
          <rect x="42" y="36" width="10" height="8" rx="2" fill="#4361EE" />
          <rect x="58" y="36" width="10" height="8" rx="2" fill="#E2E8F0" />
          <circle cx="78" cy="54" r="13" fill="#FFFFFF" stroke="#202658" strokeWidth="2" />
          <path d="M78 47 V54 L83 57" fill="none" stroke="#4361EE" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 110 80" className="h-full w-full" aria-hidden="true">
          <rect x="18" y="14" width="66" height="42" rx="6" fill="#FFFFFF" stroke="#202658" strokeWidth="2" />
          <path d="M10 58 L92 58 L86 66 L16 66 Z" fill="#D1FAE5" stroke="#059669" strokeWidth="1.8" />
          <circle cx="51" cy="35" r="11" fill="#10B981" />
          <path d="M46 35 L49.5 39 L57 31" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
  }
}

const steps = [
  {
    number: "01",
    title: "Requirement Discussion",
    wave: "#059669",
    description:
      "We align on the role, delivery context, and technical expectations before shortlisting begins.",
  },
  {
    number: "02",
    title: "Candidate Shortlisting",
    wave: "#4F6DF5",
    description:
      "Profiles are mapped to the role based on domain fit, practical skill exposure, and business relevance.",
  },
  {
    number: "03",
    title: "Technical Evaluation",
    wave: "#4361EE",
    description:
      "Candidates are reviewed on core SQL, Python, Fabric, BI, and real project reasoning.",
  },
  {
    number: "04",
    title: "Interview Coordination",
    wave: "#0284C7",
    description:
      "We schedule and streamline technical interviews cleanly with your engineering leads.",
  },
  {
    number: "05",
    title: "Onboarding Support",
    wave: "#10B981",
    description:
      "Smooth transition from final offer acceptance into productive team delivery.",
  },
];

export default function HiringProcess() {
  return (
    <section className="bg-white py-16 lg:py-20">
      <Container>
        <CanvasSectionHeader
          eyebrow="Hiring Process"
          title="A Structured 5-Step Hiring Workflow"
          subtitle="Designed to save engineering interview bandwidth and improve candidate fit."
          align="center"
        />

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {steps.map((step) => (
            <div
              key={step.number}
              className="y2k-card group relative overflow-hidden p-6"
            >
              <WaveRibbon color={step.wave} className="absolute inset-x-0 bottom-0 h-20 w-full" />
              <div className="relative z-10 pr-16 sm:pr-20">
                <span className="inline-block rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-bold text-[#3B5BDB]">
                  Step {step.number}
                </span>
                <h3 className="mt-3 text-lg font-bold text-[#202658]">
                  {step.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#4B5563] sm:text-sm">
                  {step.description}
                </p>
              </div>

              <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-10 h-14 w-18 opacity-45 transition-transform group-hover:scale-105 sm:h-16 sm:w-24 sm:opacity-95">
                <StepIllustration step={step.number} />
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
