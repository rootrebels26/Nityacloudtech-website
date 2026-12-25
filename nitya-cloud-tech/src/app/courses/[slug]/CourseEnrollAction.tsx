"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle, Loader2 } from "lucide-react";

type EnrollmentItem = {
  slug?: string;
  course_slug?: string;
};

export default function CourseEnrollAction({
  courseSlug,
  courseType,
}: {
  courseSlug: string;
  courseType: string;
}) {
  const [state, setState] = useState<"loading" | "guest" | "enrolled" | "ready">("loading");

  const purchaseHref = `/courses/${encodeURIComponent(courseSlug)}/purchase?type=${encodeURIComponent(courseType)}`;
  const courseRoomHref = `/dashboard/courses/${encodeURIComponent(courseSlug)}`;

  useEffect(() => {
    let active = true;
    fetch("/api/session", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return null;
        return res.json().catch(() => null);
      })
      .then(async (sess: { success?: boolean; user?: { email?: string } } | null) => {
        if (!active) return;
        if (!sess?.success || !sess.user?.email) {
          setState("guest");
          return;
        }
        const enrRes = await fetch("/api/user/proxy/enrollments", {
          cache: "no-store",
        }).catch(() => null);
        if (enrRes?.ok) {
          const enrJson = (await enrRes.json().catch(() => ({}))) as {
            items?: EnrollmentItem[];
          };
          const alreadyEnrolled = (enrJson.items ?? []).some(
            (item) => (item.slug || item.course_slug) === courseSlug,
          );
          if (active && alreadyEnrolled) {
            setState("enrolled");
            return;
          }
        }
        if (active) setState("ready");
      })
      .catch(() => {
        if (active) setState("guest");
      });
    return () => {
      active = false;
    };
  }, [courseSlug]);

  if (state === "loading") {
    return (
      <div className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-[#111111]/15 bg-white/70 px-5 py-3 text-xs font-semibold text-[#4A4A5A]">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Checking enrollment status...</span>
      </div>
    );
  }

  if (state === "enrolled") {
    return (
      <div className="mt-5 space-y-2.5">
        <div className="flex items-center justify-center gap-1.5 rounded-xl border border-[#16A34A] bg-[#DCFCE7] px-3 py-2 text-xs font-bold text-[#166534]">
          <CheckCircle size={14} />
          <span>You are already enrolled</span>
        </div>
        <Link
          href={courseRoomHref}
          className="y2k-btn-accent inline-flex w-full items-center justify-center gap-2 px-5 py-3 text-sm"
        >
          <span>Go to Course</span>
          <ArrowRight size={15} />
        </Link>
      </div>
    );
  }

  if (state === "ready") {
    return (
      <Link
        href={purchaseHref}
        className="y2k-btn-accent mt-5 inline-flex w-full items-center justify-center gap-2 px-5 py-3 text-sm"
      >
        <span>Proceed to Payment</span>
        <ArrowRight size={15} />
      </Link>
    );
  }

  const loginToPurchaseHref = `/login?next=${encodeURIComponent(purchaseHref)}`;

  return (
    <>
      <Link
        href={loginToPurchaseHref}
        className="y2k-btn-accent mt-5 inline-flex w-full items-center justify-center gap-2 px-5 py-3 text-sm"
      >
        <span>Proceed to Payment</span>
        <ArrowRight size={15} />
      </Link>
      <Link
        href={loginToPurchaseHref}
        className="mt-3 block text-center text-xs font-bold text-[#4361EE] hover:underline"
      >
        Sign in or create an account to continue
      </Link>
    </>
  );
}
