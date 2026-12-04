"use client";

import { motion } from "framer-motion";
import { useState } from "react";
import { FileText, ArrowRight } from "lucide-react";

export default function PlacementForm() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    mobile: "",
    gender: "",
    college: "",
    degree: "",
    country: "",
    "session-date": "" // Matches PHP
  });

  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm({
      ...form,
      [name]: value
    });
  };

 const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  setLoading(true);

  try {
    const formData = new FormData();
    for (const key in form) {
      formData.append(key, form[key as keyof typeof form]);
    }

    const res = await fetch("https://nityacloudtech.com/placement_training.php", {
      method: "POST",
      body: formData
    });

    const data = await res.json(); // <-- JSON response from PHP
    console.log(data);

    if (data.success) {
  
  setForm({
    name: "",
    email: "",
    mobile: "",
    gender: "",
    college: "",
    degree: "",
    country: "",
    "session-date": ""
  });
  window.location.href = "/careers/placement/placement-success"; // ✅ Redirect to Next.js success page
} else {
  alert("Error: " + (data.error || "Something went wrong"));
}

  } catch (error) {
    console.error("Error:", error);
    alert("Server error ❌");
  }

  setLoading(false);
};
  return (
    <section id="placement-form" className="py-2 border-t border-white/10">
      <div className="grid lg:grid-cols-12 gap-12 lg:gap-16 items-start max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, x: -50 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="lg:col-span-12 p-10 md:p-12 rounded-3xl bg-slate-50 border border-slate-200 shadow-[0_25px_60px_rgba(0,0,0,0.05)]"
        >
          <h2 className="text-3xl font-bold text-slate-900 mb-8 flex items-center gap-3 tracking-tight">
            <FileText className="text-blue-600" /> Placement Registration
          </h2>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              {[
                { label: "Full Name", name: "name", type: "text" },
                { label: "Course Name", name: "degree", type: "text" },
                { label: "Mobile Number", name: "mobile", type: "tel" },
                { label: "Email Address", name: "email", type: "email" },
                { label: "College Name", name: "college", type: "text" },
                { label: "Gender", name: "gender", type: "text" },
                { label: "Country", name: "country", type: "text" },
                { label: "Session Date", name: "session-date", type: "text", placeholder: "DD/MM/YYYY" }
              ].map((field, i) => (
                <div key={i} className="flex flex-col gap-2">
                  <label className="text-xs font-black text-slate-500 uppercase tracking-widest">{field.label}</label>
                  <input
                    type={field.type}
                    name={field.name}
                    value={form[field.name as keyof typeof form]}
                    onChange={handleChange}
                    placeholder={field.placeholder || `Enter your ${field.label.toLowerCase()}`}
                    className="w-full bg-white border border-slate-200 text-slate-900 text-sm rounded-xl focus:ring-2 focus:ring-blue-600 focus:border-transparent block p-4 transition-all outline-none shadow-sm"
                    required
                  />
                </div>
              ))}
            </div>

            <motion.button
              type="submit"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              disabled={loading}
              className="w-full py-5 rounded-2xl font-bold text-white bg-slate-900 hover:bg-blue-600 shadow-lg shadow-slate-900/10 transition-all uppercase tracking-widest text-sm mt-4 flex items-center justify-center gap-2"
            >
              {loading ? "Submitting..." : "Register For Placement Support"}
              <ArrowRight size={18} />
            </motion.button>
          </form>
        </motion.div>
      </div>
    </section>
  );
}