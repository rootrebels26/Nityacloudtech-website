"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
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

type Plan = {
  slug: string;
  name: string;
  description: string | null;
  price: number;
  promo_price: number | null;
  effective_price: number;
  billing_period: string;
  validity_days: number;
  features: string[];
};

function PurchaseContent() {
  const router = useRouter();
  const params = useSearchParams();
  const planSlug = params.get("plan") || "interview-starter";

  const [sessionLoading, setSessionLoading] = useState(true);
  const [student, setStudent] = useState<{
    name: string;
    email: string;
    phone: string;
  } | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [couponMessage, setCouponMessage] = useState("");
  const [couponStatus, setCouponStatus] = useState<"success" | "error" | "">("");
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const [loading, setLoading] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const nextUrl = `/ai-interview-kit/purchase?plan=${encodeURIComponent(planSlug)}`;

    Promise.all([
      fetch("/api/session", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/public-config", { cache: "no-store" }).catch(() => null),
    ])
      .then(async ([sess]) => {
        if (!active) return;
        const user = (sess as { success?: boolean; user?: { email?: string; full_name?: string; phone?: string } } | null)?.user;
        if (!user?.email) {
          router.replace(`/login?next=${encodeURIComponent(nextUrl)}`);
          return;
        }
        setStudent({
          name: (user.full_name || user.email.split("@")[0] || "Student").trim(),
          email: user.email,
          phone: (user.phone || "").trim(),
        });

        const plansRes = await fetch("/api/public-plans", {
          cache: "no-store",
        }).catch(() => null);
        if (plansRes?.ok) {
          const pJson = (await plansRes.json()) as { items?: Plan[] };
          const found =
            (pJson.items ?? []).find((item) => item.slug === planSlug) ??
            (pJson.items ?? [])[0] ??
            null;
          if (found) setPlan(found);
          else setPlanError("Selected plan was not found.");
        } else {
          setPlanError("Could not load plan pricing.");
        }
      })
      .finally(() => {
        if (active) setSessionLoading(false);
      });

    return () => {
      active = false;
    };
  }, [planSlug, router]);

  const baseAmount = plan ? Number(plan.effective_price) : 0;
  const finalAmount = Math.max(0, baseAmount - discountAmount);

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponMessage("Please enter a coupon code.");
      setCouponStatus("error");
      return;
    }
    if (!plan) return;

    setApplyingCoupon(true);
    setCouponMessage("");
    try {
      const res = await fetch("/api/user/proxy/orders/preview-coupon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan_slug: plan.slug, coupon_code: code }),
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
    if (!plan || !student) return;
    setError(null);
    setLoading(true);
    try {
      const orderRes = await fetch("/api/user/proxy/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan_slug: plan.slug,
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
        setLoading(false);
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
          setError("Could not activate the free coupon order. Please try again.");
          setLoading(false);
          return;
        }
        router.push("/dashboard/billing");
        return;
      }

      const RazorpayCtor = (
        window as unknown as {
          Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
        }
      ).Razorpay;
      if (!RazorpayCtor) {
        setError("Payment gateway is still loading. Please try again.");
        setLoading(false);
        return;
      }

      const rzp = new RazorpayCtor({
        key: order.key_id || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount: order.amount,
        currency: "INR",
        name: "Nitya CloudTech",
        description: plan.name,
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
            router.push("/dashboard/billing");
          } catch {
            setRedirecting(false);
            setError("Payment succeeded, but confirmation failed. Please check Billing.");
          }
        },
      });
      rzp.open();
    } catch {
      setError("Checkout is temporarily unavailable. Please try again.");
    } finally {
      setLoading(false);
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
              Activating your AI Interview Kit plan...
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
            href="/ai-interview-kit"
            aria-label="Back to plans"
            className="absolute right-6 top-6 flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[#111111] bg-[#FAF8FF] text-[#111111] hover:bg-[#FEE2E2]"
          >
            <X size={18} />
          </Link>

          <div className="mb-6 flex justify-center">
            <div className="font-y2k-mono flex items-center gap-2 rounded-full border border-[#111111] bg-[#7CFF00] px-5 py-1.5 text-xs font-bold uppercase text-[#111111]">
              <Sparkles size={15} />
              AI Interview Kit Checkout
            </div>
          </div>

          <h1 className="font-jakarta mb-2 text-center text-3xl font-extrabold text-[#111111]">
            Complete Your Plan Purchase
          </h1>
          <p className="mb-7 text-center text-sm text-[#4A4A5A]">
            Your student account details are loaded automatically. Apply a coupon code if you have one.
          </p>

          {sessionLoading ? (
            <div className="rounded-xl border border-[#111111]/20 bg-[#FAF8FF] p-6 text-center text-sm text-[#4A4A5A]">
              Loading your account &amp; plan details...
            </div>
          ) : planError || !plan ? (
            <div className="rounded-xl border border-[#DC2626] bg-[#FEE2E2] p-5 text-center text-sm text-[#991B1B]">
              {planError || "Plan not found."}{" "}
              <Link href="/ai-interview-kit" className="font-bold underline">
                Return to plans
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
                    <div className="font-semibold text-[#111111]">{plan.name}</div>
                    <div className="text-xs text-[#4A4A5A]">
                      {plan.billing_period} · {plan.validity_days} days validity
                    </div>
                  </div>
                </div>
                <div className="font-jakarta text-lg font-extrabold text-[#111111]">
                  ₹{baseAmount.toLocaleString("en-IN")}
                </div>
              </div>

              {/* Coupon Code */}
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
                disabled={loading || redirecting}
                className="y2k-btn-accent flex w-full items-center justify-center gap-3 py-4 text-base disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? (
                  "Processing..."
                ) : finalAmount === 0 ? (
                  <span>Activate Free Plan</span>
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

export default function AIInterviewKitPurchasePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#FAF8FF] text-sm text-[#4A4A5A]">
          Loading checkout...
        </div>
      }
    >
      <PurchaseContent />
    </Suspense>
  );
}
