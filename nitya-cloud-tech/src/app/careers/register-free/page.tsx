"use client";

import { motion } from "framer-motion";
import { useState } from "react";
import {
  User,
  Mail,
  Phone,
  Briefcase,
  Layers,
  VenusAndMars,
  Sparkles,
} from "lucide-react";

export default function RegisterFree() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    mobile: "",
    gender: "",
    Special: "",
    Job: "",
    exp: "",
  });

  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    try {
      const formData = new FormData();
      Object.entries(form).forEach(([k, v]) => formData.append(k, v));

      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/submitfreelance.php`, {
        method: "POST",
        body: formData,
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
    <main className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-100 flex items-center justify-center px-6 py-20">

      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-4xl p-12 rounded-[2.5rem] bg-white border border-slate-200 shadow-[0_25px_60px_rgba(0,0,0,0.05)]"
      >

        {/* ✅ Plan Tag */}
        <div className="text-center mb-8 flex items-center justify-center">
          <div className="flex items-center gap-2 px-6 py-2 rounded-full bg-blue-50 text-blue-600 text-xs font-bold tracking-widest uppercase shadow-sm">
            <Sparkles className="text-blue-600 animate-pulse drop-shadow-sm" size={16} />
            <span>Standard Plan</span>
          </div>
        </div>

        {/* Heading */}
        <h2 className="text-3xl font-bold text-center text-slate-900">
          Start Your Journey
        </h2>
        <p className="text-center text-slate-500 mt-2 mb-10">
          Register for standard access to opportunities
        </p>

        {/* FORM */}
        <form onSubmit={handleSubmit} className="grid md:grid-cols-2 gap-6">

          {/* Name */}
          <div className="relative">
            <User className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-600" />
            <input
              name="name"
              placeholder="Full Name"
              onChange={handleChange}
              required
              className="w-full pl-12 pr-4 py-4 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-600 outline-none placeholder:text-slate-400 text-slate-800 font-medium"
            />
          </div>

          {/* Email */}
          <div className="relative">
            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-600" />
            <input
              name="email"
              type="email"
              placeholder="Email Address"
              onChange={handleChange}
              required
              className="w-full pl-12 pr-4 py-4 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-600 outline-none placeholder:text-slate-400 text-slate-800 font-medium"
            />
          </div>

          {/* Mobile */}
          <div className="relative">
            <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-600" />
            <input
              name="mobile"
              placeholder="Mobile Number"
              onChange={handleChange}
              required
              className="w-full pl-12 pr-4 py-4 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-600 outline-none placeholder:text-slate-400 text-slate-800 font-medium"
            />
          </div>

          {/* Gender */}
          <div className="relative">
            <VenusAndMars className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-600" />
            <input
              name="gender"
              placeholder="Gender"
              onChange={handleChange}
              className="w-full pl-12 pr-4 py-4 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-600 outline-none placeholder:text-slate-400 text-slate-800 font-medium"
            />
          </div>

          {/* Specialization */}
          <div className="relative">
            <Layers className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-600" />
            <input
              name="Special"
              placeholder="Specialization"
              onChange={handleChange}
              required
              className="w-full pl-12 pr-4 py-4 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-600 outline-none placeholder:text-slate-400 text-slate-800 font-medium"
            />
          </div>

          {/* Job */}
          <div className="relative">
            <Briefcase className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-600" />
            <input
              name="Job"
              placeholder="Job Type"
              onChange={handleChange}
              required
              className="w-full pl-12 pr-4 py-4 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-600 outline-none placeholder:text-slate-400 text-slate-800 font-medium"
            />
          </div>

          {/* Experience */}
          <div className="relative md:col-span-2">
            <User className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-600" />
            <input
              name="exp"
              placeholder="Experience (years)"
              onChange={handleChange}
              required
              className="w-full pl-12 pr-4 py-4 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-600 outline-none placeholder:text-slate-400 text-slate-800 font-medium"
            />
          </div>

          {/* Button */}
          <button
            type="submit"
            className="md:col-span-2 mt-4 py-5 rounded-2xl font-bold text-white bg-blue-600 hover:bg-blue-500 transition-all shadow-lg shadow-blue-600/20"
          >
            {loading ? "Submitting..." : "Complete Registration"}
          </button>

        </form>
      </motion.div>
    </main>
  );
}