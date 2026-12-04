"use client";

import * as React from "react";

import { cn } from "./cn";

type Tone = "success" | "error" | "warning" | "info";

type Toast = { id: number; title: string; description?: string; tone: Tone };

type ToastContextValue = {
  toast: (input: { title: string; description?: string; tone?: Tone }) => void;
};

const ToastContext = React.createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const context = React.useContext(ToastContext);
  if (!context) {
    // Never crash a page because a provider is missing; log instead.
    return {
      toast: (input) => {
        if (typeof console !== "undefined") console.info("[toast]", input.title);
      },
    };
  }
  return context;
}

const tones: Record<Tone, string> = {
  success: "border-l-[var(--ui-success)]",
  error: "border-l-[var(--ui-danger)]",
  warning: "border-l-[var(--ui-warning)]",
  info: "border-l-[var(--ui-brand)]",
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<Toast[]>([]);

  const toast = React.useCallback(
    ({ title, description, tone = "info" }: { title: string; description?: string; tone?: Tone }) => {
      const id = Date.now() + Math.random();
      setItems((current) => [...current, { id, title, description, tone }]);
      window.setTimeout(() => {
        setItems((current) => current.filter((item) => item.id !== id));
      }, 5000);
    },
    [],
  );

  const value = React.useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed bottom-4 right-4 z-[80] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        {items.map((item) => (
          <div
            key={item.id}
            className={cn(
              "ui-rise pointer-events-auto rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] " +
                "border-l-4 bg-[var(--ui-surface)] p-3.5 shadow-[var(--ui-shadow)]",
              tones[item.tone],
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--ui-text)]">{item.title}</p>
                {item.description ? (
                  <p className="mt-0.5 text-xs text-[var(--ui-text-muted)]">{item.description}</p>
                ) : null}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => setItems((current) => current.filter((row) => row.id !== item.id))}
                className="text-xs text-[var(--ui-text-subtle)] hover:text-[var(--ui-text)]"
              >
                ✕
              </button>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
