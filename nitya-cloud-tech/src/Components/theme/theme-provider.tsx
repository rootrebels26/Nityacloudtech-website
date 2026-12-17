"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

import { THEME_STORAGE_KEY } from "./theme-script";

export type ThemeMode = "light" | "dark" | "system";

type ThemeContextValue = {
  mode: ThemeMode;
  resolved: "light" | "dark";
  setMode: (mode: ThemeMode) => void;
};

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

function systemTheme(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function apply(mode: ThemeMode): "light" | "dark" {
  const resolved = mode === "system" ? systemTheme() : mode;
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved;
  return resolved;
}

/**
 * Only the product surfaces are theme-aware. The public marketing/auth pages
 * are a fixed light design and must never be inverted by the dark-mode layer.
 */
function isThemeAwarePath(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/instructor") ||
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/student") ||
    pathname.startsWith("/change-password")
  );
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const themeAware = isThemeAwarePath(pathname);
  const [mode, setModeState] = React.useState<ThemeMode>("system");
  const [resolved, setResolved] = React.useState<"light" | "dark">("light");

  // Sync React state with what the inline script already applied. Re-runs on
  // every navigation so a client-side jump from a dark portal back to the
  // marketing site always restores the readable light palette.
  React.useEffect(() => {
    const stored = (window.localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode | null) ?? "system";
    setModeState(stored);
    setResolved(apply(themeAware ? stored : "light"));
  }, [themeAware]);

  // Follow the OS only where theming is allowed and the mode is "system".
  React.useEffect(() => {
    if (!themeAware || mode !== "system") return;
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => setResolved(apply("system"));
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, [mode, themeAware]);

  const setMode = React.useCallback(
    (next: ThemeMode) => {
      setModeState(next);
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
      setResolved(apply(themeAware ? next : "light"));
    },
    [themeAware]
  );

  const value = React.useMemo(() => ({ mode, resolved, setMode }), [mode, resolved, setMode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = React.useContext(ThemeContext);
  if (!context) {
    return { mode: "system", resolved: "light", setMode: () => undefined };
  }
  return context;
}
