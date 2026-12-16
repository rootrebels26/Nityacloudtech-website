"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";

export default function PlanActionButton({
  planSlug,
  planName,
}: {
  planSlug: string;
  planName: string;
}) {
  const router = useRouter();
  const [checking, setChecking] = useState(false);

  const handleChoose = async () => {
    setChecking(true);
    const purchasePath = `/ai-interview-kit/purchase?plan=${encodeURIComponent(planSlug)}`;
    try {
      const res = await fetch("/api/session", { cache: "no-store" });
      const json = (res.ok ? await res.json().catch(() => null) : null) as
        | { success?: boolean; user?: { email?: string } }
        | null;
      if (json?.success && json.user?.email) {
        router.push(purchasePath);
      } else {
        router.push(`/login?next=${encodeURIComponent(purchasePath)}`);
      }
    } catch {
      router.push(`/login?next=${encodeURIComponent(purchasePath)}`);
    } finally {
      setChecking(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleChoose}
      disabled={checking}
      className="y2k-btn-accent mt-6 inline-flex w-full items-center justify-center gap-2 px-4 py-3 text-sm font-bold disabled:opacity-70"
    >
      {checking ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Checking account...</span>
        </>
      ) : (
        <>
          <span>Choose {planName}</span>
          <ArrowRight className="h-4 w-4" />
        </>
      )}
    </button>
  );
}
