"use client";

import Link from "next/link";
import { useEffect } from "react";

/**
 * Route-level error boundary. It never shows a stack trace to the visitor and
 * offers the two useful actions: retry the render, or leave for a safe page.
 */
export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Structured console log only; the UI stays calm.
    console.error("[route-error]", error.digest ?? error.message);
  }, [error]);

  return (
    <div className="bg-[#FAF8FF] px-6 py-20 text-[#111111] y2k-artboard-grid lg:py-28">
      <div className="y2k-card mx-auto max-w-2xl p-8 text-center md:p-10">
        <p className="font-y2k-mono inline-block rounded-full border border-[#111111] bg-[#FEF3C7] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[#111111]">
          Something went wrong
        </p>
        <h1 className="font-jakarta mt-4 text-3xl font-extrabold tracking-tight text-[#111111] sm:text-4xl">
          We could not finish loading this page
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-[#4A4A5A]">
          Your data is safe. Retrying usually fixes a temporary network or server problem.
        </p>

        {error.digest ? (
          <p className="mt-3 text-xs text-[#4A4A5A]">
            Reference: <code>{error.digest}</code>
          </p>
        ) : null}

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="y2k-btn-accent px-6 py-3 text-sm"
          >
            Try again
          </button>
          <Link
            href="/"
            className="y2k-btn-secondary px-6 py-3 text-sm"
          >
            Back to homepage
          </Link>
        </div>
      </div>
    </div>
  );
}
