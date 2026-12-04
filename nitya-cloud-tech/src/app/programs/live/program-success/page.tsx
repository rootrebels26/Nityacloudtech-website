"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  ArrowRight,
  Sparkles,
  MessageCircle,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { programs } from "../data/programData"; // adjust path if needed

export default function ProgramSuccess() {
  const searchParams = useSearchParams();

  const selectedProgram = useMemo(() => {
    const slug = searchParams.get("slug");

    if (!slug) return null;

    return programs[slug as keyof typeof programs] || null;
  }, [searchParams]);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-black px-6">
      {/* Subtle glow */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(37,99,235,0.15),transparent_60%)]" />

      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 w-full max-w-md"
      >
        <div className="rounded-3xl border border-white/10 bg-[#0B0F19] p-10 text-center shadow-[0_30px_80px_rgba(0,0,0,0.6)]">
          {/* Icon */}
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2 }}
            className="mb-6 flex justify-center"
          >
            <CheckCircle2 className="text-green-500" size={60} />
          </motion.div>

          {/* Tag */}
          <div className="mb-4 flex justify-center">
            <div className="flex items-center gap-2 rounded-full bg-blue-600/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-blue-400">
              <Sparkles size={14} />
              Enrollment Successful
            </div>
          </div>

          {/* Heading */}
          <h1 className="mb-2 text-2xl font-semibold text-white">
            Payment Successful 🎉
          </h1>

          <p className="mb-4 text-sm text-slate-400">
            Your registration has been completed successfully.
            <br />
            You will receive further details via email shortly.
          </p>

          {selectedProgram?.title && (
            <p className="mb-6 text-sm font-medium text-blue-300">
              Program: {selectedProgram.title}
            </p>
          )}

          {/* WhatsApp Notice */}
          <div className="mb-6 rounded-2xl border border-green-500/20 bg-green-500/5 px-4 py-3 text-sm text-green-300">
            👉 Join the WhatsApp group to get session links, updates, and class announcements.
          </div>

          {/* Buttons */}
          <div className="flex flex-col gap-4">
            {selectedProgram?.whatsappLink ? (
              <a
                href={selectedProgram.whatsappLink}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full"
              >
                <button className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 py-3 font-medium text-white transition hover:bg-green-500">
                  <MessageCircle size={18} />
                  Join WhatsApp Group
                </button>
              </a>
            ) : (
              <div className="rounded-lg border border-yellow-500/20 bg-yellow-500/5 px-4 py-3 text-sm text-yellow-300">
                WhatsApp group link will be shared with you shortly.
              </div>
            )}

            <Link href="/">
              <button className="w-full rounded-lg bg-blue-600 py-3 text-white font-medium transition hover:bg-blue-500">
                Go to Home
              </button>
            </Link>

            <Link href="/programs">
              <button className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 py-3 text-slate-300 transition hover:bg-white/5">
                Explore More Programs
                <ArrowRight size={16} />
              </button>
            </Link>
          </div>
        </div>
      </motion.div>
    </div>
  );
}