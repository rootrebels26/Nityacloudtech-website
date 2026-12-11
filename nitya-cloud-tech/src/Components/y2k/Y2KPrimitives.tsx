"use client";

import React from "react";
import { motion } from "framer-motion";

export function TextSelectionHighlight({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`relative inline-flex items-center bg-[#8AB8FE] px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-white ${className}`}
    >
      <span
        aria-hidden="true"
        className="absolute -left-[2px] -top-1 bottom-0 w-[2px] bg-[#2563EB]"
      />
      <span
        aria-hidden="true"
        className="absolute -left-[7px] -top-[7px] h-[14px] w-[14px] rounded-full border-2 border-white bg-[#2563EB]"
      />
      {children}
      <span
        aria-hidden="true"
        className="absolute -bottom-1 -right-[2px] top-0 w-[2px] bg-[#2563EB]"
      />
      <span
        aria-hidden="true"
        className="absolute -bottom-[7px] -right-[7px] h-[14px] w-[14px] rounded-full border-2 border-white bg-[#2563EB]"
      />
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
      className={`font-y2k-mono inline-flex items-center align-super rounded-sm border border-[#111111] bg-[#7CFF00] px-1.5 py-0.5 text-[11px] font-bold leading-none text-[#111111] shadow-[2px_2px_0_#111111] ${className}`}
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
      className={`inline-flex items-center gap-1.5 rounded-full border border-[#111111] bg-[#9B6BFF] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white shadow-[2px_2px_0_#111111] ${className}`}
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
  initialRotate = -3,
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
    <motion.div
      drag
      dragElastic={0.18}
      dragMomentum={false}
      initial={{ rotate: initialRotate }}
      whileHover={{ scale: 1.06, rotate: 0, zIndex: 40 }}
      whileDrag={{ scale: 1.1, cursor: "grabbing", zIndex: 50 }}
      className={`cursor-grab select-none ${className}`}
    >
      <div className="y2k-sticker-shadow inline-flex flex-col items-center">
        <img
          src={src}
          alt={alt}
          draggable={false}
          className={
            compact
              ? "h-14 w-14 rounded-xl object-cover"
              : "h-20 w-20 rounded-xl object-cover sm:h-24 sm:w-24"
          }
        />
        <span className="font-y2k-mono -mt-2 rounded border border-[#111111] bg-[#7CFF00] px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-[#111111] shadow-[2px_2px_0_#111111]">
          {label}
        </span>
      </div>
    </motion.div>
  );
}

export function CanvasSectionHeader({
  eyebrow,
  title,
  tag,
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
    <div className={`space-y-3 ${isCenter ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}`}>
      <div className={isCenter ? "flex justify-center" : ""}>
        <TextSelectionHighlight>{eyebrow}</TextSelectionHighlight>
      </div>
      <h2
        className="font-jakarta flex flex-wrap items-baseline justify-start gap-2 text-3xl font-extrabold lowercase tracking-[-0.04em] text-[#111111] data-[center=true]:justify-center sm:text-4xl lg:text-[42px] lg:leading-[1.05]"
        data-center={isCenter}
      >
        <span>{title}</span>
        {tag ? <NeonSuperscriptTag>{tag}</NeonSuperscriptTag> : null}
      </h2>
      {subtitle ? (
        <p className="font-editorial text-xl italic leading-snug text-[#4A4A5A] sm:text-2xl">
          {subtitle}
        </p>
      ) : null}
      {description ? (
        <p className="text-sm leading-relaxed text-[#4A4A5A]">{description}</p>
      ) : null}
    </div>
  );
}

export function WaveRibbon({
  color = "#9BC5FF",
  className = "",
}: {
  color?: string;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 120"
      preserveAspectRatio="none"
      className={`pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full opacity-45 ${className}`}
    >
      <path d="M0,70 C110,115 240,15 400,60 L400,120 L0,120 Z" fill={color} />
    </svg>
  );
}
