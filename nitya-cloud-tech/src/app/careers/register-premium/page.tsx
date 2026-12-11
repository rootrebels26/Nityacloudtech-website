"use client";

import { motion } from "framer-motion";
import { useState } from "react";
import {
  User,
  Mail,
  Phone,
  Briefcase,
  Layers,
  CreditCard,
  Sparkles
} from "lucide-react";

export default function RegisterPremium() {
  const [form, setForm] = useState({
    tid: "",
    name: "",
    email: "",
    mobile: "",
    gender: "",
    Special: "",
    Job: "",
    exp: ""
  });

  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    try {
      const formData = new FormData();
      Object.entries(form).forEach(([k, v]) => formData.append(k, v));

      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/submitfreelance_premium.php`, {
        method: "POST",
        body: formData
      });

      const text = await res.text();

      if (text.includes("success") || res.ok) {
        window.location.href = "/careers/register-success";
      } else {
        alert("Something went wrong ❌");
      }

    } catch (error) {
      console.error(error);
      alert("Server error ❌");
    }

    setLoading(false);
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF8FF] px-6 py-20 text-[#111111] y2k-artboard-grid">

      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="y2k-card w-full max-w-4xl p-8 md:p-12"
      >

        {/* Premium Tag */}
        <div className="mb-8 flex items-center justify-center text-center">
          <div className="font-y2k-mono flex items-center gap-2 rounded-full border border-[#111111] bg-[#7CFF00] px-6 py-1.5 text-xs font-bold uppercase tracking-widest text-[#111111]">
            
            <Sparkles className="text-[#111111]" size={15} />
            
            <span>Premium Candidate</span>
          </div>
        </div>

        {/* Heading */}
        <h2 className="font-jakarta text-center text-3xl font-extrabold text-[#111111]">
          Unlock Premium Access
        </h2>
        <p className="mt-2 mb-10 text-center text-[#4A4A5A]">
          Get priority visibility &amp; exclusive opportunities
        </p>

        {/* FORM */}
        <form onSubmit={handleSubmit} className="grid md:grid-cols-2 gap-6">

          {/* Transaction ID */}
          <div className="relative">
            <CreditCard className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6D28D9]" />
            <input
              name="tid"
              placeholder="Transaction ID"
              onChange={handleChange}
              required
              className="w-full rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] py-4 pl-12 pr-4 text-[#111111] placeholder:text-[#6B6B7A] outline-none focus:ring-2 focus:ring-[#C9B3FF]"
            />
          </div>

          {/* Name */}
          <div className="relative">
            <User className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6D28D9]" />
            <input
              name="name"
              placeholder="Full Name"
              onChange={handleChange}
              required
              className="w-full rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] py-4 pl-12 pr-4 text-[#111111] placeholder:text-[#6B6B7A] outline-none focus:ring-2 focus:ring-[#C9B3FF]"
            />
          </div>

          {/* Email */}
          <div className="relative">
            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6D28D9]" />
            <input
              name="email"
              type="email"
              placeholder="Email Address"
              onChange={handleChange}
              required
              className="w-full rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] py-4 pl-12 pr-4 text-[#111111] placeholder:text-[#6B6B7A] outline-none focus:ring-2 focus:ring-[#C9B3FF]"
            />
          </div>

          {/* Mobile */}
          <div className="relative">
            <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6D28D9]" />
            <input
              name="mobile"
              placeholder="Mobile Number"
              onChange={handleChange}
              required
              className="w-full rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] py-4 pl-12 pr-4 text-[#111111] placeholder:text-[#6B6B7A] outline-none focus:ring-2 focus:ring-[#C9B3FF]"
            />
          </div>

          {/* Gender */}
          <div className="relative">
            <User className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6D28D9]" />
            <input
              name="gender"
              placeholder="Gender"
              onChange={handleChange}
              className="w-full rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] py-4 pl-12 pr-4 text-[#111111] placeholder:text-[#6B6B7A] outline-none focus:ring-2 focus:ring-[#C9B3FF]"
            />
          </div>

          {/* Special */}
          <div className="relative">
            <Layers className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6D28D9]" />
            <input
              name="Special"
              placeholder="Specialization"
              onChange={handleChange}
              required
              className="w-full rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] py-4 pl-12 pr-4 text-[#111111] placeholder:text-[#6B6B7A] outline-none focus:ring-2 focus:ring-[#C9B3FF]"
            />
          </div>

          {/* Job */}
          <div className="relative">
            <Briefcase className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6D28D9]" />
            <input
              name="Job"
              placeholder="Job Type"
              onChange={handleChange}
              required
              className="w-full rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] py-4 pl-12 pr-4 text-[#111111] placeholder:text-[#6B6B7A] outline-none focus:ring-2 focus:ring-[#C9B3FF]"
            />
          </div>

          {/* Experience */}
          <div className="relative">
            <User className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6D28D9]" />
            <input
              name="exp"
              placeholder="Experience (years)"
              onChange={handleChange}
              required
              className="w-full rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] py-4 pl-12 pr-4 text-[#111111] placeholder:text-[#6B6B7A] outline-none focus:ring-2 focus:ring-[#C9B3FF]"
            />
          </div>

          {/* Button */}
          <button
            type="submit"
            className="y2k-btn-accent mt-4 py-4 text-sm md:col-span-2"
          >
            {loading ? "Submitting..." : "Complete Premium Registration"}
          </button>

        </form>
      </motion.div>
    </main>
  );
}