"use client";

import * as React from "react";
import { Monitor, Moon, Sun } from "lucide-react";

import { useTheme } from "./theme-provider";
import type { ThemeMode } from "./theme-provider";

const ORDER: ThemeMode[] = ["light", "dark", "system"];

const LABEL: Record<ThemeMode, string> = {
  light: "Light theme",
  dark: "Dark theme",
  system: "System theme",
};

const ICON: Record<ThemeMode, React.ComponentType<{ size?: number; className?: string }>> = {
  light: Sun,
  dark: Moon,
  system: Monitor,
};

/**
 * One control, three states. Segmented on settings pages, a compact cycling
 * button in navigation bars. Both read and write the same provider.
 */
export function ThemeToggle({
  variant = "icon",
  className,
}: {
  variant?: "icon" | "segmented";
  className?: string;
}) {
  const { mode, setMode, resolved } = useTheme();

  if (variant === "segmented") {
    return (
      <div
        role="radiogroup"
        aria-label="Colour theme"
        className={`inline-flex rounded-[8px] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-0.5 ${className ?? ""}`}
      >
        {ORDER.map((option) => {
          const Icon = ICON[option];
          const active = mode === option;
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setMode(option)}
              className={`inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "bg-[var(--ui-surface)] text-[var(--ui-text)] shadow-[var(--ui-shadow-sm)]"
                  : "text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
              }`}
            >
              <Icon size={14} />
              {option === "system" ? "System" : option === "light" ? "Light" : "Dark"}
            </button>
          );
        })}
      </div>
    );
  }

  const Current = ICON[mode];
  const next = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];

  return (
    <button
      type="button"
      onClick={() => setMode(next)}
      aria-label={`${LABEL[mode]} active. Switch to ${LABEL[next].toLowerCase()}`}
      title={`${LABEL[mode]} · switch to ${LABEL[next].toLowerCase()}`}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--ui-border)] text-[var(--ui-text-muted)] transition-colors hover:bg-[var(--ui-surface-muted)] hover:text-[var(--ui-text)] ${className ?? ""}`}
      data-resolved-theme={resolved}
    >
      <Current size={16} />
    </button>
  );
}
