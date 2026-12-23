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
  Mail,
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

  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [course, setCourse] = useState<CourseInfo | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [couponMessage, setCouponMessage] = useState("");
  const [couponStatus, setCouponStatus] = useState<"success" | "error" | "">("");
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const [busy, setBusy] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [guestSuccess, setGuestSuccess] = useState<{
    orderRef: string;
    email: string;
    linkingStatus: string;
    total: number;
  } | null>(null);
  const [resendMsg, setResendMsg] = useState<string | null>(null);
  const [resendBusy, setResendBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/session", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`/api/public-course?slug=${encodeURIComponent(slug)}&type=${encodeURIComponent(courseType)}`, {
        cache: "no-store",
      }).catch(() => null),
    ])
      .then(async ([sess, courseRes]) => {
        if (!active) return;
        const user = (sess as {
          success?: boolean;
          user?: { email?: string; full_name?: string; phone?: string };
        } | null)?.user;

        if (user?.email) {
          const enrRes = await fetch("/api/user/proxy/enrollments", { cache: "no-store" }).catch(() => null);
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
        }

        if (courseRes?.ok) {
          const cBody = (await courseRes.json().catch(() => null)) as
            | CourseInfo
            | { item?: CourseInfo }
            | null;
          const resolved =
            cBody && "item" in cBody && cBody.item ? cBody.item : (cBody as CourseInfo | null);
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
  const apiBase = student ? "/api/user/proxy" : "/api/public/checkout";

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
      const res = await fetch(`${apiBase}/orders/preview-coupon`, {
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
    if (!course) return;
    setError(null);

    const activeName = student ? student.name : guestName.trim();
    const activeEmail = student ? student.email : guestEmail.trim().toLowerCase();
    const activePhone = student ? student.phone : guestPhone.trim();

    if (!student) {
      if (activeName.length < 2) {
        setError("Please enter your full name.");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(activeEmail)) {
        setError("Please enter a valid email address.");
        return;
      }
      if (activePhone.length < 6) {
        setError("Please enter a valid mobile number.");
        return;
      }
      if (!acceptedTerms) {
        setError("Please accept the Terms & Conditions and Privacy Policy to continue.");
        return;
      }
    }

    setBusy(true);
    try {
      const orderRes = await fetch(`${apiBase}/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          course_slugs: [course.slug],
          course_type: course.type,
          coupon_code: appliedCoupon || undefined,
          customer: student
            ? undefined
            : {
                full_name: activeName,
                email: activeEmail,
                phone: activePhone,
              },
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
        setVerifying(true);
        const freeRes = await fetch(
          `${apiBase}/orders/${encodeURIComponent(order.order_ref)}/complete-free`,
          { method: "POST" },
        );
        const freeJson = (await freeRes.json().catch(() => ({}))) as {
          account_linking_status?: string;
          error?: { message?: string };
        };
        setVerifying(false);
        if (!freeRes.ok) {
          setError(freeJson.error?.message || "Could not complete free enrollment.");
          setBusy(false);
          return;
        }
        if (student) {
          router.replace(`/dashboard/courses/${encodeURIComponent(course.slug)}`);
        } else {
          setGuestSuccess({
            orderRef: order.order_ref,
            email: activeEmail,
            linkingStatus: freeJson.account_linking_status || "pending_activation",
            total: 0,
          });
        }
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
          name: activeName,
          email: activeEmail,
          contact: activePhone || undefined,
        },
        theme: { color: "#6D28D9" },
        handler: async (resp: {
          razorpay_payment_id: string;
          razorpay_order_id: string;
          razorpay_signature: string;
        }) => {
          setVerifying(true);
          try {
            const verifyRes = await fetch(`${apiBase}/payments/verify`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                order_ref: order.order_ref,
                razorpay_order_id: resp.razorpay_order_id,
                razorpay_payment_id: resp.razorpay_payment_id,
                razorpay_signature: resp.razorpay_signature,
              }),
            });
            const verifyJson = (await verifyRes.json().catch(() => ({}))) as {
              account_linking_status?: string;
              error?: { message?: string };
            };
            setVerifying(false);
            if (!verifyRes.ok) {
              setError(
                verifyJson.error?.message ||
                  "Payment verification failed. Contact support with your payment ID.",
              );
              return;
            }
            if (student) {
              router.replace(`/dashboard/courses/${encodeURIComponent(course.slug)}`);
            } else {
              setGuestSuccess({
                orderRef: order.order_ref!,
                email: activeEmail,
                linkingStatus: verifyJson.account_linking_status || "pending_activation",
                total: finalAmount,
              });
            }
          } catch {
            setVerifying(false);
            setError("Payment succeeded, but confirmation failed. Use your order reference to recover access.");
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

  const handleResendActivation = async () => {
    if (!guestSuccess || resendBusy || cooldown > 0) return;
    setResendBusy(true);
    setResendMsg(null);
    try {
      const res = await fetch("/api/public/checkout/guest-checkout/resend-activation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: guestSuccess.email,
          order_ref: guestSuccess.orderRef,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        message?: string;
        error?: { message?: string };
      };
      if (!res.ok) {
        setResendMsg(json.error?.message || "Please wait before requesting again.");
      } else {
        setResendMsg(json.message || "Activation email sent.");
        setCooldown(60);
      }
    } finally {
      setResendBusy(false);
    }
  };

  const nextUrl = `/courses/${encodeURIComponent(slug)}/purchase?type=${encodeURIComponent(courseType)}`;

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#FAF8FF] px-6 py-16 text-[#111111] y2k-artboard-grid">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />

      {verifying && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#FAF8FF]/95 backdrop-blur-sm">
          <div className="y2k-card flex flex-col items-center gap-4 px-10 py-8 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-[#6D28D9]" />
            <p className="font-jakarta text-lg font-extrabold text-[#111111]">
              Verifying payment &amp; preparing your access...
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
            {guestSuccess ? "Payment Confirmed!" : "Complete Course Enrollment"}
          </h1>
          <p className="mb-7 text-center text-sm text-[#4A4A5A]">
            {guestSuccess
              ? "Your payment has been verified securely."
              : student
                ? "Your registered account details are loaded automatically."
                : "Enroll directly as a guest — no account required before payment."}
          </p>

          {loadingPage ? (
            <div className="rounded-xl border border-[#111111]/20 bg-[#FAF8FF] p-6 text-center text-sm text-[#4A4A5A]">
              Loading course checkout...
            </div>
          ) : pageError || !course ? (
            <div className="rounded-xl border border-[#DC2626] bg-[#FEE2E2] p-5 text-center text-sm text-[#991B1B]">
              {pageError || "Course not found."}{" "}
              <Link href="/courses" className="font-bold underline">
                Browse courses
              </Link>
            </div>
          ) : guestSuccess ? (
            <div className="space-y-5">
              <div className="rounded-xl border-[1.5px] border-[#16A34A] bg-[#DCFCE7] p-5 text-sm text-[#166534]">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle size={18} />
                  <span>Enrollment verified for {course.title}</span>
                </div>
                <p className="mt-2 text-xs">
                  Order Reference: <span className="font-mono font-bold">{guestSuccess.orderRef}</span> · Amount Paid:{" "}
                  <span className="font-bold">₹{guestSuccess.total.toLocaleString("en-IN")}</span>
                </p>
              </div>

              <div className="rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] p-5 space-y-3 text-sm">
                <div className="flex items-center gap-2 font-bold text-[#111111]">
                  <Mail size={16} className="text-[#6D28D9]" />
                  <span>
                    {guestSuccess.linkingStatus === "pending_existing_link"
                      ? "Link Purchase to Your Existing Account"
                      : "Activate Your Student Account"}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#4A4A5A]">
                  {guestSuccess.linkingStatus === "pending_existing_link"
                    ? `We sent a verification link to ${guestSuccess.email}. Open it to verify your existing account and unlock this course in your dashboard.`
                    : `We sent a single-use activation link to ${guestSuccess.email}. Open the link within 24 hours to set your password and access your student dashboard.`}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleResendActivation()}
                    disabled={resendBusy || cooldown > 0}
                    className="rounded-xl border-[1.5px] border-[#111111] bg-white px-4 py-2 text-xs font-bold text-[#111111] hover:bg-[#EDE9FE] disabled:opacity-50"
                  >
                    {resendBusy
                      ? "Sending..."
                      : cooldown > 0
                        ? `Resend in ${cooldown}s`
                        : "Resend Activation Email"}
                  </button>
                  <Link
                    href="/login"
                    className="text-xs font-bold text-[#6D28D9] hover:underline"
                  >
                    Already activated? Sign in →
                  </Link>
                </div>
                {resendMsg ? (
                  <p className="text-xs font-medium text-[#15803D]">{resendMsg}</p>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {student ? (
                <div className="rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] p-4">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase text-[#15803D]">
                    <CheckCircle size={14} />
                    Signed in as
                  </div>
                  <p className="mt-1 text-sm font-bold text-[#111111]">{student.name}</p>
                  <p className="text-xs text-[#4A4A5A]">
                    {student.email}
                    {student.phone ? ` · ${student.phone}` : ""}
                  </p>
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#111111]">
                      Student Contact Details
                    </p>
                    <Link
                      href={`/login?next=${encodeURIComponent(nextUrl)}`}
                      className="text-xs font-bold text-[#6D28D9] hover:underline"
                    >
                      Existing student? Sign in
                    </Link>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="Full Name *"
                      className="rounded-xl border-[1.5px] border-[#111111] bg-white px-4 py-2.5 text-sm text-[#111111] outline-none focus:border-[#6D28D9]"
                      required
                    />
                    <input
                      type="tel"
                      value={guestPhone}
                      onChange={(e) => setGuestPhone(e.target.value)}
                      placeholder="Mobile Number *"
                      className="rounded-xl border-[1.5px] border-[#111111] bg-white px-4 py-2.5 text-sm text-[#111111] outline-none focus:border-[#6D28D9]"
                      required
                    />
                  </div>
                  <input
                    type="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    placeholder="Email Address (for activation & receipt) *"
                    className="w-full rounded-xl border-[1.5px] border-[#111111] bg-white px-4 py-2.5 text-sm text-[#111111] outline-none focus:border-[#6D28D9]"
                    required
                  />
                </div>
              )}

              <div className="rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="font-y2k-mono inline-flex items-center gap-1.5 rounded-full border border-[#111111] bg-[#EDE9FE] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#5B21B6]">
                      <BookOpen size={11} />
                      {course.type}
                    </span>
                    <h2 className="font-jakarta mt-2 text-lg font-extrabold text-[#111111]">
                      {course.title}
                    </h2>
                    {course.duration && (
                      <p className="text-xs text-[#4A4A5A]">{course.duration}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="font-jakarta text-2xl font-extrabold text-[#111111]">
                      ₹{finalAmount.toLocaleString("en-IN")}
                    </p>
                    {discountAmount > 0 && (
                      <p className="text-xs text-[#6B7280] line-through">
                        ₹{baseAmount.toLocaleString("en-IN")}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#111111]">
                  <Tag size={12} /> Coupon Code (Optional)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Enter coupon code"
                    disabled={Boolean(appliedCoupon)}
                    className="flex-1 rounded-xl border-[1.5px] border-[#111111] bg-white px-4 py-2.5 text-sm font-semibold uppercase text-[#111111] outline-none focus:border-[#6D28D9] disabled:opacity-60"
                  />
                  {appliedCoupon ? (
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      className="rounded-xl border-[1.5px] border-[#111111] bg-[#FEE2E2] px-4 py-2.5 text-xs font-bold text-[#991B1B]"
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleApplyCoupon()}
                      disabled={applyingCoupon}
                      className="rounded-xl border-[1.5px] border-[#111111] bg-[#EDE9FE] px-5 py-2.5 text-xs font-bold text-[#5B21B6] hover:bg-[#DDD6FE]"
                    >
                      {applyingCoupon ? "Checking..." : "Apply"}
                    </button>
                  )}
                </div>
                {couponMessage && (
                  <p
                    className={`mt-1.5 text-xs font-medium ${
                      couponStatus === "success" ? "text-[#15803D]" : "text-[#DC2626]"
                    }`}
                  >
                    {couponMessage}
                  </p>
                )}
              </div>

              {!student && (
                <label className="flex items-start gap-2.5 text-xs text-[#4A4A5A]">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#6D28D9]"
                  />
                  <span>
                    I accept the{" "}
                    <Link href="/terms" target="_blank" className="font-bold text-[#6D28D9] underline">
                      Terms &amp; Conditions
                    </Link>{" "}
                    and{" "}
                    <Link href="/privacy-policy" target="_blank" className="font-bold text-[#6D28D9] underline">
                      Privacy Policy
                    </Link>
                    .
                  </span>
                </label>
              )}

              {error && (
                <div className="rounded-xl border border-[#DC2626] bg-[#FEE2E2] px-4 py-3 text-xs font-semibold text-[#991B1B]">
                  {error}
                </div>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={() => void handlePurchase()}
                className="y2k-btn-accent flex w-full items-center justify-center gap-2 px-6 py-4 text-base font-extrabold disabled:opacity-60"
              >
                {busy ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>Preparing checkout...</span>
                  </>
                ) : finalAmount === 0 ? (
                  <span>Enroll Free Now</span>
                ) : (
                  <span>Pay ₹{finalAmount.toLocaleString("en-IN")} &amp; Enroll</span>
                )}
              </button>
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
