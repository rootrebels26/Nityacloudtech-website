"use client";

import React from "react";

export function TextSelectionHighlight({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full bg-[#EEF2FF] px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-[#4361EE] ${className}`}
    >
      {children}
    </span>
  );
}

export function NeonSuperscriptTag({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`ml-2 inline-flex items-center rounded-full bg-[#EEF2FF] px-2.5 py-0.5 align-middle text-[11px] font-semibold uppercase tracking-wider text-[#3B5BDB] ${className}`}
    >
      {children}
    </span>
  );
}

export function PurpleCollagePill({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full bg-[#EEF2FF] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#3B5BDB] ${className}`}
    >
      {children}
    </span>
  );
}

export function DraggableSticker({
  src,
  alt,
  label,
  className = "",
  compact = false,
}: {
  src: string;
  alt: string;
  label: string;
  className?: string;
  initialRotate?: number;
  compact?: boolean;
}) {
  return (
    <div
      className={`inline-flex items-center gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-2.5 shadow-sm ${className}`}
    >
      <img
        src={src}
        alt={alt}
        className={`${compact ? "h-12 w-12" : "h-14 w-14"} rounded-xl object-cover object-top`}
      />
      <span className="rounded-md bg-[#EEF2FF] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#202658]">
        {label}
      </span>
    </div>
  );
}

export function CanvasSectionHeader({
  eyebrow,
  title,
  subtitle,
  description,
  align = "left",
}: {
  eyebrow: string;
  title: string;
  tag?: string;
  subtitle?: string;
  description?: string;
  align?: "left" | "center";
}) {
  const isCenter = align === "center";
  return (
    <div className={isCenter ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#4F6DF5]">
        {eyebrow}
      </p>

      <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-[#202658] sm:text-4xl">
        {title}
      </h2>

      {subtitle && (
        <p className="mt-2.5 text-base font-medium text-[#4B5563] sm:text-lg">
          {subtitle}
        </p>
      )}

      {description && (
        <p className="mt-2 text-sm leading-relaxed text-[#64748B] sm:text-base">
          {description}
        </p>
      )}
    </div>
  );
}

export function WaveRibbon({
  color = "#4F6DF5",
  className = "",
}: {
  color?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 400 120"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
      preserveAspectRatio="none"
    >
      <path
        d="M0 78C85 32 185 110 280 54C335 22 375 34 400 44V120H0V78Z"
        fill={color}
        fillOpacity="0.08"
      />
    </svg>
  );
}
