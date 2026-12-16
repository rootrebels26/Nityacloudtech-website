"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { programs } from "../../data/programData";
import Script from "next/script";
import { motion } from "framer-motion";
import {
  BookOpen,
  Sparkles,
  X,
  Tag,
  CheckCircle,
  Lock,
  ArrowRight,
} from "lucide-react";
import PhoneInput from "react-phone-input-2";
import "./PhoneInput.css";

export default function ApplyPage() {
  const params = useParams();
  const router = useRouter();

  const slug =
    typeof params.slug === "string"
      ? params.slug
      : Array.isArray(params.slug)
      ? params.slug[0]
      : "";

  const program = programs[slug];

  // =====================================================
  // COUPONS CONFIGURATION: Coupon code -> New price in INR
  // You can easily add, edit, or remove coupon codes here:
  // =====================================================
  const PROGRAM_COUPONS: Record<string, Record<string, number>> = {
    "databricks-architect": {
      NITYACLOUDTECH2026: 20000,
      NITYACLOUDTECHDATABRICKS15: 15000,
    },
    "microsoft-fabric-data-engineer": {
      NITYACLOUDTECHFABRIC15: 15000,
    },
    "fabric-databricks-combo": {
      COMBO30: 30000,
      COMBOSUPER25: 25000,
    },
    "snowflake-data-engineer": {
      SNOWFLAKE40: 12000,
    },
    "aws-data-engineer": {
      AWSDE20: 20000,
      AWSDE40: 15000,
    },
    "agentic-ai": {
      AGENTICAI40: 12000,
    },
  };

  const COUPONS: Record<string, number> = PROGRAM_COUPONS[slug] || {};

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    college: "",
  });

  const [sessionLoading, setSessionLoading] = useState(true);
  const [loggedInStudent, setLoggedInStudent] = useState<{
    name: string;
    email: string;
    phone: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/session", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { success?: boolean; user?: { email?: string; full_name?: string; phone?: string } } | null) => {
        if (!active || !json?.success || !json.user?.email) return;
        const email = json.user.email;
        const name = (json.user.full_name || email.split("@")[0] || "Student").trim();
        const phone = (json.user.phone || "").trim();
        setLoggedInStudent({ name, email, phone });
        setForm((prev) => ({
          name,
          email,
          phone: phone || prev.phone,
          college: prev.college || "Registered Student",
        }));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setSessionLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const [loading, setLoading] = useState(false);
  const [redirecting, setRedirecting] = useState(false);

  // Coupon states
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [couponMessage, setCouponMessage] = useState("");
  const [couponStatus, setCouponStatus] = useState<"success" | "error" | "">("");

  const baseAmount = program?.fee.amount || 0;
  const finalAmount =
    appliedCoupon && COUPONS[appliedCoupon] !== undefined
      ? COUPONS[appliedCoupon]
      : baseAmount;

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponMessage("Please enter a coupon code");
      setCouponStatus("error");
      return;
    }

    if (COUPONS[code] !== undefined) {
      setAppliedCoupon(code);
      setCouponStatus("success");
      setCouponMessage(
        `Coupon "${couponInput.trim()}" applied! Discounted to ₹${COUPONS[code].toLocaleString()}`
      );
    } else {
      setCouponStatus("error");
      setCouponMessage("Invalid coupon code");
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput("");
    setCouponMessage("");
    setCouponStatus("");
  };

  const handlePayment = async () => {
    if (!program) {
      alert("Program not found");
      return;
    }

    const effectiveName = (loggedInStudent?.name || form.name).trim();
    const effectiveEmail = (loggedInStudent?.email || form.email).trim();
    const effectivePhone = (form.phone || loggedInStudent?.phone || "").trim();
    const effectiveCollege = (form.college || (loggedInStudent ? "Registered Student" : "")).trim();

    if (!effectiveName || !effectiveEmail || !effectivePhone || !effectiveCollege) {
      alert(loggedInStudent ? "Please enter your phone number for payment confirmation" : "Please fill all fields");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/create_order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          courseSlug: slug,
          courseType: program.type,
          couponCode: appliedCoupon || undefined,
        }),
      });

      const data = await res.json();

      if (!data?.id) {
        alert("Failed to create order");
        setLoading(false);
        return;
      }

      const RazorpayCtor = (
        window as unknown as {
          Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
        }
      ).Razorpay;
      if (!RazorpayCtor) {
        alert("Razorpay SDK not loaded");
        setLoading(false);
        return;
      }

      const options = {
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount: data.amount,
        currency: "INR",
        name: "Nitya CloudTech",
        description: program.title,
        order_id: data.id,

        handler: async function (response: {
          razorpay_payment_id: string;
          razorpay_order_id: string;
          razorpay_signature: string;
        }) {
          setRedirecting(true);

          try {
            const saveRes = await fetch("/api/save_payment", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                name: effectiveName,
                email: effectiveEmail,
                phone: effectivePhone,
                courseSlug: slug,
                college: effectiveCollege,
                paymentId: response.razorpay_payment_id,
                orderId: response.razorpay_order_id,
                razorpaySignature: response.razorpay_signature,
                type: program.type,
              }),
            });

            const saved = await saveRes.json().catch(() => ({}));
            if (!saveRes.ok || !saved?.success) {
              setRedirecting(false);
              alert(
                saved?.message ||
                  "We could not confirm your payment. Please contact support with your payment id."
              );
              return;
            }

            window.location.href = `/programs/live/program-success?slug=${slug}`;
          } catch (error) {
            console.error(error);
            setRedirecting(false);
            alert(
              "Payment was successful, but something went wrong while redirecting."
            );
          }
        },

        prefill: {
          name: effectiveName,
          email: effectiveEmail,
          contact: effectivePhone,
        },

        theme: {
          color: "#2563eb",
        },
      };

      const rzp = new RazorpayCtor(options);
      rzp.open();
    } catch (err) {
      console.error(err);
      alert("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  if (!program) {
    return <div className="pt-20 text-center font-jakarta font-bold text-[#111111]">Program not found</div>;
  }

  return (
    <>
      {redirecting && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-[#FAF8FF] y2k-artboard-grid">
          <div className="y2k-card relative flex flex-col items-center gap-5 px-10 py-8">
            <div className="relative flex h-14 w-14 items-center justify-center">
              <div className="absolute h-14 w-14 rounded-full border-2 border-[#111111]/15" />
              <div className="absolute h-14 w-14 animate-spin rounded-full border-2 border-transparent border-t-[#111111] border-r-[#7CFF00]" />
              <div className="h-6 w-6 rounded-full border border-[#111111] bg-[#7CFF00]" />
            </div>

            <div className="text-center">
              <h2 className="font-jakarta text-lg font-extrabold tracking-[0.2em] text-[#111111]">
                NITYA CLOUDTECH
              </h2>
              <p className="mt-2 text-sm text-[#4A4A5A]">
                Payment successful. Redirecting...
              </p>
            </div>

            <div className="h-2 w-40 overflow-hidden rounded-full border border-[#111111] bg-[#FAF8FF]">
              <div className="h-full w-full animate-pulse bg-[#7CFF00]" />
            </div>
          </div>
        </div>
      )}

      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#FAF8FF] px-6 py-16 text-[#111111] y2k-artboard-grid">
        <Script
          src="https://checkout.razorpay.com/v1/checkout.js"
          strategy="lazyOnload"
        />

        <motion.div
          initial={{ opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="relative z-10 w-full max-w-2xl"
        >
          <div className="y2k-card relative p-8 md:p-10">
            <button
              onClick={() => router.back()}
              className="absolute right-6 top-6 flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[#111111] bg-[#FAF8FF] text-[#111111] hover:bg-[#FEE2E2]"
            >
              <X size={18} />
            </button>

            <div className="mb-6 flex justify-center">
              <div className="font-y2k-mono flex items-center gap-2 rounded-full border border-[#111111] bg-[#7CFF00] px-5 py-1.5 text-xs font-bold uppercase text-[#111111]">
                <Sparkles size={15} />
                Live Program Access
              </div>
            </div>

            <h1 className="font-jakarta mb-3 text-center text-3xl font-extrabold text-[#111111] md:text-4xl">
              Apply Now
            </h1>

            <p className="mb-8 text-center text-[#4A4A5A]">
              Secure your seat in{" "}
              <span className="font-bold text-[#111111]">{program.title}</span>
            </p>

            <div className="space-y-5">
              {sessionLoading ? (
                <div className="rounded-xl border-[1.5px] border-[#111111]/20 bg-[#FAF8FF] p-4 text-center text-sm text-[#4A4A5A]">
                  Checking your account details...
                </div>
              ) : !loggedInStudent ? (
                <div className="space-y-5 rounded-2xl border-[1.5px] border-[#111111] bg-[#FAF8FF] p-6 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#111111] bg-[#7CFF00] text-[#111111]">
                    <Lock size={20} />
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="font-jakarta text-xl font-extrabold text-[#111111]">
                      Sign in required to apply
                    </h2>
                    <p className="text-sm text-[#4A4A5A]">
                      Sign in with your student account or register first. Your account details will be fetched automatically—only your coupon code is needed here.
                    </p>
                  </div>
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <Link
                      href={`/login?next=${encodeURIComponent(`/programs/live/${slug}/apply`)}`}
                      className="y2k-btn-accent flex flex-1 items-center justify-center gap-2 py-3.5 text-sm font-bold"
                    >
                      <span>Sign In to Apply</span>
                      <ArrowRight size={16} />
                    </Link>
                    <Link
                      href={`/signup?next=${encodeURIComponent(`/programs/live/${slug}/apply`)}`}
                      className="y2k-btn-secondary flex flex-1 items-center justify-center py-3.5 text-sm font-bold"
                    >
                      Register Student
                    </Link>
                  </div>
                </div>
              ) : (
                <>
                  <div className="rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#6D28D9]">
                          Registered Student Details
                        </p>
                        <p className="mt-1 text-base font-bold text-[#111111]">
                          {loggedInStudent.name}
                        </p>
                        <p className="text-sm text-[#4A4A5A]">
                          {loggedInStudent.email}
                          {loggedInStudent.phone ? ` · ${loggedInStudent.phone}` : ""}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#16A34A] bg-[#DCFCE7] px-3 py-1 text-xs font-bold text-[#166534]">
                        <CheckCircle size={13} />
                        Verified Account
                      </span>
                    </div>
                  </div>

                  {!loggedInStudent.phone && (
                    <div className="relative">
                      <PhoneInput
                        country={"in"}
                        value={form.phone}
                        onChange={(phone) => setForm({ ...form, phone })}
                        inputClass="!w-full !pl-12 !py-4 !bg-transparent !text-[#111111] !border-none !outline-none"
                        buttonClass="!bg-transparent !border-none !left-2"
                        containerClass="!w-full !bg-[#FAF8FF] !border-[1.5px] !border-[#111111] !rounded-xl"
                      />
                    </div>
                  )}

                  <div className="relative flex items-center rounded-xl border-[1.5px] border-[#111111] bg-[#F3ECFF] py-3.5 pl-12 font-semibold text-[#111111]">
                    <BookOpen className="absolute left-4 text-[#6D28D9]" />
                    {program.title}
                  </div>

                  {/* Coupon Code Input */}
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
                          className="rounded-xl border border-[#DC2626] bg-[#FEE2E2] px-5 font-bold text-[#991B1B] transition-colors"
                        >
                          Remove
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleApplyCoupon}
                          className="y2k-btn-secondary px-6 text-sm"
                        >
                          Apply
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
                      <span className="font-bold">-₹{(baseAmount - finalAmount).toLocaleString()}</span>
                    </div>
                  )}

                  <motion.button
                    onClick={handlePayment}
                    disabled={loading || redirecting}
                    className="y2k-btn-accent flex w-full items-center justify-center gap-3 py-4 text-base disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {loading ? (
                      "Processing..."
                    ) : (
                      <>
                        <span>Pay ₹{finalAmount.toLocaleString()}</span>
                        {appliedCoupon && (
                          <span className="text-sm line-through text-[#111111]/60">
                            ₹{baseAmount.toLocaleString()}
                          </span>
                        )}
                      </>
                    )}
                  </motion.button>
                </>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </>
  );
}