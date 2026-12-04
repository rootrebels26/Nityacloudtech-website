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
    <div className="marketing-surface bg-[#f5f9ff] px-6 py-20 dark:bg-[#0b1220] lg:py-28">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-700 dark:text-amber-300">
          Something went wrong
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 sm:text-4xl">
          We could not finish loading this page
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-slate-600 dark:text-slate-300">
          Your data is safe. Retrying usually fixes a temporary network or server problem.
        </p>

        {error.digest ? (
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Reference: <code>{error.digest}</code>
          </p>
        ) : null}

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-xl bg-blue-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-800"
          >
            Try again
          </button>
          <Link
            href="/"
            className="rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-900 transition hover:border-blue-300 hover:text-blue-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            Back to homepage
          </Link>
        </div>
      </div>
    </div>
  );
}
