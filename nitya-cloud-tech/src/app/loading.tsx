"use client";

import { useEffect, useState } from "react";

export default function Loading() {
  const [progress, setProgress] = useState(8);

  useEffect(() => {
    const id = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 94) return prev;
        const step = prev < 45 ? 7 : prev < 75 ? 4 : 2;
        return Math.min(94, prev + step);
      });
    }, 180);
    return () => clearInterval(id);
  }, []);

  const statusText =
    progress < 35 ? "Starting" : progress < 75 ? "Loading modules" : "Almost ready";

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-[var(--ui-bg)] text-[var(--ui-text)]">
      <div className="flex flex-col items-center px-6">
        {/* Circular dashed ring + rotating gradient arc + Nitya CloudTech logo */}
        <div className="relative flex h-44 w-44 items-center justify-center">
          {/* Outer dashed ring */}
          <div className="absolute inset-0 rounded-full border border-dashed border-[#0284c7]/25" />

          {/* Rotating gradient arc with glowing dot */}
          <svg
            viewBox="0 0 160 160"
            className="absolute inset-2 h-[calc(100%-16px)] w-[calc(100%-16px)] animate-[spin_2.4s_linear_infinite]"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="nct-loader-arc" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#34d399" />
                <stop offset="55%" stopColor="#0ea5e9" />
                <stop offset="100%" stopColor="#0284c7" stopOpacity="0.1" />
              </linearGradient>
            </defs>
            <circle
              cx="80"
              cy="80"
              r="72"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              className="text-[#0284c7]/15"
            />
            <circle
              cx="80"
              cy="80"
              r="72"
              fill="none"
              stroke="url(#nct-loader-arc)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="190 270"
              transform="rotate(-90 80 80)"
            />
            <circle cx="80" cy="8" r="4" fill="#38bdf8" opacity="0.35" />
            <circle cx="80" cy="8" r="2.5" fill="#0284c7" />
          </svg>

          {/* Center Brand Logo */}
          <div className="relative flex h-28 w-28 items-center justify-center rounded-full bg-[#ffffff]/90 p-2 shadow-sm dark:bg-[#ffffff]/95">
            <img
              src="/images/nityacloudtech.webp"
              alt="Nitya CloudTech"
              className="h-full w-full object-contain"
            />
          </div>
        </div>

        {/* Brand Name & Subtitle */}
        <div className="mt-5 text-center">
          <h2 className="text-xs font-bold tracking-[0.28em] text-[#3b6b8c] dark:text-[#7dd3fc]">
            NITYA CLOUDTECH
          </h2>
          <p className="mt-1.5 text-sm font-medium text-[var(--ui-text-muted)]">
            Preparing your workspace
          </p>
        </div>

        {/* Progress Bar + Percentage */}
        <div className="mt-6 w-60">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--ui-border)]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#34d399] via-[#14b8a6] to-[#0284c7] transition-all duration-200 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] font-medium text-[var(--ui-text-muted)]">
            <span>{statusText}</span>
            <span className="font-semibold text-[var(--ui-text)]">{progress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
