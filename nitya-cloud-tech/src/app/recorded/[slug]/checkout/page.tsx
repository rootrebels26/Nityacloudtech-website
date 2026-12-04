"use client";

import { useParams } from "next/navigation";
import { recordedCourses } from "../../data/recordedData";
import { useState } from "react";
import Script from "next/script";
import { User, Mail, Sparkles, PlayCircle } from "lucide-react";
import PhoneInput from "react-phone-input-2";
import "./PhoneInput.css";

export default function RecordedCheckoutPage() {
  const params = useParams();
  const slug = Array.isArray(params.slug) ? params.slug[0] : params.slug;

  const course = recordedCourses.find((c) => c.slug === slug);

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
  });

  const [loading, setLoading] = useState(false);
  const [redirecting, setRedirecting] = useState(false);

  if (!course) {
    return <div className="text-white text-center mt-10">Course not found</div>;
  }

  const handlePayment = async () => {
    if (!form.name || !form.email || !form.phone) {
      alert("Please fill all details");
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
          courseSlug: course.slug,
          courseType: course.type,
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
        description: course.title,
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
                college: "",
                courseSlug: course.slug,
                paymentId: response.razorpay_payment_id,
                orderId: response.razorpay_order_id,
                razorpaySignature: response.razorpay_signature,
                type: course.type,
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

            window.location.href = `/recorded/success?slug=${slug}`;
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
          color: "#06b6d4",
        },
      };

      const rzp = new RazorpayCtor(options);
      rzp.open();
    } catch (error) {
      console.error(error);
      alert("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* 🔥 SAME LOADER AS WORKSHOP */}
      {(loading || redirecting) && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#020617] overflow-hidden">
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
                {redirecting
                  ? "Payment successful. Redirecting..."
                  : "Processing your payment..."}
              </p>
            </div>

            <div className="h-[3px] w-40 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-full animate-pulse bg-gradient-to-r from-cyan-400 via-blue-400 to-indigo-400" />
            </div>
          </div>
        </div>
      )}

      {/* MAIN UI (same style as workshop) */}
      <div className="min-h-screen flex items-center justify-center bg-slate-950 px-6 py-20">
        <Script
          src="https://checkout.razorpay.com/v1/checkout.js"
          strategy="lazyOnload"
        />

        <div className="w-full max-w-md">
          <div className="bg-white/[0.04] border border-white/10 rounded-2xl p-8 shadow-lg">

            {/* Badge */}
            <div className="flex justify-center mb-6">
              <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-cyan-500/10 text-cyan-400 text-xs border border-cyan-500/20">
                <Sparkles size={14} />
                Recorded Course
              </div>
            </div>

            {/* Heading */}
            <h1 className="text-2xl font-bold text-center text-white mb-2">
              Complete Your Purchase
            </h1>

            <p className="text-center text-slate-400 mb-6 text-sm">
              Join <span className="text-white">{course.title}</span>
            </p>

            {/* Price */}
            <div className="mb-6 text-center">
              
            </div>

            {/* Form */}
            <div className="space-y-4">
              <div className="relative">
                <User size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  placeholder="Full Name"
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white/5 border border-white/10 text-white text-sm"
                />
              </div>

              <div className="relative">
                <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  placeholder="Email Address"
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white/5 border border-white/10 text-white text-sm"
                />
              </div>

              <PhoneInput
                country={"in"}
                value={form.phone}
                onChange={(phone) => setForm({ ...form, phone })}
                containerClass="!w-full !bg-white/5 !border !border-white/10 !rounded-lg"
                inputClass="!w-full !h-[44px] !bg-transparent !text-white !border-none !text-sm"
                buttonClass="!bg-transparent !border-none"
              />

              <button
                onClick={handlePayment}
                className="w-full py-3 rounded-lg font-semibold text-sm bg-gradient-to-r from-cyan-500 to-blue-500"
              >
                {loading ? "Processing..." : `Pay ₹${course.discountedPrice}`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}