"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import Script from "next/script";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Tag,
  UserCheck,
  X,
} from "lucide-react";

type CourseInfo = {
  slug: string;
  title: string;
  short_description?: string | null;
  type: string;
  instructor?: string | null;
  price?: number;
  discounted_price?: number | null;
  charge_price: number;
  duration?: string | null;
  thumbnail?: string | null;
  validity_label?: string | null;
  features?: Array<string | Record<string, unknown>>;
  highlights?: Array<string | Record<string, unknown>>;
};

function toErrorText(val: unknown, fallback: string): string {
  if (typeof val === "string" && val.trim()) return val;
  if (val && typeof val === "object" && "message" in val && typeof (val as { message?: unknown }).message === "string") {
    return (val as { message: string }).message;
  }
  return fallback;
}

type AuthStep = "email" | "login" | "forgot" | "register";

type SuccessReceipt = {
  orderRef: string;
  studentName: string;
  courseTitle: string;
  paymentStatus: string;
  amountPaid: number;
  enrolledAt: string;
  validityLabel: string;
  emailSent: boolean;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9\s-]{8,16}$/;

function passwordStrength(pw: string): {
  valid: boolean;
  label: string;
  score: number;
} {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  if (pw.length < 8) return { valid: false, label: "Minimum 8 characters", score };
  if (score <= 2) return { valid: true, label: "Fair — add numbers or symbols", score };
  if (score === 3) return { valid: true, label: "Good password", score };
  return { valid: true, label: "Strong password", score };
}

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

  const draftKey = `nitya_checkout_draft_${slug}_${courseType}`;

  const [loadingPage, setLoadingPage] = useState(true);
  const [student, setStudent] = useState<{
    name: string;
    email: string;
    phone: string;
  } | null>(null);

  // Email-first auth states (no OTP before payment)
  const [authStep, setAuthStep] = useState<AuthStep>("email");
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [showLoginPw, setShowLoginPw] = useState(false);

  const [forgotOtp, setForgotOtp] = useState("");
  const [forgotNewPw, setForgotNewPw] = useState("");
  const [forgotConfirmPw, setForgotConfirmPw] = useState("");
  const [showForgotPw, setShowForgotPw] = useState(false);
  const [showForgotConfirmPw, setShowForgotConfirmPw] = useState(false);
  const [forgotInfo, setForgotInfo] = useState<string | null>(null);

  const [regName, setRegName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [showRegPw, setShowRegPw] = useState(false);
  const [showRegConfirmPw, setShowRegConfirmPw] = useState(false);

  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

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

  const [successReceipt, setSuccessReceipt] = useState<SuccessReceipt | null>(null);
  const [resendBusy, setResendBusy] = useState(false);
  const [resendMsg, setResendMsg] = useState<string | null>(null);

  const checkAlreadyEnrolled = async () => {
    const enrRes = await fetch("/api/user/proxy/enrollments", {
      cache: "no-store",
    }).catch(() => null);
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

  // Restore non-sensitive draft across refreshes (never passwords/secrets)
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(draftKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        emailInput?: string;
        regName?: string;
        regPhone?: string;
        couponInput?: string;
      };
      if (parsed.emailInput) setEmailInput(parsed.emailInput);
      if (parsed.regName) setRegName(parsed.regName);
      if (parsed.regPhone) setRegPhone(parsed.regPhone);
      if (parsed.couponInput) setCouponInput(parsed.couponInput);
    } catch {
      // Ignore storage errors
    }
  }, [draftKey]);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        draftKey,
        JSON.stringify({ emailInput, regName, regPhone, couponInput }),
      );
    } catch {
      // Ignore storage errors
    }
  }, [draftKey, emailInput, regName, regPhone, couponInput]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/session", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch(
        `/api/public-course?slug=${encodeURIComponent(slug)}&type=${encodeURIComponent(courseType)}`,
        { cache: "no-store" },
      ).catch(() => null),
    ])
      .then(async ([sess, courseRes]) => {
        if (!active) return;

        if (courseRes?.ok) {
          const cBody = (await courseRes.json().catch(() => null)) as
            | CourseInfo
            | { item?: CourseInfo }
            | null;
          const resolved =
            cBody && "item" in cBody && cBody.item
              ? cBody.item
              : (cBody as CourseInfo | null);
          if (resolved?.slug) setCourse(resolved);
          else setPageError("Course not found.");
        } else {
          setPageError("Could not load course details.");
        }

        const user = (
          sess as {
            success?: boolean;
            user?: { email?: string; full_name?: string; phone?: string };
          } | null
        )?.user;

        if (user?.email) {
          if (await checkAlreadyEnrolled()) {
            router.replace(`/dashboard/courses/${encodeURIComponent(slug)}`);
            return;
          }
          setStudent({
            name: (user.full_name || user.email.split("@")[0] || "Student").trim(),
            email: user.email,
            phone: (user.phone || "").trim(),
          });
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
    setFieldErrors({});
    const clean = emailInput.trim().toLowerCase();
    setEmailInput(clean);
    if (!clean) {
      setFieldErrors({ email: "Email address is required." });
      return;
    }
    if (!EMAIL_RE.test(clean)) {
      setFieldErrors({ email: "Please enter a valid email address." });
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
        message?: string;
        error?: { message?: string };
      };
      if (!res.ok) {
        setAuthError(
          json.error?.message || json.message || "Could not verify email right now.",
        );
        return;
      }
      setAuthStep(json.exists ? "login" : "register");
    } catch {
      setAuthError("Network error while checking email. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleExistingLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setFieldErrors({});
    if (!passwordInput) {
      setFieldErrors({ password: "Please enter your password." });
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: emailInput.trim().toLowerCase(),
          password: passwordInput,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
        user?: { email: string; name?: string; phone?: string };
      };
      if (!res.ok || !json.success || !json.user) {
        setAuthError(json.message || "Incorrect password. Please try again.");
        return;
      }
      setPasswordInput("");
      if (await checkAlreadyEnrolled()) {
        router.replace(`/dashboard/courses/${encodeURIComponent(slug)}`);
        return;
      }
      setStudent({
        name: json.user.name || json.user.email.split("@")[0],
        email: json.user.email,
        phone: json.user.phone || "",
      });
    } catch {
      setAuthError("Could not sign in right now. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleStartCheckoutForgotOtp = async () => {
    setAuthError(null);
    setFieldErrors({});
    setForgotInfo(null);
    setAuthStep("forgot");
    setAuthBusy(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailInput.trim().toLowerCase() }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        message?: string;
        error?: { message?: string };
      };
      if (!res.ok) {
        setAuthError(json.error?.message || json.message || "Could not send OTP right now.");
        return;
      }
      setForgotInfo(
        json.message || "A 6-digit password reset OTP has been sent to your email.",
      );
    } catch {
      setAuthError("Could not send OTP right now. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCheckoutResetWithOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const errs: Record<string, string> = {};
    const cleanOtp = forgotOtp.trim();
    const cleanEmail = emailInput.trim().toLowerCase();

    if (!/^\d{6}$/.test(cleanOtp)) {
      errs.forgotOtp = "Enter the 6-digit OTP sent to your email.";
    }
    if (forgotNewPw.length < 8) {
      errs.forgotNewPw = "Password must be at least 8 characters.";
    }
    if (forgotNewPw !== forgotConfirmPw) {
      errs.forgotConfirmPw = "Passwords do not match.";
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setFieldErrors({});
    setAuthBusy(true);
    try {
      const resetRes = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: cleanEmail,
          otp: cleanOtp,
          new_password: forgotNewPw,
        }),
      });
      const resetJson = (await resetRes.json().catch(() => ({}))) as {
        message?: string;
        error?: { message?: string };
      };
      if (!resetRes.ok) {
        setAuthError(
          toErrorText(
            resetJson.error?.message ?? resetJson.message,
            "Invalid or expired OTP.",
          ),
        );
        return;
      }

      // Sign in automatically with the new password and continue straight to Payment
      const loginRes = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail, password: forgotNewPw }),
      });
      const loginJson = (await loginRes.json().catch(() => ({}))) as {
        success?: boolean;
        user?: { email: string; name?: string; phone?: string };
      };
      setForgotOtp("");
      setForgotNewPw("");
      setForgotConfirmPw("");
      if (loginRes.ok && loginJson.success && loginJson.user) {
        if (await checkAlreadyEnrolled()) {
          router.replace(`/dashboard/courses/${encodeURIComponent(slug)}`);
          return;
        }
        setStudent({
          name: loginJson.user.name || loginJson.user.email.split("@")[0],
          email: loginJson.user.email,
          phone: loginJson.user.phone || "",
        });
      } else {
        setAuthStep("login");
        setForgotInfo("Password updated! Enter your new password below.");
      }
    } catch {
      setAuthError("Could not reset password right now. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleNewRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const errs: Record<string, string> = {};
    const name = regName.trim();
    const cleanEmail = emailInput.trim().toLowerCase();
    const phone = regPhone.trim();
    const digitsOnly = phone.replace(/[^0-9]/g, "");
    const pwCheck = passwordStrength(regPassword);

    if (name.length < 2) {
      errs.regName = "Please enter your full name (at least 2 characters).";
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      errs.email = "Please enter a valid email address.";
    }
    if (!PHONE_RE.test(phone) || digitsOnly.length < 10 || digitsOnly.length > 15) {
      errs.regPhone = "Enter a valid mobile number (10-15 digits, e.g. +91 9876543210).";
    }
    if (!pwCheck.valid) {
      errs.regPassword = "Password must be at least 8 characters.";
    }
    if (regPassword !== regConfirmPassword) {
      errs.regConfirmPassword = "Passwords do not match.";
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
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
        setAuthError(json.message || "Could not create your account.");
        return;
      }
      setRegPassword("");
      setRegConfirmPassword("");
      setStudent({
        name: json.user.name || name,
        email: json.user.email,
        phone: json.user.phone || phone,
      });
    } catch {
      setAuthError("Registration failed due to a network error. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  };

  const originalPrice = course ? Number(course.price ?? course.charge_price) : 0;
  const baseChargePrice = course ? Number(course.charge_price) : 0;
  const launchDiscount = Math.max(0, originalPrice - baseChargePrice);
  const finalAmount = Math.max(0, baseChargePrice - discountAmount);

  const includedFeatures = useMemo(() => {
    if (!course) return [];
    const rawList =
      (course.features && course.features.length > 0
        ? course.features
        : course.highlights) ?? [];
    const normalized = rawList
      .map((item) => {
        if (typeof item === "string") return item.trim();
        if (item && typeof item === "object") {
          const obj = item as Record<string, unknown>;
          const candidate =
            obj.title ?? obj.label ?? obj.name ?? obj.text ?? obj.description;
          if (typeof candidate === "string") return candidate.trim();
        }
        return "";
      })
      .filter(Boolean);
    if (normalized.length > 0) return normalized.slice(0, 5);
    return [
      course.type === "recorded"
        ? "On-demand HD video lessons & group chat"
        : "Interactive live sessions & cohort group chat",
      "Hands-on real-world cloud & data projects",
      "Verified completion certificate",
      course.validity_label || "Full course access",
    ];
  }, [course]);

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
        `Coupon "${json.code || code}" applied! Payable amount: ₹${Number(json.final_price ?? 0).toLocaleString("en-IN")}.`,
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

  const showSuccess = (
    orderRef: string,
    paidAmount: number,
    emailSent: boolean,
    paidAt?: string | null,
  ) => {
    try {
      sessionStorage.removeItem(draftKey);
    } catch {
      // Ignore
    }
    setSuccessReceipt({
      orderRef,
      studentName: student?.name || "Student",
      courseTitle: course?.title || "Course",
      paymentStatus: paidAmount === 0 ? "Confirmed (Free)" : "Paid",
      amountPaid: paidAmount,
      enrolledAt: paidAt
        ? new Date(paidAt).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })
        : new Date().toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          }),
      validityLabel: course?.validity_label || "Lifetime Access",
      emailSent,
    });
  };

  const handlePurchase = async () => {
    if (!course || !student || busy) return;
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
          paid_at?: string | null;
          confirmation_email_sent?: boolean;
          error?: { message?: string };
        };
        setVerifying(false);
        setBusy(false);
        if (!freeRes.ok) {
          setError(freeJson.error?.message || "Could not complete free enrollment.");
          return;
        }
        showSuccess(
          order.order_ref,
          0,
          freeJson.confirmation_email_sent !== false,
          freeJson.paid_at,
        );
        return;
      }

      const RazorpayCtor = (
        window as unknown as {
          Razorpay?: new (opts: Record<string, unknown>) => {
            open: () => void;
            on: (event: string, cb: (resp: unknown) => void) => void;
          };
        }
      ).Razorpay;
      if (!RazorpayCtor) {
        setError("Payment gateway is still loading. Please try again in a moment.");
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
        theme: { color: "#4361EE" },
        modal: {
          ondismiss: () => {
            setBusy(false);
            setError("Payment was cancelled. You can retry whenever you are ready.");
          },
        },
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
              total?: number;
              paid_at?: string | null;
              confirmation_email_sent?: boolean;
              error?: { message?: string };
            };
            setVerifying(false);
            setBusy(false);
            if (!verifyRes.ok) {
              setError(
                verifyJson.error?.message ||
                  "Payment verification failed. Please contact support with your payment ID.",
              );
              return;
            }
            showSuccess(
              order.order_ref!,
              Number(verifyJson.total ?? finalAmount),
              verifyJson.confirmation_email_sent !== false,
              verifyJson.paid_at,
            );
          } catch {
            setVerifying(false);
            setBusy(false);
            setError(
              "We received your payment, but confirmation timed out. Please check My Learning in your dashboard.",
            );
          }
        },
      });
      rzp.on("payment.failed", () => {
        setBusy(false);
        setError("Payment failed or was declined. Please try another payment method.");
      });
      rzp.open();
    } catch {
      setBusy(false);
      setError("Checkout is temporarily unavailable. Please try again.");
    }
  };

  const handleResendConfirmation = async () => {
    if (!successReceipt || resendBusy) return;
    setResendBusy(true);
    setResendMsg(null);
    try {
      const res = await fetch(
        `/api/user/proxy/orders/${encodeURIComponent(successReceipt.orderRef)}/resend-confirmation`,
        { method: "POST" },
      );
      const json = (await res.json().catch(() => ({}))) as { sent?: boolean };
      if (res.ok && json.sent) {
        setSuccessReceipt({ ...successReceipt, emailSent: true });
        setResendMsg("Confirmation email sent!");
      } else {
        setResendMsg("Email service is still busy, but your course access is active.");
      }
    } finally {
      setResendBusy(false);
    }
  };

  // Progress indicator steps
  const progressSteps = useMemo(() => {
    if (successReceipt) {
      return [
        { label: "Email", done: true, active: false },
        { label: authStep === "login" ? "Password" : "Account", done: true, active: false },
        { label: "Payment", done: true, active: false },
        { label: "Confirmation", done: true, active: true },
      ];
    }
    if (student) {
      return [
        { label: "Email", done: true, active: false },
        { label: authStep === "login" ? "Password" : "Account", done: true, active: false },
        { label: "Payment", done: false, active: true },
        { label: "Confirmation", done: false, active: false },
      ];
    }
    if (authStep === "login" || authStep === "forgot") {
      return [
        { label: "Email", done: true, active: false },
        { label: "Password", done: false, active: true },
        { label: "Payment", done: false, active: false },
        { label: "Confirmation", done: false, active: false },
      ];
    }
    if (authStep === "register") {
      return [
        { label: "Email", done: true, active: false },
        { label: "Account Details", done: false, active: true },
        { label: "Payment", done: false, active: false },
        { label: "Confirmation", done: false, active: false },
      ];
    }
    return [
      { label: "Email", done: false, active: true },
      { label: "Account Details", done: false, active: false },
      { label: "Payment", done: false, active: false },
      { label: "Confirmation", done: false, active: false },
    ];
  }, [successReceipt, student, authStep]);

  const pwInfo = passwordStrength(regPassword);

  return (
    <div className="relative min-h-screen overflow-hidden px-4 py-10 text-[#111827] sm:px-6 lg:py-14">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />

      {verifying && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-white/90 backdrop-blur-md"
        >
          <div className="y2k-card flex flex-col items-center gap-4 px-10 py-8 text-center">
            <Loader2 className="h-9 w-9 animate-spin text-[#4361EE]" />
            <p className="text-lg font-extrabold text-[#202658]">
              Verifying payment &amp; unlocking your course...
            </p>
            <p className="text-xs text-[#64748B]">Please do not close this window.</p>
          </div>
        </div>
      )}

      <div className="mx-auto w-full max-w-5xl">
        {/* Top Minimal Checkout Header */}
        <div className="mb-6 flex items-center justify-between gap-4">
          <Link
            href={`/courses/${encodeURIComponent(slug)}?type=${encodeURIComponent(courseType)}`}
            className="inline-flex items-center gap-2 rounded-full border border-[#CBD5E1] bg-white/90 px-4 py-2 text-xs font-semibold text-[#202658] shadow-sm transition hover:bg-white"
          >
            <ArrowLeft size={14} />
            Back to Course
          </Link>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF2FF] px-3.5 py-1.5 text-xs font-semibold text-[#4361EE]">
            <Lock size={13} />
            Secure Checkout
          </div>
        </div>

        {/* Progress Stepper */}
        <nav aria-label="Checkout progress" className="mb-8">
          <ol className="mx-auto flex max-w-2xl items-center justify-between gap-2">
            {progressSteps.map((st, idx) => (
              <li key={st.label} className="flex flex-1 items-center gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                      st.done
                        ? "bg-emerald-600 text-white"
                        : st.active
                          ? "bg-[#4361EE] text-white ring-4 ring-[#EEF2FF]"
                          : "border border-[#CBD5E1] bg-white text-[#64748B]"
                    }`}
                  >
                    {st.done ? <Check size={14} /> : idx + 1}
                  </span>
                  <span
                    className={`hidden text-xs font-semibold sm:inline ${
                      st.active
                        ? "text-[#202658]"
                        : st.done
                          ? "text-emerald-700"
                          : "text-[#64748B]"
                    }`}
                  >
                    {st.label}
                  </span>
                </div>
                {idx < progressSteps.length - 1 && (
                  <div
                    className={`h-0.5 flex-1 rounded-full ${
                      st.done ? "bg-emerald-500" : "bg-[#E2E8F0]"
                    }`}
                  />
                )}
              </li>
            ))}
          </ol>
        </nav>

        {loadingPage ? (
          <div className="y2k-card mx-auto max-w-xl p-10 text-center">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#4361EE]" />
            <p className="mt-3 text-sm font-medium text-[#4B5563]">
              Preparing your checkout...
            </p>
          </div>
        ) : pageError || !course ? (
          <div className="y2k-card mx-auto max-w-xl p-8 text-center">
            <p className="text-base font-bold text-[#991B1B]">
              {pageError || "Course not found."}
            </p>
            <Link
              href="/courses"
              className="y2k-btn-primary mt-5 inline-flex items-center gap-2"
            >
              Browse All Courses
              <ArrowRight size={15} />
            </Link>
          </div>
        ) : successReceipt ? (
          /* STEP 6: Purchase Success Screen */
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            className="y2k-card mx-auto max-w-2xl p-8 sm:p-10"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 size={34} />
            </div>

            <h1 className="mt-5 text-center text-2xl font-extrabold text-[#202658] sm:text-3xl">
              Congratulations! Your enrollment is confirmed.
            </h1>
            <p className="mt-2 text-center text-sm text-[#4B5563]">
              Your course access is active immediately. You can start learning right away.
            </p>

            <div className="mt-7 grid gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Student Name
                </p>
                <p className="mt-0.5 font-bold text-[#202658]">{successReceipt.studentName}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Course Name
                </p>
                <p className="mt-0.5 font-bold text-[#202658]">{successReceipt.courseTitle}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Payment Status
                </p>
                <p className="mt-0.5 inline-flex items-center gap-1 font-bold text-emerald-700">
                  <CheckCircle2 size={14} />
                  {successReceipt.paymentStatus}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Order ID
                </p>
                <p className="font-mono mt-0.5 font-bold text-[#202658]">
                  {successReceipt.orderRef}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Amount Paid
                </p>
                <p className="mt-0.5 font-bold text-[#202658]">
                  ₹{successReceipt.amountPaid.toLocaleString("en-IN")}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Enrollment Date
                </p>
                <p className="mt-0.5 font-bold text-[#202658]">{successReceipt.enrolledAt}</p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Course Validity
                </p>
                <p className="mt-0.5 font-bold text-[#202658]">{successReceipt.validityLabel}</p>
              </div>
            </div>

            {successReceipt.emailSent ? (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
                <Mail size={15} className="shrink-0" />
                Confirmation email with course access details has been sent to {student?.email}.
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                <p className="flex items-center gap-1.5 font-semibold">
                  <Mail size={14} />
                  Confirmation email could not be delivered right now, but your course is already active.
                </p>
                <button
                  type="button"
                  onClick={() => void handleResendConfirmation()}
                  disabled={resendBusy}
                  className="mt-2 rounded-lg border border-amber-400 bg-white px-3 py-1.5 font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                >
                  {resendBusy ? "Sending..." : "Retry Confirmation Email"}
                </button>
                {resendMsg && <p className="mt-1 font-medium text-emerald-700">{resendMsg}</p>}
              </div>
            )}

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                href={`/dashboard/courses/${encodeURIComponent(course.slug)}`}
                className="y2k-btn-primary flex-1 justify-center py-3.5 text-sm"
              >
                Go to My Learning
                <ArrowRight size={15} />
              </Link>
              <Link
                href="/courses"
                className="y2k-btn-secondary flex-1 justify-center py-3.5 text-sm"
              >
                Explore More Courses
              </Link>
            </div>
          </motion.div>
        ) : !student ? (
          /* STEP 2 & 3: Email-First Auth (No OTP Before Payment) */
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-auto max-w-xl space-y-5"
          >
            {/* Compact Course Summary */}
            <div className="y2k-card flex items-center justify-between gap-4 p-4 sm:p-5">
              <div className="min-w-0 flex-1">
                <span className="inline-block rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#4361EE]">
                  {course.type}
                </span>
                <h2 className="mt-1 truncate text-sm font-bold text-[#202658] sm:text-base">
                  {course.title}
                </h2>
                {course.instructor && (
                  <p className="truncate text-xs text-[#64748B]">By {course.instructor}</p>
                )}
              </div>
              <div className="shrink-0 text-right">
                <p className="text-lg font-extrabold text-[#202658]">
                  ₹{baseChargePrice.toLocaleString("en-IN")}
                </p>
                {launchDiscount > 0 && (
                  <p className="text-xs text-[#94A3B8] line-through">
                    ₹{originalPrice.toLocaleString("en-IN")}
                  </p>
                )}
              </div>
            </div>

            <div className="y2k-card p-6 sm:p-8">
              {authStep === "email" && (
                <form onSubmit={handleCheckEmail} className="space-y-5" noValidate>
                  <div>
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#4361EE]">
                      <Sparkles size={13} />
                      Step 1 of 3
                    </div>
                    <h1 className="mt-3 text-2xl font-extrabold text-[#202658]">
                      Let&apos;s get you enrolled!
                    </h1>
                    <p className="mt-1 text-sm text-[#4B5563]">
                      Enter your email address to continue with your course purchase.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-email"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4B5563]"
                    >
                      Email Address
                    </label>
                    <input
                      id="checkout-email"
                      type="email"
                      autoComplete="email"
                      value={emailInput}
                      onChange={(e) => {
                        setEmailInput(e.target.value);
                        if (fieldErrors.email) setFieldErrors({});
                        if (authError) setAuthError(null);
                      }}
                      placeholder="you@example.com"
                      required
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-sm text-[#111827] outline-none transition focus:border-[#4361EE] focus:bg-white focus:ring-2 focus:ring-[#EEF2FF]"
                    />
                    {fieldErrors.email && (
                      <p className="mt-1.5 text-xs font-medium text-red-600">
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>

                  {authError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                      {authError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="y2k-btn-primary w-full justify-center py-3.5 text-sm disabled:opacity-60"
                  >
                    {authBusy ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Checking account...</span>
                      </>
                    ) : (
                      <>
                        <span>Continue</span>
                        <ArrowRight size={15} />
                      </>
                    )}
                  </button>
                </form>
              )}

              {authStep === "login" && (
                <form onSubmit={handleExistingLogin} className="space-y-5" noValidate>
                  <div>
                    <h1 className="text-2xl font-extrabold text-[#202658]">
                      Welcome back!
                    </h1>
                    <p className="mt-1 text-sm text-[#4B5563]">
                      We found your account. Enter your password to continue.
                    </p>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label
                        htmlFor="checkout-login-email"
                        className="text-xs font-semibold uppercase tracking-wider text-[#4B5563]"
                      >
                        Email Address
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthStep("email");
                          setAuthError(null);
                          setFieldErrors({});
                          setPasswordInput("");
                        }}
                        className="text-xs font-semibold text-[#4361EE] hover:underline"
                      >
                        Change email
                      </button>
                    </div>
                    <input
                      id="checkout-login-email"
                      type="email"
                      readOnly
                      value={emailInput}
                      className="w-full cursor-not-allowed rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] px-4 py-3 text-sm text-[#475569] outline-none"
                    />
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label
                        htmlFor="checkout-login-pw"
                        className="text-xs font-semibold uppercase tracking-wider text-[#4B5563]"
                      >
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => void handleStartCheckoutForgotOtp()}
                        className="text-xs font-semibold text-[#4361EE] hover:underline"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        id="checkout-login-pw"
                        type={showLoginPw ? "text" : "password"}
                        autoComplete="current-password"
                        value={passwordInput}
                        onChange={(e) => {
                          setPasswordInput(e.target.value);
                          if (fieldErrors.password) setFieldErrors({});
                          if (authError) setAuthError(null);
                        }}
                        placeholder="Enter your password"
                        required
                        className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 pr-11 text-sm text-[#111827] outline-none transition focus:border-[#4361EE] focus:bg-white focus:ring-2 focus:ring-[#EEF2FF]"
                      />
                      <button
                        type="button"
                        aria-label={showLoginPw ? "Hide password" : "Show password"}
                        onClick={() => setShowLoginPw((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#202658]"
                      >
                        {showLoginPw ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <p className="mt-1.5 text-xs font-medium text-red-600">
                        {fieldErrors.password}
                      </p>
                    )}
                  </div>

                  {authError && (
                    <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                      <p>{authError}</p>
                      <button
                        type="button"
                        onClick={() => void handleStartCheckoutForgotOtp()}
                        className="font-bold text-[#4361EE] underline hover:text-[#202658]"
                      >
                        Forgot password? Reset with 6-digit OTP →
                      </button>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="y2k-btn-primary w-full justify-center py-3.5 text-sm disabled:opacity-60"
                  >
                    {authBusy ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Signing in...</span>
                      </>
                    ) : (
                      <>
                        <span>Continue to Payment</span>
                        <ArrowRight size={15} />
                      </>
                    )}
                  </button>
                </form>
              )}

              {authStep === "forgot" && (
                <form onSubmit={handleCheckoutResetWithOtp} className="space-y-4" noValidate>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h1 className="text-2xl font-extrabold text-[#202658]">
                        Reset your password
                      </h1>
                      <p className="mt-1 text-sm text-[#4B5563]">
                        Enter the 6-digit OTP sent to <span className="font-semibold text-[#202658]">{emailInput}</span>.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthStep("login");
                        setAuthError(null);
                        setFieldErrors({});
                      }}
                      className="shrink-0 text-xs font-semibold text-[#4361EE] hover:underline"
                    >
                      Back to login
                    </button>
                  </div>

                  {forgotInfo && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
                      {forgotInfo} (Check Spam/Junk if you don&apos;t see it.)
                    </div>
                  )}

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label
                        htmlFor="checkout-forgot-otp"
                        className="text-xs font-semibold uppercase tracking-wider text-[#4B5563]"
                      >
                        6-Digit OTP
                      </label>
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={() => void handleStartCheckoutForgotOtp()}
                        className="text-xs font-semibold text-[#4361EE] hover:underline disabled:opacity-50"
                      >
                        Resend OTP
                      </button>
                    </div>
                    <input
                      id="checkout-forgot-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={forgotOtp}
                      onChange={(e) => {
                        setForgotOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                        if (fieldErrors.forgotOtp) setFieldErrors({ ...fieldErrors, forgotOtp: "" });
                      }}
                      placeholder="123456"
                      required
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 text-sm tracking-widest text-[#111827] outline-none focus:border-[#4361EE] focus:bg-white"
                    />
                    {fieldErrors.forgotOtp && (
                      <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.forgotOtp}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-forgot-pw"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4B5563]"
                    >
                      New Password (min 8 chars)
                    </label>
                    <div className="relative">
                      <input
                        id="checkout-forgot-pw"
                        type={showForgotPw ? "text" : "password"}
                        autoComplete="new-password"
                        value={forgotNewPw}
                        onChange={(e) => {
                          setForgotNewPw(e.target.value);
                          if (fieldErrors.forgotNewPw) setFieldErrors({ ...fieldErrors, forgotNewPw: "" });
                        }}
                        placeholder="Enter new password"
                        required
                        className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 pr-11 text-sm text-[#111827] outline-none focus:border-[#4361EE] focus:bg-white"
                      />
                      <button
                        type="button"
                        aria-label={showForgotPw ? "Hide password" : "Show password"}
                        onClick={() => setShowForgotPw((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#202658]"
                      >
                        {showForgotPw ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                    {fieldErrors.forgotNewPw && (
                      <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.forgotNewPw}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-forgot-cpw"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4B5563]"
                    >
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <input
                        id="checkout-forgot-cpw"
                        type={showForgotConfirmPw ? "text" : "password"}
                        autoComplete="new-password"
                        value={forgotConfirmPw}
                        onChange={(e) => {
                          setForgotConfirmPw(e.target.value);
                          if (fieldErrors.forgotConfirmPw)
                            setFieldErrors({ ...fieldErrors, forgotConfirmPw: "" });
                        }}
                        placeholder="Re-enter new password"
                        required
                        className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 pr-11 text-sm text-[#111827] outline-none focus:border-[#4361EE] focus:bg-white"
                      />
                      <button
                        type="button"
                        aria-label={showForgotConfirmPw ? "Hide confirm password" : "Show confirm password"}
                        onClick={() => setShowForgotConfirmPw((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#202658]"
                      >
                        {showForgotConfirmPw ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                    {fieldErrors.forgotConfirmPw && (
                      <p className="mt-1 text-xs font-medium text-red-600">
                        {fieldErrors.forgotConfirmPw}
                      </p>
                    )}
                  </div>

                  {authError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                      {authError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="y2k-btn-primary w-full justify-center py-3.5 text-sm disabled:opacity-60"
                  >
                    {authBusy ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Resetting &amp; signing in...</span>
                      </>
                    ) : (
                      <>
                        <span>Verify OTP &amp; Continue to Payment</span>
                        <ArrowRight size={15} />
                      </>
                    )}
                  </button>
                </form>
              )}

              {authStep === "register" && (
                <form onSubmit={handleNewRegister} className="space-y-4" noValidate>
                  <div>
                    <h1 className="text-2xl font-extrabold text-[#202658]">
                      Welcome to Nitya CloudTech!
                    </h1>
                    <p className="mt-1 text-sm text-[#4B5563]">
                      Create your student account to continue with your purchase.
                    </p>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label
                        htmlFor="checkout-reg-email"
                        className="text-xs font-semibold uppercase tracking-wider text-[#4B5563]"
                      >
                        Email Address
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthStep("email");
                          setAuthError(null);
                          setFieldErrors({});
                        }}
                        className="text-xs font-semibold text-[#4361EE] hover:underline"
                      >
                        Change email
                      </button>
                    </div>
                    <input
                      id="checkout-reg-email"
                      type="email"
                      readOnly
                      value={emailInput}
                      className="w-full cursor-not-allowed rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] px-4 py-2.5 text-sm text-[#475569] outline-none"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="checkout-reg-name"
                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4B5563]"
                      >
                        Full Name
                      </label>
                      <input
                        id="checkout-reg-name"
                        type="text"
                        autoComplete="name"
                        value={regName}
                        onChange={(e) => {
                          setRegName(e.target.value);
                          if (fieldErrors.regName) setFieldErrors({ ...fieldErrors, regName: "" });
                        }}
                        placeholder="Your full name"
                        required
                        className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 text-sm text-[#111827] outline-none transition focus:border-[#4361EE] focus:bg-white"
                      />
                      {fieldErrors.regName && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {fieldErrors.regName}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-reg-phone"
                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4B5563]"
                      >
                        Mobile Number
                      </label>
                      <input
                        id="checkout-reg-phone"
                        type="tel"
                        autoComplete="tel"
                        value={regPhone}
                        onChange={(e) => {
                          setRegPhone(e.target.value);
                          if (fieldErrors.regPhone) setFieldErrors({ ...fieldErrors, regPhone: "" });
                        }}
                        placeholder="+91 9876543210"
                        required
                        className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 text-sm text-[#111827] outline-none transition focus:border-[#4361EE] focus:bg-white"
                      />
                      {fieldErrors.regPhone && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {fieldErrors.regPhone}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-reg-pw"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4B5563]"
                    >
                      Create Password
                    </label>
                    <div className="relative">
                      <input
                        id="checkout-reg-pw"
                        type={showRegPw ? "text" : "password"}
                        autoComplete="new-password"
                        value={regPassword}
                        onChange={(e) => {
                          setRegPassword(e.target.value);
                          if (fieldErrors.regPassword) setFieldErrors({ ...fieldErrors, regPassword: "" });
                        }}
                        placeholder="Minimum 8 characters"
                        required
                        className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 pr-11 text-sm text-[#111827] outline-none transition focus:border-[#4361EE] focus:bg-white"
                      />
                      <button
                        type="button"
                        aria-label={showRegPw ? "Hide password" : "Show password"}
                        onClick={() => setShowRegPw((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#202658]"
                      >
                        {showRegPw ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                    {regPassword && (
                      <div className="mt-1.5 flex items-center justify-between text-[11px]">
                        <div className="flex gap-1">
                          {[1, 2, 3, 4].map((n) => (
                            <span
                              key={n}
                              className={`h-1 w-6 rounded-full ${
                                pwInfo.score >= n
                                  ? pwInfo.score >= 3
                                    ? "bg-emerald-500"
                                    : "bg-amber-500"
                                  : "bg-[#E2E8F0]"
                              }`}
                            />
                          ))}
                        </div>
                        <span className="font-medium text-[#64748B]">{pwInfo.label}</span>
                      </div>
                    )}
                    {fieldErrors.regPassword && (
                      <p className="mt-1 text-xs font-medium text-red-600">
                        {fieldErrors.regPassword}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-reg-cpw"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4B5563]"
                    >
                      Confirm Password
                    </label>
                    <div className="relative">
                      <input
                        id="checkout-reg-cpw"
                        type={showRegConfirmPw ? "text" : "password"}
                        autoComplete="new-password"
                        value={regConfirmPassword}
                        onChange={(e) => {
                          setRegConfirmPassword(e.target.value);
                          if (fieldErrors.regConfirmPassword)
                            setFieldErrors({ ...fieldErrors, regConfirmPassword: "" });
                        }}
                        placeholder="Re-enter your password"
                        required
                        className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 pr-11 text-sm text-[#111827] outline-none transition focus:border-[#4361EE] focus:bg-white"
                      />
                      <button
                        type="button"
                        aria-label={showRegConfirmPw ? "Hide confirm password" : "Show confirm password"}
                        onClick={() => setShowRegConfirmPw((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#202658]"
                      >
                        {showRegConfirmPw ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                    {fieldErrors.regConfirmPassword && (
                      <p className="mt-1 text-xs font-medium text-red-600">
                        {fieldErrors.regConfirmPassword}
                      </p>
                    )}
                  </div>

                  {authError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                      {authError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="y2k-btn-primary w-full justify-center py-3.5 text-sm disabled:opacity-60"
                  >
                    {authBusy ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Creating account...</span>
                      </>
                    ) : (
                      <>
                        <span>Continue to Payment</span>
                        <ArrowRight size={15} />
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        ) : (
          /* STEP 4: Beautiful 2-Column Payment Summary */
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid gap-6 lg:grid-cols-12"
          >
            {/* Left Column: Course Summary */}
            <div className="y2k-card space-y-5 p-6 sm:p-8 lg:col-span-7">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-bold uppercase text-[#4361EE]">
                    <BookOpen size={12} />
                    {course.type}
                  </span>
                  {course.duration && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] px-3 py-1 text-xs font-semibold text-[#475569]">
                      <Clock size={12} />
                      {course.duration}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                    <Calendar size={12} />
                    {course.validity_label || "Lifetime Access"}
                  </span>
                </div>

                <h1 className="mt-3 text-2xl font-extrabold text-[#202658] sm:text-3xl">
                  {course.title}
                </h1>
                {course.instructor && (
                  <p className="mt-1 text-sm font-medium text-[#4B5563]">
                    Instructor: <span className="font-bold text-[#202658]">{course.instructor}</span>
                  </p>
                )}
                {course.short_description && (
                  <p className="mt-3 text-sm leading-relaxed text-[#4B5563]">
                    {course.short_description}
                  </p>
                )}
              </div>

              <div className="border-t border-[#E2E8F0] pt-5">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#202658]">
                  <Award size={14} className="text-[#4361EE]" />
                  What&apos;s Included
                </p>
                <ul className="mt-3 space-y-2.5 text-sm text-[#334155]">
                  {includedFeatures.map((feat, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Right Column: Order Summary & Secure Payment */}
            <div className="lg:col-span-5">
              <div className="y2k-card sticky top-24 space-y-5 p-6 sm:p-7">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                      Enrolling As
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-[#202658]">{student.name}</p>
                    <p className="text-xs text-[#4B5563]">
                      {student.email}
                      {student.phone ? ` · ${student.phone}` : ""}
                    </p>
                  </div>
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                    <UserCheck size={17} />
                  </div>
                </div>

                {/* Price Breakdown */}
                <div className="space-y-2.5 text-sm">
                  <div className="flex items-center justify-between text-[#4B5563]">
                    <span>Original Course Price</span>
                    <span className="font-semibold text-[#202658]">
                      ₹{originalPrice.toLocaleString("en-IN")}
                    </span>
                  </div>
                  {launchDiscount > 0 && (
                    <div className="flex items-center justify-between text-emerald-700">
                      <span>Launch Offer Discount</span>
                      <span className="font-semibold">
                        −₹{launchDiscount.toLocaleString("en-IN")}
                      </span>
                    </div>
                  )}
                  {discountAmount > 0 && (
                    <div className="flex items-center justify-between text-emerald-700">
                      <span>Coupon ({appliedCoupon})</span>
                      <span className="font-semibold">
                        −₹{discountAmount.toLocaleString("en-IN")}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-base font-extrabold text-[#202658]">
                    <span>Final Payable Amount</span>
                    <span className="text-2xl text-[#4361EE]">
                      {finalAmount === 0 ? "Free" : `₹${finalAmount.toLocaleString("en-IN")}`}
                    </span>
                  </div>
                </div>

                {/* Coupon Code */}
                <div>
                  <label
                    htmlFor="checkout-coupon"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#4B5563]"
                  >
                    <Tag size={12} /> Coupon Code (Optional)
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="checkout-coupon"
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Enter coupon code"
                      disabled={Boolean(appliedCoupon)}
                      className="flex-1 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-semibold uppercase text-[#111827] outline-none focus:border-[#4361EE] focus:bg-white disabled:opacity-60"
                    />
                    {appliedCoupon ? (
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        aria-label="Remove coupon"
                        className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700 hover:bg-red-100"
                      >
                        <X size={13} />
                        Remove
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleApplyCoupon()}
                        disabled={applyingCoupon}
                        className="rounded-xl border border-[#CBD5E1] bg-[#EEF2FF] px-4 py-2.5 text-xs font-bold text-[#4361EE] hover:bg-[#E0E7FF] disabled:opacity-60"
                      >
                        {applyingCoupon ? "Checking..." : "Apply"}
                      </button>
                    )}
                  </div>
                  {couponMessage && (
                    <p
                      className={`mt-1.5 text-xs font-medium ${
                        couponStatus === "success" ? "text-emerald-700" : "text-red-600"
                      }`}
                    >
                      {couponMessage}
                    </p>
                  )}
                </div>

                {/* Payment Method */}
                <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs">
                  <span className="flex items-center gap-2 font-semibold text-[#202658]">
                    <CreditCard size={15} className="text-[#4361EE]" />
                    Razorpay Secure Checkout
                  </span>
                  <span className="text-[#64748B]">UPI · Cards · NetBanking</span>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handlePurchase()}
                  className="y2k-btn-primary w-full justify-center py-4 text-sm font-bold disabled:opacity-60"
                >
                  {busy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Preparing secure payment...</span>
                    </>
                  ) : finalAmount === 0 ? (
                    <span>Enroll Free Now</span>
                  ) : (
                    <span>Proceed to Secure Payment · ₹{finalAmount.toLocaleString("en-IN")}</span>
                  )}
                </button>

                <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-[#64748B]">
                  <ShieldCheck size={14} className="text-emerald-600" />
                  256-bit SSL Encrypted · Secured by Razorpay · Instant Access
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}

export default function CoursePurchasePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-[#4B5563]">
          Loading checkout...
        </div>
      }
    >
      <CoursePurchaseContent />
    </Suspense>
  );
}
