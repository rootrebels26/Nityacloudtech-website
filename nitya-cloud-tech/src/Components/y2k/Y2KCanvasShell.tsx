"use client";

import React, { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";

export default function Y2KCanvasShell({
  children,
  navbar,
}: {
  children: React.ReactNode;
  navbar?: React.ReactNode;
}) {
  const pathname = usePathname();
  const glowRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();

  const isPortal =
    pathname?.startsWith("/dashboard") ||
    pathname?.startsWith("/student") ||
    pathname?.startsWith("/instructor") ||
    pathname?.startsWith("/admin");

  useEffect(() => {
    if (isPortal || pathname === "/" || typeof window === "undefined") return;
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduced) return;

    let raf = 0;
    const onMove = (event: PointerEvent) => {
      const el = glowRef.current;
      if (!el) return;
      const nx = (event.clientX / Math.max(1, window.innerWidth)) * 100;
      const ny = (event.clientY / Math.max(1, window.innerHeight)) * 100;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        el.style.setProperty("--mx-pct", `${nx}%`);
        el.style.setProperty("--my-pct", `${ny}%`);
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [isPortal, pathname]);

  if (isPortal) {
    return <>{children}</>;
  }

  return (
    <div className="premium-canvas relative min-h-screen overflow-x-clip bg-white text-[#111827]">
      {pathname !== "/" ? (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <div className="hero-3d">
            <div className="hero-3d-floor" />
            <div className="hero-orb hero-orb--lav" />
            <div className="hero-orb hero-orb--blue" />
            <div className="hero-orb hero-orb--lime" />
          </div>
          <div ref={glowRef} className="hero-pointer-glow absolute inset-0" />
        </div>
      ) : null}
      <div className="relative z-10">
        {navbar}
        <motion.div
          key={pathname}
          initial={prefersReduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.div>
      </div>
    </div>
  );
}
