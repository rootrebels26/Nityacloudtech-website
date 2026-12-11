"use client";

import Container from "./common/Container";
import {
  CanvasSectionHeader,
  NeonSuperscriptTag,
  WaveRibbon,
} from "@/Components/y2k/Y2KPrimitives";

function StepIllustration({ step }: { step: string }) {
  switch (step) {
    case "01":
      return (
        <svg viewBox="0 0 110 80" className="h-full w-full" aria-hidden="true">
          <g transform="rotate(-6 55 40)">
            <rect x="24" y="10" width="54" height="62" rx="8" fill="#FFFFFF" stroke="#111111" strokeWidth="2" />
            <rect x="38" y="4" width="26" height="10" rx="4" fill="#7CFF00" stroke="#111111" strokeWidth="2" />
            <path d="M34 30 L39 35 L48 25" fill="none" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="54" y1="30" x2="68" y2="30" stroke="#111111" strokeWidth="2" strokeLinecap="round" />
            <path d="M34 45 L39 50 L48 40" fill="none" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="54" y1="45" x2="68" y2="45" stroke="#111111" strokeWidth="2" strokeLinecap="round" />
          </g>
        </svg>
      );
    case "02":
      return (
        <svg viewBox="0 0 110 80" className="h-full w-full" aria-hidden="true">
          <rect x="14" y="20" width="38" height="48" rx="6" fill="#EDE9FE" stroke="#111111" strokeWidth="2" />
          <rect x="54" y="20" width="38" height="48" rx="6" fill="#E0F2FE" stroke="#111111" strokeWidth="2" />
          <rect x="34" y="10" width="42" height="54" rx="7" fill="#FFFFFF" stroke="#111111" strokeWidth="2" />
          <circle cx="55" cy="28" r="7" fill="#9B6BFF" stroke="#111111" strokeWidth="1.5" />
          <line x1="43" y1="44" x2="67" y2="44" stroke="#111111" strokeWidth="2" strokeLinecap="round" />
          <circle cx="72" cy="14" r="7" fill="#7CFF00" stroke="#111111" strokeWidth="1.5" />
          <path d="M69 14 L71 16.5 L75.5 11.5" fill="none" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "03":
      return (
        <svg viewBox="0 0 110 80" className="h-full w-full" aria-hidden="true">
          <rect x="18" y="14" width="66" height="42" rx="6" fill="#FFFFFF" stroke="#111111" strokeWidth="2" />
          <path d="M10 58 L92 58 L86 66 L16 66 Z" fill="#C9B3FF" stroke="#111111" strokeWidth="2" />
          <text x="34" y="40" fontSize="14" fontWeight="bold" fill="#4F46E5" fontFamily="monospace">
            &lt;/&gt;
          </text>
          <circle cx="84" cy="24" r="10" fill="#7CFF00" stroke="#111111" strokeWidth="2" />
        </svg>
      );
    case "04":
      return (
        <svg viewBox="0 0 110 80" className="h-full w-full" aria-hidden="true">
          <rect x="18" y="16" width="58" height="50" rx="7" fill="#FFFFFF" stroke="#111111" strokeWidth="2" />
          <rect x="18" y="16" width="58" height="14" rx="5" fill="#8AB8FE" stroke="#111111" strokeWidth="2" />
          <rect x="26" y="36" width="10" height="8" rx="2" fill="#E2E8F0" />
          <rect x="42" y="36" width="10" height="8" rx="2" fill="#7CFF00" />
          <rect x="58" y="36" width="10" height="8" rx="2" fill="#E2E8F0" />
          <circle cx="78" cy="54" r="13" fill="#FFFFFF" stroke="#111111" strokeWidth="2" />
          <path d="M78 47 V54 L83 57" fill="none" stroke="#111111" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 110 80" className="h-full w-full" aria-hidden="true">
          <rect x="18" y="14" width="66" height="42" rx="6" fill="#FFFFFF" stroke="#111111" strokeWidth="2" />
          <path d="M10 58 L92 58 L86 66 L16 66 Z" fill="#A7F3D0" stroke="#111111" strokeWidth="2" />
          <circle cx="51" cy="35" r="11" fill="#7CFF00" stroke="#111111" strokeWidth="2" />
          <path d="M46 35 L49.5 39 L57 31" fill="none" stroke="#111111" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
  }
}

const steps = [
  {
    number: "01",
    title: "Requirement Discussion",
    wave: "#A7F3D0",
    description:
      "We align on the role, delivery context, and technical expectations before shortlisting begins.",
  },
  {
    number: "02",
    title: "Candidate Shortlisting",
    wave: "#DDD6FE",
    description:
      "Profiles are mapped to the role based on domain fit, practical skill exposure, and business relevance.",
  },
  {
    number: "03",
    title: "Technical Evaluation",
    wave: "#C7D2FE",
    description:
      "Assessment stays focused on analytics, engineering, reporting, and applied implementation capability.",
  },
  {
    number: "04",
    title: "Interview Coordination",
    wave: "#BAE6FD",
    description:
      "We help keep the conversation efficient with structured communication and smooth interview planning.",
  },
  {
    number: "05",
    title: "Onboarding Support",
    wave: "#99F6E4",
    description:
      "Final onboarding support helps teams move from selection to contribution with less friction.",
  },
];

export default function HiringProcess() {
  return (
    <section className="border-t-2 border-[#111111]/15 py-16 lg:py-20">
      <Container>
        <CanvasSectionHeader
          eyebrow="Hiring Process"
          title="structured talent delivery"
          tag="(5 steps)"
          subtitle="A consultancy-style workflow designed for faster alignment and lower hiring friction."
        />

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {steps.map((step) => (
            <div
              key={step.number}
              className="y2k-card relative overflow-hidden rounded-2xl p-5"
            >
              <WaveRibbon color={step.wave} />
              <div className="relative z-10 pr-16 sm:pr-28">
                <NeonSuperscriptTag>STEP {step.number}</NeonSuperscriptTag>
                <h3 className="mt-3 text-lg font-bold text-[#111111]">
                  {step.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#334155]">
                  {step.description}
                </p>
              </div>
              <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-10 h-12 w-16 opacity-40 sm:h-20 sm:w-28 sm:opacity-95">
                <StepIllustration step={step.number} />
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
