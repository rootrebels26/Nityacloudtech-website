"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowRight, Check, FileText, Mic } from "lucide-react";

type Product = {
  key: string;
  icon: typeof FileText;
  tag: string;
  title: string;
  blurb: string;
  points: string[];
  accent: string;
};

const PRODUCTS: Product[] = [
  {
    key: "resume",
    icon: FileText,
    tag: "ATS-ready resumes",
    title: "AI Resume Builder",
    blurb:
      "Turn your experience into a polished, recruiter-ready resume in minutes.",
    points: ["100 role templates", "ATS keyword match", "PDF & Word export"],
    accent: "#4f46e5",
  },
  {
    key: "interview",
    icon: Mic,
    tag: "Mock interviews",
    title: "AI Interview Coach",
    blurb:
      "Practise role-aware technical and behavioural interviews with instant, structured feedback.",
    points: ["Role & difficulty aware", "Voice or text answers", "Per-answer feedback"],
    accent: "#0891b2",
  },
];

function isMotionSafe() {
  if (typeof window === "undefined") return false;
  return (
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
    window.matchMedia("(pointer: fine)").matches
  );
}

function ProductCard3D({ product, index }: { product: Product; index: number }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState<{ x: number; y: number } | null>(null);
  const Icon = product.icon;

  const onMove = (event: React.PointerEvent) => {
    if (!isMotionSafe()) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: Number((-py * 5).toFixed(2)), y: Number((px * 5).toFixed(2)) });
  };

  return (
    <div
      className="hero-rise [perspective:900px]"
      style={{ animationDelay: `${180 + index * 110}ms` }}
    >
      <div
        ref={ref}
        onPointerMove={onMove}
        onPointerLeave={() => setTilt(null)}
        className="rounded-2xl border border-white/15 bg-white/95 p-4 shadow-[0_18px_44px_-22px_rgba(2,10,25,0.65)] backdrop-blur-sm [transform-style:preserve-3d]"
        style={{
          transform: tilt
            ? `perspective(900px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) translateZ(0)`
            : undefined,
          transition: tilt ? "transform 120ms ease-out" : "transform 400ms ease-out",
        }}
      >
        <div className="flex items-center gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-md"
            style={{ background: `linear-gradient(135deg, ${product.accent}, #7c6bff)` }}
          >
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#4f46e5]">
              {product.tag}
            </p>
            <h3 className="truncate text-sm font-bold text-[#10142e]">
              {product.title}
            </h3>
          </div>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-[#4b5563]">{product.blurb}</p>

        <ul className="mt-2.5 flex flex-wrap gap-1.5">
          {product.points.map((point) => (
            <li
              key={point}
              className="inline-flex items-center gap-1 rounded-full bg-[#f0edff] px-2 py-0.5 text-[10px] font-semibold text-[#3b3bd6]"
            >
              <Check className="h-2.5 w-2.5" /> {point}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function AuthProductShowcase() {
  return (
    <div className="auth-stage w-full max-w-[520px] overflow-hidden rounded-[26px] p-6 sm:p-7">
      <div aria-hidden="true" className="auth-grid pointer-events-none absolute inset-0" />
      <div aria-hidden="true" className="auth-orb auth-orb--a" />
      <div aria-hidden="true" className="auth-orb auth-orb--b" />

      <div className="relative">
        <p className="hero-fade text-[11px] font-semibold uppercase tracking-[0.16em] text-[#a7f3cf]">
          Included with your account
        </p>
        <h2 className="hero-rise mt-2 text-2xl font-bold tracking-tight text-white sm:text-[26px]">
          Two AI products that get you hired.
        </h2>
        <p className="hero-fade mt-1.5 text-sm leading-relaxed text-[#c7d2e0]">
          Build an ATS-ready resume and rehearse real interviews — unlocked the
          moment you sign in.
        </p>

        <div className="mt-5 space-y-3">
          {PRODUCTS.map((product, index) => (
            <ProductCard3D key={product.key} product={product} index={index} />
          ))}
        </div>

        <div
          className="hero-fade mt-5 flex flex-wrap items-center justify-between gap-3"
          style={{ animationDelay: "420ms" }}
        >
          <span className="text-[11px] font-medium text-[#9fb0c6]">
            Included in Resume, Interview &amp; Bundle plans
          </span>
          <Link
            href="/pricing"
            className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white ring-1 ring-white/20 transition hover:bg-white/20"
          >
            See plans
            <ArrowRight className="btn-arrow h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Compact two-product strip for mobile auth pages. */
export function AuthProductsMini() {
  return (
    <div className="mt-4 grid grid-cols-2 gap-2 lg:hidden">
      <Link
        href="/pricing"
        className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-2 text-[11px] font-semibold text-white transition hover:bg-white/20"
      >
        <FileText className="h-3.5 w-3.5 shrink-0" /> AI Resume Builder
      </Link>
      <Link
        href="/pricing"
        className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-2 text-[11px] font-semibold text-white transition hover:bg-white/20"
      >
        <Mic className="h-3.5 w-3.5 shrink-0" /> AI Interview Coach
      </Link>
    </div>
  );
}
