"use client";

import { useCallback, useEffect, useState } from "react";

export function useTabDetection(enabled = true) {
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [showWarning, setShowWarning] = useState(false);
  const [lastSwitchTime, setLastSwitchTime] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        setTabSwitchCount((prev) => prev + 1);
        setShowWarning(true);
        setLastSwitchTime(new Date().toLocaleTimeString());
      }
    };

    const handleWindowBlur = () => {
      if (!document.hidden) {
        setTabSwitchCount((prev) => prev + 1);
        setShowWarning(true);
        setLastSwitchTime(new Date().toLocaleTimeString());
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, [enabled]);

  const dismissWarning = useCallback(() => {
    setShowWarning(false);
  }, []);

  return {
    tabSwitchCount,
    showWarning,
    lastSwitchTime,
    dismissWarning,
  };
}
