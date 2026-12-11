"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { CheckCircle2, ArrowRight, Sparkles } from "lucide-react";

export default function RegisterSuccess() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF8FF] px-6 py-20 text-[#111111] y2k-artboard-grid">

      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 40 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="y2k-card w-full max-w-2xl p-10 text-center md:p-12"
      >

        {/* Icon */}
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.2, type: "spring", stiffness: 120 }}
          className="flex justify-center mb-6"
        >
          <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#111111] bg-[#7CFF00]">
            <CheckCircle2 className="text-[#111111]" size={40} />
          </div>
        </motion.div>

        {/* Tag */}
        <div className="mb-4 inline-flex items-center justify-center gap-2 rounded-full border border-[#111111] bg-[#F3ECFF] px-4 py-1.5">
          <Sparkles className="text-[#6D28D9]" size={16} />
          <span className="font-y2k-mono text-xs font-bold uppercase tracking-widest text-[#111111]">
            Registration Complete
          </span>
        </div>

        {/* Heading */}
        <h1 className="font-jakarta mb-4 text-3xl font-extrabold text-[#111111] md:text-4xl">
          You&apos;re Successfully Registered
        </h1>

        {/* Description */}
        <p className="mb-8 text-lg leading-relaxed text-[#4A4A5A]">
          Thank you for registering with{" "}
          <span className="font-bold text-[#6D28D9]">
            Nitya CloudTech
          </span>.  
          Our team will connect with you shortly regarding the next steps.
        </p>

        {/* Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center">

          <Link href="/careers/work-opportunity">
            <button className="y2k-btn-accent flex items-center gap-2 px-6 py-3.5 text-sm">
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