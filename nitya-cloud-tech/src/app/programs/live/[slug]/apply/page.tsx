"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { programs } from "../../data/programData";
import Script from "next/script";
import { motion } from "framer-motion";
import {
  User,
  Mail,
  BookOpen,
  Sparkles,
  X,
  Tag,
  CheckCircle,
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

    if (!form.name || !form.email || !form.phone || !form.college) {
      alert("Please fill all fields");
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
                name: form.name,
                email: form.email,
                phone: form.phone,
                courseSlug: slug,
                college: form.college,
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
          name: form.name,
          email: form.email,
          contact: form.phone,
         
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
    return <div className="pt-20 text-center text-white">Program not found</div>;
  }

  return (
    <>
      {redirecting && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-[#020617]">
          <div className="absolute h-[280px] w-[280px] rounded-full bg-cyan-500/20 blur-[100px]" />
          <div className="absolute top-[20%] right-[18%] h-[220px] w-[220px] rounded-full bg-blue-500/20 blur-[100px]" />
          <div className="absolute bottom-[18%] left-[18%] h-[180px] w-[180px] rounded-full bg-indigo-500/20 blur-[90px]" />

          <div className="relative flex flex-col items-center gap-5">
            <div className="relative flex h-16 w-16 items-center justify-center">
              <div className="absolute h-16 w-16 rounded-full border border-white/10" />
              <div className="absolute h-16 w-16 animate-spin rounded-full border-2 border-transparent border-t-cyan-400 border-r-blue-400" />
              <div className="h-7 w-7 rounded-full bg-white/90 shadow-[0_0_30px_rgba(255,255,255,0.35)]" />
            </div>

            <div className="text-center">
              <h2 className="text-lg font-semibold tracking-[0.25em] text-white">
                NITYA CLOUDTECH
              </h2>
              <p className="mt-2 text-sm text-white/60">
                Payment successful. Redirecting...
              </p>
            </div>

            <div className="h-[3px] w-40 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-full animate-pulse bg-gradient-to-r from-cyan-400 via-blue-400 to-indigo-400" />
            </div>
          </div>
        </div>
      )}

      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-black via-[#020817] to-blue-950 px-6 py-16">
        <div className="absolute top-[-10%] right-[-5%] h-[40%] w-[40%] rounded-full bg-blue-600/10 blur-[120px]" />
        <div className="absolute bottom-[-10%] left-[-5%] h-[35%] w-[35%] rounded-full bg-indigo-500/10 blur-[120px]" />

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
          <div className="rounded-[2.5rem] border border-white/10 bg-white/5 p-10 shadow-[0_40px_120px_rgba(0,0,0,0.5)] backdrop-blur-2xl">
            <button
              onClick={() => router.back()}
              className="absolute right-6 top-6 flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 hover:bg-red-500/20"
            >
              <X size={18} />
            </button>

            <div className="mb-6 flex justify-center">
              <div className="flex items-center gap-2 rounded-full bg-blue-600/20 px-6 py-2 text-xs font-bold uppercase text-blue-400">
                <Sparkles size={16} />
                Live Program Access
              </div>
            </div>

            <h1 className="mb-4 text-center text-4xl font-extrabold text-white">
              Apply Now
            </h1>

            <p className="mb-10 text-center text-slate-400">
              Secure your seat in{" "}
              <span className="font-semibold text-white">{program.title}</span>
            </p>

            <div className="space-y-6">
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-400" />
                <input
                  placeholder="Full Name"
                  value={form.name}
                  onChange={(e) =>
                    setForm({ ...form, name: e.target.value })
                  }
                  className="w-full rounded-xl border border-white/10 bg-white/5 py-4 pl-12 text-white outline-none"
                />
              </div>

              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-400" />
                <input
                  type="email"
                  placeholder="Email Address"
                  value={form.email}
                  onChange={(e) =>
                    setForm({ ...form, email: e.target.value })
                  }
                  className="w-full rounded-xl border border-white/10 bg-white/5 py-4 pl-12 text-white outline-none"
                />
              </div>

              <div className="relative">
                <PhoneInput
                  country={"in"}
                  value={form.phone}
                  onChange={(phone) => setForm({ ...form, phone })}
                  inputClass="!w-full !pl-12 !py-4 !bg-transparent !text-white !border-none !outline-none"
                  buttonClass="!bg-transparent !border-none !left-2"
                  containerClass="!w-full !bg-white/5 !border !border-white/10 !rounded-xl"
                />
              </div>
              <div className="relative">
                <BookOpen className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-400" />
                <input
                  placeholder="College Name"
                  value={form.college}
                  onChange={(e) =>
                    setForm({ ...form, college: e.target.value })
                  }
                  className="w-full rounded-xl border border-white/10 bg-white/5 py-4 pl-12 text-white outline-none"
                />
              </div>

              <div className="relative flex items-center rounded-xl border border-white/10 bg-black/40 py-4 pl-12 text-white">
                <BookOpen className="absolute left-4 text-blue-400" />
                {program.title}
              </div>

              {/* Coupon Code Input */}
              <div className="space-y-2">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-400" size={18} />
                    <input
                      type="text"
                      placeholder="Enter Coupon Code"
                      value={couponInput}
                      disabled={!!appliedCoupon}
                      onChange={(e) => {
                        setCouponInput(e.target.value);
                        setCouponMessage("");
                      }}
                      className="w-full rounded-xl border border-white/10 bg-white/5 py-4 pl-12 pr-4 uppercase text-white outline-none placeholder:normal-case placeholder:text-slate-400 focus:border-blue-500 disabled:opacity-60"
                    />
                  </div>

                  {appliedCoupon ? (
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      className="rounded-xl border border-red-500/30 bg-red-500/10 px-5 font-semibold text-red-400 hover:bg-red-500/20 transition-colors"
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      className="rounded-xl bg-blue-600 px-6 font-semibold text-white hover:bg-blue-500 transition-colors"
                    >
                      Apply
                    </button>
                  )}
                </div>

                {couponMessage && (
                  <p
                    className={`flex items-center gap-1.5 text-sm ${
                      couponStatus === "success" ? "text-green-400" : "text-red-400"
                    }`}
                  >
                    {couponStatus === "success" && <CheckCircle size={16} />}
                    {couponMessage}
                  </p>
                )}
              </div>

              {appliedCoupon && (
                <div className="flex items-center justify-between rounded-xl border border-green-500/30 bg-green-500/10 px-4 py-3 text-sm text-green-300">
                  <span>Discount Applied ({appliedCoupon}):</span>
                  <span className="font-bold">-₹{(baseAmount - finalAmount).toLocaleString()}</span>
                </div>
              )}

              <motion.button
                onClick={handlePayment}
                disabled={loading || redirecting}
                className="w-full rounded-xl bg-blue-600 py-4 text-lg font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-70 transition-colors flex items-center justify-center gap-3"
              >
                {loading ? (
                  "Processing..."
                ) : (
                  <>
                    <span>Pay ₹{finalAmount.toLocaleString()}</span>
                    {appliedCoupon && (
                      <span className="text-sm line-through text-white/50">
                        ₹{baseAmount.toLocaleString()}
                      </span>
                    )}
                  </>
                )}
              </motion.button>
            </div>
          </div>
        </motion.div>
      </div>
    </>
  );
}