"use client";

import clsx from "clsx";

/**
 * AnimatedHeading — staggered, masked word reveal driven by CSS keyframes so
 * the final text is present even if JavaScript is unavailable. Each word rises
 * into place; highlighted words receive the brand accent gradient.
 */
type AnimatedHeadingProps = {
  words: string[];
  className?: string;
  /** words (case-sensitive) rendered with the brand accent gradient */
  highlight?: string[];
  /** base delay before the first word (ms) */
  baseDelayMs?: number;
  /** delay between words (ms) */
  wordDelayMs?: number;
};

export function AnimatedHeading({
  words,
  className,
  highlight = [],
  baseDelayMs = 40,
  wordDelayMs = 65,
}: AnimatedHeadingProps) {
  return (
    <span className={className}>
      {words.map((word, index) => {
        const accent = highlight.includes(word);
        return (
          <span
            key={`${word}-${index}`}
            className="inline-block overflow-hidden align-bottom"
          >
            <span
              className={clsx(
                "hero-rise mr-[0.26em] inline-block",
                accent && "hero-accent"
              )}
              style={{ animationDelay: `${baseDelayMs + index * wordDelayMs}ms` }}
            >
              {word}
            </span>
          </span>
        );
      })}
    </span>
  );
}
