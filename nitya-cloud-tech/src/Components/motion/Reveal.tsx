"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * Reveal / Stagger — scroll-triggered entrance that is progressive-enhancement
 * safe:
 *   • Content is rendered fully visible on the server, so it is readable even
 *     if JavaScript never runs.
 *   • Only elements that are below the fold get hidden and then animated in, so
 *     there is no flash for above-the-fold content.
 *   • Everything is skipped under `prefers-reduced-motion: reduce`.
 */

const useIsoLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

type RevealProps = {
  children: React.ReactNode;
  className?: string;
  /** extra delay in ms applied to this element's transition */
  delay?: number;
  /** vertical offset (px) the element travels while fading in */
  distance?: number;
};

export function Reveal({
  children,
  className,
  delay = 0,
  distance = 18,
}: RevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(true);

  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Only animate content that starts below the viewport.
    if (el.getBoundingClientRect().top <= window.innerHeight * 0.92) return;

    setVisible(false);
    const io = new IntersectionObserver(
      (entries, observer) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "none" : `translateY(${distance}px)`,
        transition: `opacity 0.6s var(--ease-premium) ${delay}ms, transform 0.6s var(--ease-premium) ${delay}ms`,
        willChange: visible ? undefined : "opacity, transform",
      }}
    >
      {children}
    </div>
  );
}

type StaggerProps = {
  children: React.ReactNode;
  className?: string;
  /** delay applied to each successive child */
  stepMs?: number;
  startMs?: number;
};

/**
 * Stagger — wraps each direct child in a Reveal with an incremental delay.
 */
export function Stagger({
  children,
  className,
  stepMs = 70,
  startMs = 0,
}: StaggerProps) {
  const items = React.Children.toArray(children);
  return (
    <div className={className}>
      {items.map((child, index) => (
        <Reveal key={index} delay={startMs + index * stepMs}>
          {child}
        </Reveal>
      ))}
    </div>
  );
}
