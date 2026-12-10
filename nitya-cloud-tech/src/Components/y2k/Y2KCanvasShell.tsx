"use client";

import React, { useState } from "react";
import { Share2 } from "lucide-react";
import { usePathname } from "next/navigation";

function PixelCloudOverlays() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none">
      {/* Top-left */}
      <div className="absolute left-3 top-14 hidden grid-cols-4 gap-0 opacity-85 md:grid">
        <div className="h-6 w-6" />
        <div className="h-6 w-6 bg-[#9BC5FF]" />
        <div className="h-6 w-6 bg-[#9BC5FF]" />
        <div className="h-6 w-6" />
        <div className="h-6 w-6 bg-[#9BC5FF]" />
        <div className="h-6 w-6 bg-[#9BC5FF]" />
        <div className="h-6 w-6 bg-[#C9B3FF]" />
        <div className="h-6 w-6 bg-[#9BC5FF]" />
      </div>
      {/* Top-right */}
      <div className="absolute right-4 top-24 hidden grid-cols-4 gap-0 opacity-85 md:grid">
        <div className="h-7 w-7" />
        <div className="h-7 w-7 bg-[#C9B3FF]" />
        <div className="h-7 w-7 bg-[#C9B3FF]" />
        <div className="h-7 w-7" />
        <div className="h-7 w-7 bg-[#C9B3FF]" />
        <div className="h-7 w-7 bg-[#9BC5FF]" />
        <div className="h-7 w-7 bg-[#C9B3FF]" />
        <div className="h-7 w-7 bg-[#C9B3FF]" />
      </div>
      {/* Mid-left */}
      <div className="absolute left-2 top-1/2 hidden grid-cols-3 gap-0 opacity-75 lg:grid">
        <div className="h-6 w-6 bg-[#C9B3FF]" />
        <div className="h-6 w-6 bg-[#C9B3FF]" />
        <div className="h-6 w-6" />
        <div className="h-6 w-6 bg-[#9BC5FF]" />
        <div className="h-6 w-6 bg-[#C9B3FF]" />
        <div className="h-6 w-6 bg-[#9BC5FF]" />
      </div>
      {/* Bottom-left */}
      <div className="absolute bottom-20 left-5 hidden grid-cols-4 gap-0 opacity-80 lg:grid">
        <div className="h-6 w-6 bg-[#9BC5FF]" />
        <div className="h-6 w-6 bg-[#9BC5FF]" />
        <div className="h-6 w-6 bg-[#C9B3FF]" />
        <div className="h-6 w-6" />
      </div>
      {/* Bottom-right */}
      <div className="absolute bottom-24 right-6 hidden grid-cols-3 gap-0 opacity-80 lg:grid">
        <div className="h-7 w-7" />
        <div className="h-7 w-7 bg-[#C9B3FF]" />
        <div className="h-7 w-7 bg-[#9BC5FF]" />
      </div>
    </div>
  );
}

export default function Y2KCanvasShell({
  children,
  navbar,
}: {
  children: React.ReactNode;
  navbar?: React.ReactNode;
}) {
  const pathname = usePathname();
  const [copied, setCopied] = useState(false);

  const isPortal =
    pathname?.startsWith("/dashboard") || pathname?.startsWith("/admin");

  if (isPortal) {
    return <>{children}</>;
  }

  const handleShare = async () => {
    if (typeof window === "undefined") return;
    try {
      if (navigator.share) {
        await navigator.share({
          title: document.title,
          url: window.location.href,
        });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // Cancelled
    }
  };

  return (
    <div className="y2k-sky-meadow-bg min-h-screen px-2 py-4 sm:px-6 sm:py-8">
      <PixelCloudOverlays />

      <div className="relative z-10 mx-auto max-w-[1200px]">
        {/* Top Vector Status Bar */}
        <div className="font-y2k-mono mb-1.5 flex items-center justify-between px-1 text-[10px] font-bold uppercase tracking-wider text-white drop-shadow-[1px_1px_0_#111111]">
          <span>ARTBOARD_01 // NITYA_CLOUDTECH.SVG</span>
          <span>1200PX × AUTO</span>
        </div>

        {/* Central Artboard */}
        <div className="y2k-artboard-grid relative border-2 border-[#59FF00] bg-[#FAF8FF] text-[#111111] shadow-[0_24px_80px_rgba(17,17,17,0.22)]">
          {/* Four 12x12 Corner Resize Handles */}
          <span aria-hidden="true" className="pointer-events-none absolute -left-[7px] -top-[7px] z-30 h-3 w-3 border border-[#111111] bg-[#59FF00]" />
          <span aria-hidden="true" className="pointer-events-none absolute -right-[7px] -top-[7px] z-30 h-3 w-3 border border-[#111111] bg-[#59FF00]" />
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-[7px] -left-[7px] z-30 h-3 w-3 border border-[#111111] bg-[#59FF00]" />
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-[7px] -right-[7px] z-30 h-3 w-3 border border-[#111111] bg-[#59FF00]" />

          {navbar}
          {children}
        </div>
      </div>

      {/* Bottom-right 44x44 Share Control + LINK COPIED! Toast */}
      <div className="fixed bottom-5 right-5 z-40 flex items-center gap-2">
        {copied && (
          <span className="font-y2k-mono rounded border border-[#111111] bg-[#7CFF00] px-2.5 py-1 text-[11px] font-bold text-[#111111] shadow-[2px_2px_0_#111111]">
            LINK COPIED!
          </span>
        )}
        <button
          type="button"
          onClick={handleShare}
          aria-label="Share this page"
          title="Share page"
          className="flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-[#111111] bg-white/55 text-[#111111] backdrop-blur-md transition hover:scale-105 hover:bg-white"
        >
          <Share2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
