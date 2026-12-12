"use client";

import { useParams } from "next/navigation";
import { workshops } from "../../data/workshopData";
import { useState } from "react";
import Script from "next/script";
import { User, Mail, Sparkles, GraduationCap } from "lucide-react";
import PhoneInput from "react-phone-input-2";

export default function RegisterPage() {
  const { slug } = useParams();
  const workshop = workshops.find((w) => w.slug === slug);

  const [form, setForm] = useState({
    name: "",
    email: "",
    college: "",
    phone: "",
  });

  const [loading, setLoading] = useState(false);

  if (!workshop) {
    return <div className="text-white text-center mt-10">Workshop not found</div>;
  }

  const isValidCollegeName = (college: string) => {
    const collegeRegex = /^[a-zA-Z\s.,&()-]+$/;

    return (
      collegeRegex.test(college) &&
      !college.includes("@") &&
      !/\d/.test(college)
    );
  };

  const handlePayment = async () => {
    if (!form.name || !form.email || !form.college || !form.phone) {
      alert("Please fill all details");
      return;
    }

    if (!isValidCollegeName(form.college)) {
      alert("Please enter a valid college name only. Email or numbers are not allowed.");
      return;
    }

    if (workshop.fees === 0) {
      setLoading(true);

      try {
        const res = await fetch("/api/save_payment", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name: form.name,
            email: form.email,
            college: form.college,
            phone: form.phone,
            courseSlug: slug,
            paymentId: "FREE_REGISTRATION",
            orderId: "FREE_ORDER",
            type: workshop.type,
          }),
        });

        if (!res.ok) {
          throw new Error("Registration failed");
        }

        window.location.href = `/workshops/success?slug=${slug}`;
      } catch (error) {
        console.error(error);
        alert("Registration failed");
        setLoading(false);
      }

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
          courseType: workshop.type,
        }),
      });

      const data = await res.json();

      if (!data?.id) {
        alert("Failed to create order");
        setLoading(false);
        return;
      }

      const options = {
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount: data.amount,
        currency: "INR",
        name: "Nitya CloudTech",
        description: workshop.title,
        order_id: data.id,

        handler: async function (response: {
          razorpay_payment_id: string;
          razorpay_order_id: string;
          razorpay_signature: string;
        }) {
          setLoading(true);

          try {
            const saveRes = await fetch("/api/save_payment", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                name: form.name,
                email: form.email,
                college: form.college,
                phone: form.phone,
                courseSlug: slug,
                paymentId: response.razorpay_payment_id,
                orderId: response.razorpay_order_id,
                razorpaySignature: response.razorpay_signature,
                type: workshop.type,
              }),
            });

            if (!saveRes.ok) {
              throw new Error("Payment save failed");
            }

            window.location.href = `/workshops/success?slug=${slug}`;
          } catch (error) {
            console.error(error);
            alert("Payment save failed");
            setLoading(false);
          }
        },

        modal: {
          ondismiss: function () {
            setLoading(false);
          },
        },
      };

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
      const rzp = new RazorpayCtor(options);

      setLoading(false);
      rzp.open();
    } catch (error) {
      console.error(error);
      alert("Something went wrong");
      setLoading(false);
    }
  };

  return (
    <>
      {loading && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-[#FAF8FF] y2k-artboard-grid">
          <div className="y2k-card flex flex-col items-center gap-5 px-10 py-8">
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
                {workshop.fees === 0
                  ? "Completing your registration..."
                  : "Processing your payment..."}
              </p>
            </div>

            <div className="h-2 w-40 overflow-hidden rounded-full border border-[#111111] bg-[#FAF8FF]">
              <div className="h-full w-full animate-pulse bg-[#7CFF00]" />
            </div>
          </div>
        </div>
      )}

      <div className="flex min-h-screen items-center justify-center bg-[#FAF8FF] px-6 py-20 text-[#111111] y2k-artboard-grid">
        <Script
          src="https://checkout.razorpay.com/v1/checkout.js"
          strategy="lazyOnload"
        />

        <div className="w-full max-w-md">
          <div className="y2k-card p-8">
            <div className="mb-6 flex justify-center">
              <div className="font-y2k-mono flex items-center gap-2 rounded-full border border-[#111111] bg-[#7CFF00] px-4 py-1.5 text-xs font-bold text-[#111111]">
                <Sparkles size={14} />
                Live Workshop
              </div>
            </div>

            <h1 className="font-jakarta mb-2 text-center text-2xl font-extrabold text-[#111111]">
              Register Now
            </h1>

            <p className="mb-6 text-center text-sm text-[#4A4A5A]">
              Join <span className="font-bold text-[#111111]">{workshop.title}</span>
            </p>

            <div className="space-y-4">
              <div className="relative">
                <User
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4A4A5A]"
                />
                <input
                  placeholder="Full Name"
                  value={form.name}
                  onChange={(e) =>
                    setForm({ ...form, name: e.target.value })
                  }
                  className="w-full rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] py-2.5 pl-10 pr-4 text-sm text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#C9B3FF]"
                />
              </div>

              <div className="relative">
                <Mail
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4A4A5A]"
                />
                <input
                  type="email"
                  placeholder="Email Address"
                  value={form.email}
                  onChange={(e) =>
                    setForm({ ...form, email: e.target.value })
                  }
                  className="w-full rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] py-2.5 pl-10 pr-4 text-sm text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#C9B3FF]"
                />
              </div>

              <div className="relative">
                <GraduationCap
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4A4A5A]"
                />
                <input
                  placeholder="College / University Name"
                  value={form.college}
                  onChange={(e) => {
                    const value = e.target.value;

                    // Allows only alphabets, spaces, dot, comma, &, hyphen, brackets
                    if (/^[a-zA-Z\s.,&()-]*$/.test(value)) {
                      setForm({ ...form, college: value });
                    }
                  }}
                  className="w-full rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] py-2.5 pl-10 pr-4 text-sm text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#C9B3FF]"
                />
              </div>

              <PhoneInput
                country={"in"}
                value={form.phone}
                onChange={(phone) => setForm({ ...form, phone })}
                containerClass="!w-full !bg-[#FAF8FF] !border-[1.5px] !border-[#111111] !rounded-xl"
                inputClass="!w-full !h-[44px] !bg-transparent !text-[#111111] !border-none !text-sm"
                buttonClass="!bg-transparent !border-none"
              />

              <button
                onClick={handlePayment}
                disabled={loading}
                className="y2k-btn-accent w-full py-3 text-sm disabled:opacity-60"
              >
                {loading
                  ? workshop.fees === 0
                    ? "Registering..."
                    : "Processing..."
                  : workshop.fees === 0
                  ? "Register for Free"
                  : `Pay ₹${workshop.fees}`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}