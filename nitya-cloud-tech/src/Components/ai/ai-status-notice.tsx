"use client";

import { useEffect, useState } from "react";
import { Alert } from "@/Components/ui";

type Status = "loading" | "ready" | "local_fallback" | "unconfigured" | "unknown";

/**
 * Explains whether live DeepSeek AI or Local Offline Mode is active.
 */
export function AiStatusNotice() {
  const [status, setStatus] = useState<Status>("loading");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/public-config", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("offline"))))
      .then((body: { ai?: { configured?: boolean; local_fallback?: boolean } }) => {
        if (cancelled) return;
        if (body?.ai?.configured) setStatus("ready");
        else if (body?.ai?.local_fallback) setStatus("local_fallback");
        else setStatus("unconfigured");
      })
      .catch(() => {
        if (!cancelled) setStatus("unknown");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (status === "loading" || status === "ready") return null;

  if (status === "local_fallback") {
    return (
      <Alert tone="warning" title="Demo / Local Mode active (Not real AI)">
        No DeepSeek API key is configured. Resume parsing, editing, ATS estimates, PDF/DOCX
        exports, and local mock interviews use deterministic demo responses offline — never live
        AI. Add <code>DEEPSEEK_API_KEY</code> in <code>backend/.env</code> when ready.
      </Alert>
    );
  }

  if (status === "unconfigured") {
    return (
      <Alert tone="warning" title="AI generation is not configured">
        Resume upload, PDF/DOCX extraction, ATS estimates and every course feature work without a
        provider key. Live AI-written summaries and interview evaluation require an administrator to
        configure DeepSeek.
      </Alert>
    );
  }

  return (
    <Alert tone="info" title="AI status unavailable">
      The platform could not reach the backend API. Local browser preview features still work.
    </Alert>
  );
}
