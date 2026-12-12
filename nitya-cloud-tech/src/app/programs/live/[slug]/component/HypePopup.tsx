"use client";

import { useEffect, useMemo, useState } from "react";
import {
  X,
  Clock,
  Users,
  Trophy,
  ArrowRight,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function HypePopup() {
  const [show, setShow] = useState(false);

  const batchDate = useMemo(() => new Date("2026-10-15T20:00:00+05:30"), []);
  const [timeLeft, setTimeLeft] = useState("");

  useEffect(() => {
    const showTimer = setTimeout(() => setShow(true), 3500);

    const countdown = setInterval(() => {
      const now = new Date().getTime();
      const distance = batchDate.getTime() - now;

      if (distance <= 0) {
        setTimeLeft("Batch starting soon");
        return;
      }

      const days = Math.floor(distance / (1000 * 60 * 60 * 24));
      const hours = Math.floor((distance / (1000 * 60 * 60)) % 24);
      const minutes = Math.floor((distance / (1000 * 60)) % 60);

      setTimeLeft(`${days}d ${hours}h ${minutes}m left`);
    }, 1000);

    return () => {
      clearTimeout(showTimer);
      clearInterval(countdown);
    };
  }, [batchDate]);

  const scrollToPricing = () => {
    setShow(false);
    document.getElementById("pricing")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  return (
    <AnimatePresence>
      {show && (
        <motion.div
  initial={{ opacity: 0 }}
  animate={{ opacity: 1 }}
  exit={{ opacity: 0 }}
  className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#111111]/60 px-3 sm:px-4 backdrop-blur-sm"
>
  <motion.div
    initial={{ opacity: 0, y: 30, scale: 0.95 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    exit={{ opacity: 0, y: 20, scale: 0.95 }}
    transition={{ type: "spring", stiffness: 180, damping: 18 }}
    
    className="y2k-card relative w-full max-w-[95%] p-4 text-[#111111] sm:max-w-md sm:p-6 md:max-w-lg"
  >
    {/* Close */}
    <button
      onClick={() => setShow(false)}
      className="absolute right-3 top-3 sm:right-4 sm:top-4 rounded-full border border-[#111111] bg-[#FAF8FF] p-1.5 text-[#111111] hover:bg-[#7CFF00]"
    >
      <X size={16} />
    </button>

    {/* Badge */}
    <p className="font-y2k-mono inline-block rounded-full border border-[#111111] bg-[#7CFF00] px-2.5 py-0.5 text-[11px] font-bold text-[#111111] sm:text-xs">
      Limited Seats • High Demand
    </p>

    {/* Title */}
    <h2 className="font-jakarta mt-2 text-lg font-extrabold leading-tight text-[#111111] sm:text-xl md:text-2xl">
      Microsoft Fabric Batch
      <br />
      <span className="text-[#6D28D9]">Next Cohort Intake Open</span>
    </h2>

    {/* SMALL DESCRIPTION (SHORT) */}
    <p className="mt-2 text-xs sm:text-sm text-slate-600">
      Live training with real projects. Limited mentor-led seats.
    </p>

    {/* TIME + SEATS */}
    <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
      
      <div className="rounded-xl border bg-slate-50 p-3">
        <div className="flex items-center gap-2 text-red-500 text-xs font-semibold">
          <Clock size={14} />
          Time Left
        </div>
        <p className="text-sm sm:text-base font-bold">{timeLeft}</p>
      </div>

      <div className="rounded-xl border bg-slate-50 p-3">
        <div className="flex items-center gap-2 text-blue-600 text-xs font-semibold">
          <Users size={14} />
          Seats
        </div>
        <p className="text-sm sm:text-base font-bold">Limited</p>
      </div>
    </div>

    {/* SUCCESS PROOF (SHORTENED) */}
    <div className="mt-4 rounded-xl bg-green-50 p-3 text-xs sm:text-sm">
      <p className="font-semibold text-green-700 flex items-center gap-2">
        <Trophy size={14} />
        Student Success
      </p>
      <p className="mt-1 text-slate-700">
        Faiys → $100K • Sharayu → $150K
      </p>
    </div>

    {/* CTA */}
    <div className="mt-4 flex flex-col sm:flex-row gap-2 sm:gap-3">
      <button
        onClick={scrollToPricing}
        className="flex-1 rounded-xl bg-blue-600 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700"
      >
        Enroll Now
      </button>

      <a
        href="https://wa.me/918879994576"
        target="_blank"
        className="flex-1 rounded-xl border py-2.5 text-center text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-100"
      >
        WhatsApp
      </a>
    </div>
  </motion.div>
</motion.div>
      )}
    </AnimatePresence>
  );
}