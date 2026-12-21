"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import Script from "next/script";
import { motion } from "framer-motion";
import {
  BookOpen,
  CheckCircle,
  Loader2,
  Sparkles,
  Tag,
  X,
} from "lucide-react";

type CourseInfo = {
  slug: string;
  title: string;
  type: string;
  charge_price: number;
  duration: string | null;
};

function CoursePurchaseContent() {
  const router = useRouter();
  const params = useParams();
  const search = useSearchParams();
  const rawSlug = typeof params.slug === "string" ? params.slug : "";
  const slug = (() => {
    try {
      return decodeURIComponent(rawSlug);
    } catch {
      return rawSlug;
    }
  })();
  const courseType = search.get("type") || "live";

  const [loadingPage, setLoadingPage] = useState(true);
  const [student, setStudent] = useState<{
    name: string;
    email: string;
    phone: string;
  } | null>(null);
  const [course, setCourse] = useState<CourseInfo | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [couponMessage, setCouponMessage] = useState("");
  const [couponStatus, setCouponStatus] = useState<"success" | "error" | "">("");
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const [busy, setBusy] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const nextUrl = `/courses/${encodeURIComponent(slug)}/purchase?type=${encodeURIComponent(courseType)}`;

    Promise.all([
      fetch("/api/session", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/user/proxy/enrollments", { cache: "no-store" }).catch(() => null),
      fetch(`/api/public-course?slug=${encodeURIComponent(slug)}&type=${encodeURIComponent(courseType)}`, {
        cache: "no-store",
      }).catch(() => null),
    ])
      .then(async ([sess, enrRes, courseRes]) => {
        if (!active) return;
        const user = (sess as { success?: boolean; user?: { email?: string; full_name?: string; phone?: string } } | null)?.user;
        if (!user?.email) {
          router.replace(`/login?next=${encodeURIComponent(nextUrl)}`);
          return;
        }

        if (enrRes?.ok) {
          const enrJson = (await enrRes.json().catch(() => ({}))) as {
            items?: Array<{ slug?: string; course_slug?: string }>;
          };
          const alreadyEnrolled = (enrJson.items ?? []).some(
            (item) => (item.slug || item.course_slug) === slug,
          );
          if (alreadyEnrolled) {
            router.replace(`/dashboard/courses/${encodeURIComponent(slug)}`);
            return;
          }
        }

        setStudent({
          name: (user.full_name || user.email.split("@")[0] || "Student").trim(),
          email: user.email,
          phone: (user.phone || "").trim(),
        });

        if (courseRes?.ok) {
          const cBody = (await courseRes.json().catch(() => null)) as
            | CourseInfo
            | { item?: CourseInfo }
            | null;
          const resolved = cBody && "item" in cBody && cBody.item ? cBody.item : (cBody as CourseInfo | null);
          if (resolved?.slug) setCourse(resolved);
          else setPageError("Course not found.");
        } else {
          setPageError("Could not load course details.");
        }
      })
      .finally(() => {
        if (active) setLoadingPage(false);
      });

    return () => {
      active = false;
    };
  }, [slug, courseType, router]);

  const baseAmount = course ? Number(course.charge_price) : 0;
  const finalAmount = Math.max(0, baseAmount - discountAmount);

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponMessage("Please enter a coupon code.");
      setCouponStatus("error");
      return;
    }
    if (!course) return;

    setApplyingCoupon(true);
    setCouponMessage("");
    try {
      const res = await fetch("/api/user/proxy/orders/preview-coupon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          course_slug: course.slug,
          course_type: course.type,
          coupon_code: code,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        valid?: boolean;
        code?: string;
        discount?: number;
        final_price?: number;
        error?: { message?: string };
      };
      if (!res.ok || !json.valid) {
        setCouponStatus("error");
        setCouponMessage(json.error?.message || "Invalid or inapplicable coupon code.");
        return;
      }
      setAppliedCoupon(json.code || code);
      setDiscountAmount(Number(json.discount || 0));
      setCouponStatus("success");
      setCouponMessage(
        `Coupon "${json.code || code}" applied! Price updated to ₹${Number(json.final_price ?? 0).toLocaleString("en-IN")}.`,
      );
    } catch {
      setCouponStatus("error");
      setCouponMessage("Could not verify coupon right now.");
    } finally {
      setApplyingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setDiscountAmount(0);
    setCouponInput("");
    setCouponMessage("");
    setCouponStatus("");
  };

  const handlePurchase = async () => {
    if (!course || !student) return;
    setError(null);
    setBusy(true);
    try {
      const orderRes = await fetch("/api/user/proxy/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          course_slugs: [course.slug],
          course_type: course.type,
          coupon_code: appliedCoupon || undefined,
        }),
      });
      const order = (await orderRes.json().catch(() => ({}))) as {
        order_ref?: string;
        free_checkout?: boolean;
        razorpay_order_id?: string | null;
        amount?: number;
        key_id?: string | null;
        error?: { message?: string };
      };

      if (!orderRes.ok || !order.order_ref) {
        setError(order.error?.message || "Could not create your order.");
        setBusy(false);
        return;
      }

      if (order.free_checkout) {
        setRedirecting(true);
        const freeRes = await fetch(
          `/api/user/proxy/orders/${encodeURIComponent(order.order_ref)}/complete-free`,
          { method: "POST" },
        );
        if (!freeRes.ok) {
          setRedirecting(false);
          setError("Could not complete free enrollment. Please try again.");
          setBusy(false);
          return;
        }
        router.replace(`/dashboard/courses/${encodeURIComponent(course.slug)}`);
        return;
      }

      const RazorpayCtor = (
        window as unknown as {
          Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
        }
      ).Razorpay;
      if (!RazorpayCtor) {
        setError("Payment gateway is still loading. Please try again.");
        setBusy(false);
        return;
      }

      const rzp = new RazorpayCtor({
        key: order.key_id || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount: order.amount,
        currency: "INR",
        name: "Nitya CloudTech",
        description: course.title,
        order_id: order.razorpay_order_id,
        prefill: {
          name: student.name,
          email: student.email,
          contact: student.phone || undefined,
        },
        theme: { color: "#6D28D9" },
        handler: async (resp: {
          razorpay_payment_id: string;
          razorpay_order_id: string;
          razorpay_signature: string;
        }) => {
          setRedirecting(true);
          try {
            const verifyRes = await fetch("/api/user/proxy/payments/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                order_ref: order.order_ref,
                razorpay_order_id: resp.razorpay_order_id,
                razorpay_payment_id: resp.razorpay_payment_id,
                razorpay_signature: resp.razorpay_signature,
              }),
            });
            if (!verifyRes.ok) {
              setRedirecting(false);
              setError("Payment verification failed. Contact support with your payment ID.");
              return;
            }
            router.replace(`/dashboard/courses/${encodeURIComponent(course.slug)}`);
          } catch {
            setRedirecting(false);
            setError("Payment succeeded, but confirmation failed. Check My Courses.");
          }
        },
      });
      rzp.open();
    } catch {
      setError("Checkout is temporarily unavailable. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#FAF8FF] px-6 py-16 text-[#111111] y2k-artboard-grid">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />

      {redirecting && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#FAF8FF]/95 backdrop-blur-sm">
          <div className="y2k-card flex flex-col items-center gap-4 px-10 py-8 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-[#6D28D9]" />
            <p className="font-jakarta text-lg font-extrabold text-[#111111]">
              Unlocking your course room...
            </p>
          </div>
        </div>
      )}

      <motion.div
        initial={{ opacity: 0, y: 36 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="relative z-10 w-full max-w-2xl"
      >
        <div className="y2k-card relative p-8 md:p-10">
          <Link
            href={`/courses/${encodeURIComponent(slug)}?type=${encodeURIComponent(courseType)}`}
            aria-label="Back to course"
            className="absolute right-6 top-6 flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[#111111] bg-[#FAF8FF] text-[#111111] hover:bg-[#FEE2E2]"
          >
            <X size={18} />
          </Link>

          <div className="mb-6 flex justify-center">
            <div className="font-y2k-mono flex items-center gap-2 rounded-full border border-[#111111] bg-[#7CFF00] px-5 py-1.5 text-xs font-bold uppercase text-[#111111]">
              <Sparkles size={15} />
              Course Enrollment
            </div>
          </div>

          <h1 className="font-jakarta mb-2 text-center text-3xl font-extrabold text-[#111111]">
            Complete Course Enrollment
          </h1>
          <p className="mb-7 text-center text-sm text-[#4A4A5A]">
            Your registered account details are loaded automatically. Apply a coupon code if available.
          </p>

          {loadingPage ? (
            <div className="rounded-xl border border-[#111111]/20 bg-[#FAF8FF] p-6 text-center text-sm text-[#4A4A5A]">
              Checking enrollment status...
            </div>
          ) : pageError || !course ? (
            <div className="rounded-xl border border-[#DC2626] bg-[#FEE2E2] p-5 text-center text-sm text-[#991B1B]">
              {pageError || "Course not found."}{" "}
              <Link href="/courses" className="font-bold underline">
                Browse courses
              </Link>
            </div>
          ) : (
            <div className="space-y-5">
              {student && (
                <div className="rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#6D28D9]">
                        Registered Student Details
                      </p>
                      <p className="mt-1 text-base font-bold text-[#111111]">{student.name}</p>
                      <p className="text-sm text-[#4A4A5A]">
                        {student.email}
                        {student.phone ? ` · ${student.phone}` : ""}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#16A34A] bg-[#DCFCE7] px-3 py-1 text-xs font-bold text-[#166534]">
                      <CheckCircle size={13} />
                      Verified Account
                    </span>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between rounded-xl border-[1.5px] border-[#111111] bg-[#F3ECFF] px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <BookOpen className="h-5 w-5 text-[#6D28D9]" />
                  <div>
                    <div className="font-semibold text-[#111111]">{course.title}</div>
                    {course.duration && (
                      <div className="text-xs text-[#4A4A5A]">{course.duration}</div>
                    )}
                  </div>
                </div>
                <div className="font-jakarta text-lg font-extrabold text-[#111111]">
                  ₹{baseAmount.toLocaleString("en-IN")}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6D28D9]" size={18} />
                    <input
                      type="text"
                      placeholder="Enter Coupon Code"
                      value={couponInput}
                      disabled={!!appliedCoupon}
                      onChange={(e) => {
                        setCouponInput(e.target.value);
                        setCouponMessage("");
                      }}
                      className="w-full rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] py-3.5 pl-12 pr-4 uppercase text-[#111111] outline-none placeholder:normal-case placeholder:text-[#6B6B7A] focus:ring-2 focus:ring-[#C9B3FF] disabled:opacity-60"
                    />
                  </div>
                  {appliedCoupon ? (
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      className="rounded-xl border border-[#DC2626] bg-[#FEE2E2] px-5 font-bold text-[#991B1B]"
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      disabled={applyingCoupon}
                      className="y2k-btn-secondary px-6 text-sm disabled:opacity-60"
                    >
                      {applyingCoupon ? "Checking..." : "Apply"}
                    </button>
                  )}
                </div>

                {couponMessage && (
                  <p
                    className={`flex items-center gap-1.5 text-sm font-medium ${
                      couponStatus === "success" ? "text-[#16A34A]" : "text-[#DC2626]"
                    }`}
                  >
                    {couponStatus === "success" && <CheckCircle size={16} />}
                    {couponMessage}
                  </p>
                )}
              </div>

              {appliedCoupon && (
                <div className="flex items-center justify-between rounded-xl border border-[#16A34A] bg-[#DCFCE7] px-4 py-3 text-sm font-semibold text-[#166534]">
                  <span>Discount Applied ({appliedCoupon}):</span>
                  <span className="font-bold">-₹{discountAmount.toLocaleString("en-IN")}</span>
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-[#DC2626] bg-[#FEE2E2] px-4 py-3 text-sm font-medium text-[#991B1B]">
                  {error}
                </div>
              )}

              <motion.button
                type="button"
                onClick={handlePurchase}
                disabled={busy || redirecting}
                className="y2k-btn-accent flex w-full items-center justify-center gap-3 py-4 text-base disabled:cursor-not-allowed disabled:opacity-70"
              >
                {busy ? (
                  "Processing..."
                ) : finalAmount === 0 ? (
                  <span>Enroll Free Now</span>
                ) : (
                  <>
                    <span>Pay ₹{finalAmount.toLocaleString("en-IN")}</span>
                    {appliedCoupon && (
                      <span className="text-sm line-through text-[#111111]/60">
                        ₹{baseAmount.toLocaleString("en-IN")}
                      </span>
                    )}
                  </>
                )}
              </motion.button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

export default function CoursePurchasePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#FAF8FF] text-sm text-[#4A4A5A]">
          Loading checkout...
        </div>
      }
    >
      <CoursePurchaseContent />
    </Suspense>
  );
}
