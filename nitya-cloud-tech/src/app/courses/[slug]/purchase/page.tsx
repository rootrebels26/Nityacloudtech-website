"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import Script from "next/script";
import { motion } from "framer-motion";
import {
  ArrowRight,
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

type AuthStep = "email" | "login" | "register";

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

  // Email-first auth step (for unauthenticated visitors; no OTP before payment)
  const [authStep, setAuthStep] = useState<AuthStep>("email");
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [regName, setRegName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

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

  const [smtpRecovery, setSmtpRecovery] = useState<{
    orderRef: string;
    emailSent: boolean;
  } | null>(null);
  const [resendBusy, setResendBusy] = useState(false);
  const [resendMsg, setResendMsg] = useState<string | null>(null);

  const checkAlreadyEnrolled = async () => {
    const enrRes = await fetch("/api/user/proxy/enrollments", { cache: "no-store" }).catch(() => null);
    if (enrRes?.ok) {
      const enrJson = (await enrRes.json().catch(() => ({}))) as {
        items?: Array<{ slug?: string; course_slug?: string }>;
      };
      return (enrJson.items ?? []).some(
        (item) => (item.slug || item.course_slug) === slug,
      );
    }
    return false;
  };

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

        if (!user?.email) {
          const nextUrl = `/courses/${encodeURIComponent(slug)}/purchase?type=${encodeURIComponent(courseType)}`;
          router.replace(`/login?next=${encodeURIComponent(nextUrl)}`);
          return;
        }

        if (await checkAlreadyEnrolled()) {
          router.replace(`/dashboard/courses/${encodeURIComponent(slug)}`);
          return;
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

  const handleCheckEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const clean = emailInput.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setAuthError("Please enter a valid email address.");
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch("/api/session/check-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: clean }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        exists?: boolean;
        error?: { message?: string };
      };
      if (!res.ok) {
        setAuthError(json.error?.message || "Could not check email right now.");
        return;
      }
      setAuthStep(json.exists ? "login" : "register");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleExistingLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!passwordInput) {
      setAuthError("Please enter your password.");
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailInput.trim().toLowerCase(), password: passwordInput }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
        user?: { email: string; name?: string };
      };
      if (!res.ok || !json.success || !json.user) {
        setAuthError(json.message || "Incorrect email or password.");
        return;
      }
      if (await checkAlreadyEnrolled()) {
        router.replace(`/dashboard/courses/${encodeURIComponent(slug)}`);
        return;
      }
      setStudent({
        name: json.user.name || json.user.email.split("@")[0],
        email: json.user.email,
        phone: "",
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleNewRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const name = regName.trim();
    const cleanEmail = emailInput.trim().toLowerCase();
    const phone = regPhone.trim();
    if (name.length < 2) {
      setAuthError("Please enter your full name.");
      return;
    }
    if (phone.length < 6) {
      setAuthError("Please enter a valid mobile number.");
      return;
    }
    if (regPassword.length < 8) {
      setAuthError("Password must be at least 8 characters.");
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch("/api/session/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: name,
          email: cleanEmail,
          phone,
          password: regPassword,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
        user?: { email: string; name?: string; phone?: string };
      };
      if (!res.ok || !json.success || !json.user) {
        setAuthError(json.message || "Could not complete registration.");
        return;
      }
      setStudent({
        name: json.user.name || name,
        email: json.user.email,
        phone: json.user.phone || phone,
      });
    } finally {
      setAuthBusy(false);
    }
  };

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
        setVerifying(true);
        const freeRes = await fetch(
          `/api/user/proxy/orders/${encodeURIComponent(order.order_ref)}/complete-free`,
          { method: "POST" },
        );
        const freeJson = (await freeRes.json().catch(() => ({}))) as {
          confirmation_email_sent?: boolean;
          error?: { message?: string };
        };
        setVerifying(false);
        if (!freeRes.ok) {
          setError(freeJson.error?.message || "Could not complete free enrollment.");
          setBusy(false);
          return;
        }
        if (freeJson.confirmation_email_sent === false) {
          setSmtpRecovery({ orderRef: order.order_ref, emailSent: false });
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
          setVerifying(true);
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
            const verifyJson = (await verifyRes.json().catch(() => ({}))) as {
              confirmation_email_sent?: boolean;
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
            if (verifyJson.confirmation_email_sent === false) {
              setSmtpRecovery({ orderRef: order.order_ref!, emailSent: false });
              return;
            }
            router.replace(`/dashboard/courses/${encodeURIComponent(course.slug)}`);
          } catch {
            setVerifying(false);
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

  const handleResendConfirmation = async () => {
    if (!smtpRecovery || resendBusy) return;
    setResendBusy(true);
    setResendMsg(null);
    try {
      const res = await fetch(
        `/api/user/proxy/orders/${encodeURIComponent(smtpRecovery.orderRef)}/resend-confirmation`,
        { method: "POST" },
      );
      const json = (await res.json().catch(() => ({}))) as { sent?: boolean };
      if (res.ok && json.sent) {
        setSmtpRecovery({ ...smtpRecovery, emailSent: true });
        setResendMsg("Confirmation email sent!");
      } else {
        setResendMsg("Email service is still busy, but your course access is already active.");
      }
    } finally {
      setResendBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#FAF8FF] px-6 py-16 text-[#111111] y2k-artboard-grid">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />

      {verifying && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#FAF8FF]/95 backdrop-blur-sm">
          <div className="y2k-card flex flex-col items-center gap-4 px-10 py-8 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-[#6D28D9]" />
            <p className="font-jakarta text-lg font-extrabold text-[#111111]">
              Verifying payment &amp; unlocking your course...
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
            {smtpRecovery ? "Enrollment Confirmed!" : "Complete Course Enrollment"}
          </h1>
          <p className="mb-7 text-center text-sm text-[#4A4A5A]">
            {smtpRecovery
              ? "Your payment is verified and your course is unlocked."
              : student
                ? "Review your course details and complete payment."
                : "Enter your email to continue — no OTP required before payment."}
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
          ) : smtpRecovery ? (
            <div className="space-y-4">
              <div className="rounded-xl border-[1.5px] border-[#16A34A] bg-[#DCFCE7] p-5 text-sm text-[#166534]">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle size={18} />
                  <span>Enrolled in {course.title}</span>
                </div>
                <p className="mt-1 text-xs">
                  Order Reference: <span className="font-mono font-bold">{smtpRecovery.orderRef}</span>
                </p>
              </div>
              {!smtpRecovery.emailSent && (
                <div className="rounded-xl border border-[#111111]/20 bg-[#FAF8FF] p-4 text-xs text-[#4A4A5A]">
                  <p className="flex items-center gap-1.5 font-semibold text-[#111111]">
                    <Mail size={14} className="text-[#6D28D9]" />
                    Confirmation email could not be delivered right now, but your course is already active.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleResendConfirmation()}
                    disabled={resendBusy}
                    className="mt-2 rounded-lg border border-[#111111] bg-white px-3 py-1.5 font-bold text-[#111111] hover:bg-[#EDE9FE]"
                  >
                    {resendBusy ? "Sending..." : "Retry Confirmation Email"}
                  </button>
                  {resendMsg && <p className="mt-1 font-medium text-[#15803D]">{resendMsg}</p>}
                </div>
              )}
              <Link
                href={`/dashboard/courses/${encodeURIComponent(course.slug)}`}
                className="y2k-btn-accent inline-flex w-full items-center justify-center gap-2 px-6 py-4 text-base font-extrabold"
              >
                <span>Go to Course</span>
                <ArrowRight size={16} />
              </Link>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Course Summary Card */}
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

              {/* Email-first Auth or Logged-in Student */}
              {!student ? (
                <div className="rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] p-5 space-y-4">
                  {authStep === "email" && (
                    <form onSubmit={handleCheckEmail} className="space-y-3">
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#111111]">
                        Step 1: Enter your email address
                      </label>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          type="email"
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          placeholder="you@example.com"
                          required
                          className="flex-1 rounded-xl border-[1.5px] border-[#111111] bg-white px-4 py-2.5 text-sm text-[#111111] outline-none focus:border-[#6D28D9]"
                        />
                        <button
                          type="submit"
                          disabled={authBusy}
                          className="y2k-btn-accent inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-sm font-bold disabled:opacity-60"
                        >
                          {authBusy ? "Checking..." : "Continue"}
                          <ArrowRight size={14} />
                        </button>
                      </div>
                    </form>
                  )}

                  {authStep === "login" && (
                    <form onSubmit={handleExistingLogin} className="space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#111111]">
                          Welcome back! Sign in as <span className="text-[#6D28D9]">{emailInput}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setAuthStep("email");
                            setAuthError(null);
                            setPasswordInput("");
                          }}
                          className="font-bold text-[#6D28D9] hover:underline"
                        >
                          Change email
                        </button>
                      </div>
                      <input
                        type="password"
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        placeholder="Enter your password *"
                        required
                        className="w-full rounded-xl border-[1.5px] border-[#111111] bg-white px-4 py-2.5 text-sm text-[#111111] outline-none focus:border-[#6D28D9]"
                      />
                      <button
                        type="submit"
                        disabled={authBusy}
                        className="y2k-btn-accent w-full py-2.5 text-sm font-bold disabled:opacity-60"
                      >
                        {authBusy ? "Signing in..." : "Sign in & Continue to Payment"}
                      </button>
                    </form>
                  )}

                  {authStep === "register" && (
                    <form onSubmit={handleNewRegister} className="space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#111111]">
                          Create Student Account ({emailInput})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setAuthStep("email");
                            setAuthError(null);
                          }}
                          className="font-bold text-[#6D28D9] hover:underline"
                        >
                          Change email
                        </button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input
                          type="text"
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          placeholder="Full Name *"
                          required
                          className="rounded-xl border-[1.5px] border-[#111111] bg-white px-4 py-2.5 text-sm text-[#111111] outline-none focus:border-[#6D28D9]"
                        />
                        <input
                          type="tel"
                          value={regPhone}
                          onChange={(e) => setRegPhone(e.target.value)}
                          placeholder="Mobile Number *"
                          required
                          className="rounded-xl border-[1.5px] border-[#111111] bg-white px-4 py-2.5 text-sm text-[#111111] outline-none focus:border-[#6D28D9]"
                        />
                      </div>
                      <input
                        type="password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Create Password (min 8 chars) *"
                        minLength={8}
                        required
                        className="w-full rounded-xl border-[1.5px] border-[#111111] bg-white px-4 py-2.5 text-sm text-[#111111] outline-none focus:border-[#6D28D9]"
                      />
                      <button
                        type="submit"
                        disabled={authBusy}
                        className="y2k-btn-accent w-full py-2.5 text-sm font-bold disabled:opacity-60"
                      >
                        {authBusy ? "Creating account..." : "Continue to Payment"}
                      </button>
                    </form>
                  )}

                  {authError && (
                    <div className="rounded-xl border border-[#DC2626] bg-[#FEE2E2] px-3 py-2 text-xs font-semibold text-[#991B1B]">
                      {authError}
                    </div>
                  )}
                </div>
              ) : (
                <>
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
                </>
              )}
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
