"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { CheckCircle2, ArrowRight, Sparkles } from "lucide-react";

export default function RegisterSuccess() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-100 flex items-center justify-center px-6 py-20">

      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 40 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-2xl p-12 rounded-[2.5rem] bg-white border border-slate-200 shadow-[0_30px_80px_rgba(0,0,0,0.08)] text-center"
      >

        {/* Icon */}
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.2, type: "spring", stiffness: 120 }}
          className="flex justify-center mb-6"
        >
          <div className="w-20 h-20 flex items-center justify-center rounded-full bg-green-100">
            <CheckCircle2 className="text-green-600" size={40} />
          </div>
        </motion.div>

        {/* Tag */}
        <div className="flex justify-center items-center gap-2 mb-4">
          <Sparkles className="text-blue-600" size={18} />
          <span className="text-xs font-bold uppercase tracking-widest text-blue-600">
            Registration Complete
          </span>
        </div>

        {/* Heading */}
        <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 mb-4">
          You&apos;re Successfully Registered 🎉
        </h1>

        {/* Description */}
        <p className="text-slate-600 text-lg leading-relaxed mb-8">
          Thank you for registering with{" "}
          <span className="font-semibold text-blue-600">
            Nitya CloudTech
          </span>.  
          Our team will connect with you shortly regarding the next steps.
        </p>

        {/* Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center">

          <Link href="/careers/work-opportunity">
            <button className="px-6 py-4 rounded-xl bg-slate-900 text-white font-bold hover:bg-blue-600 transition flex items-center gap-2">
              Back to Opportunities
              <ArrowRight size={18} />
            </button>
          </Link>

          <a
            href="https://chat.whatsapp.com/H4wFmv54LC3BuewrN7zXGf"
            target="_blank"
            className="px-6 py-4 rounded-xl bg-green-500 text-white font-bold hover:bg-green-600 transition"
          >
            Join WhatsApp Group
          </a>

        </div>

      </motion.div>
    </main>
  );
}