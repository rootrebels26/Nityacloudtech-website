"use client";

import { motion } from "framer-motion";
import { useState } from "react";

export default function InternshipForm() {

  const [form, setForm] = useState({
    name: "",
    email: "",
    mobile: "",
    collage: "",
    state: "",
    degree: "",
    gender: ""
  });

  const [loading, setLoading] = useState(false);

  // Handle Input Change
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  // Handle Submit
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/intern_free.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          name: form.name,
          email: form.email,
          mobile: form.mobile,
          collage: form.collage, // must match PHP
          state: form.state,
          degree: form.degree,
          gender: form.gender
        })
      });

      const data = await res.text();

      // ✅ SUCCESS REDIRECT
      if (data.includes("success")) {
        window.location.href = "/careers/internship/success";
        return;
      } else {
        alert("Something went wrong ❌");
      }

    } catch (error) {
      console.error("Error:", error);
      alert("Server error ❌");
    }

    setLoading(false);
  };

  return (
    <section id="internship-form" className="py-28 border-t border-white/10">
      <div className="max-w-4xl mx-auto px-6">

        {/* Heading */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <h2 className="text-5xl font-bold gradient-text mb-6">
            Apply for Internship
          </h2>

          <p className="text-slate-400 text-lg">
            Fill out the form below and our team will get in touch with you
            regarding the internship program.
          </p>
        </motion.div>

        {/* Form Card */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="glass-panel rounded-2xl p-10 border border-white/10"
        >

          <form onSubmit={handleSubmit} className="grid md:grid-cols-2 gap-6">

            {/* Name */}
            <div className="flex flex-col">
              <label className="text-slate-300 mb-2">Full Name</label>
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                type="text"
                placeholder="Enter your name"
                required
                className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Email */}
            <div className="flex flex-col">
              <label className="text-slate-300 mb-2">Email</label>
              <input
                name="email"
                value={form.email}
                onChange={handleChange}
                type="email"
                placeholder="Enter your email"
                required
                className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Mobile */}
            <div className="flex flex-col">
              <label className="text-slate-300 mb-2">Phone Number</label>
              <input
                name="mobile"
                value={form.mobile}
                onChange={handleChange}
                type="tel"
                placeholder="Enter phone number"
                required
                className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* College */}
            <div className="flex flex-col">
              <label className="text-slate-300 mb-2">College / University</label>
              <input
                name="collage"
                value={form.collage}
                onChange={handleChange}
                type="text"
                placeholder="Enter your college"
                required
                className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Course */}
            <div className="flex flex-col">
              <label className="text-slate-300 mb-2">Course</label>
              <input
                name="degree"
                value={form.degree}
                onChange={handleChange}
                type="text"
                placeholder="Example: BCA, MCA, B.Tech"
                required
                className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* State */}
            <div className="flex flex-col">
              <label className="text-slate-300 mb-2">State</label>
              <input
                name="state"
                value={form.state}
                onChange={handleChange}
                type="text"
                placeholder="Enter your State"
                required
                className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Gender */}
            <div className="flex flex-col md:col-span-2">
              <label className="text-slate-300 mb-2">Gender</label>
              <input
                name="gender"
                value={form.gender}
                onChange={handleChange}
                type="text"
                placeholder="Enter gender"
                className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Submit */}
            <div className="md:col-span-2 text-center mt-6">
              <motion.button
                type="submit"
                disabled={loading}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="px-12 py-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-lg shadow-lg transition"
              >
                {loading ? "Submitting..." : "Submit Application"}
              </motion.button>
            </div>

          </form>
        </motion.div>
      </div>
    </section>
  );
}