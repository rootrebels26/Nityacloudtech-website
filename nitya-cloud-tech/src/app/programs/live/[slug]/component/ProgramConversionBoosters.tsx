"use client";

import { useEffect, useState } from "react";
import { Clock, Users, Zap, MessageCircle, X, ChevronLeft } from "lucide-react";
import LiveEnrollmentToast from "./LiveEnrollmentToast";

interface Props {
  slug: string;
  whatsappNumber: string; 
}

export default function ProgramConversionBoosters({
  slug,
  whatsappNumber
}: Props) {
  const [totalEnrollments, setTotalEnrollments] = useState(0);
  const [isOpen, setIsOpen] = useState(false);

  const [timeLeft, setTimeLeft] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  const maxSeats = 50;
  const fallbackEnrollments = 42;

  const enrolledCount =
    totalEnrollments > 0 ? totalEnrollments : fallbackEnrollments;

  const seatsLeft = Math.max(maxSeats - enrolledCount, 3);

  const batchStartDate = new Date("2026-05-06T21:00:00+05:30").getTime();

  useEffect(() => {
    const fetchEnrollments = async () => {
      try {
        const res = await fetch("/api/live-enrollments", {
          cache: "no-store",
        });

        const data = await res.json();

        if (data.success) {
          setTotalEnrollments(Number(data.total || 0));
        }
      } catch (error) {
        console.error("Enrollment fetch failed:", error);
      }
    };

    fetchEnrollments();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date().getTime();
      const distance = batchStartDate - now;

      if (distance <= 0) {
        setTimeLeft({
          days: 0,
          hours: 0,
          minutes: 0,
          seconds: 0,
        });
        return;
      }

      setTimeLeft({
        days: Math.floor(distance / (1000 * 60 * 60 * 24)),
        hours: Math.floor((distance / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((distance / (1000 * 60)) % 60),
        seconds: Math.floor((distance / 1000) % 60),
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [batchStartDate]);

  if (slug !== "microsoft-fabric-data-engineer") return null;

  const handleEnrollClick = () => {
    const pricingSection = document.getElementById("pricing");
    pricingSection?.scrollIntoView({ behavior: "smooth" });
  };
  const whatsappMessage = encodeURIComponent(
  "Hi, I am interested in the Microsoft Fabric Data Engineer Program. Please share the details."
);

const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${whatsappMessage}`;

  return (
    <>
      <LiveEnrollmentToast />

      {/* Desktop Side Toggle */}
      <button
        onClick={() => setIsOpen(true)}
        className={`fixed right-0 top-[42%] z-[999] hidden -translate-y-1/2 items-center gap-2 rounded-l-2xl border border-r-0 border-cyan-400/20 bg-slate-950/90 px-3 py-4 text-white shadow-2xl backdrop-blur-xl transition-all duration-300 lg:flex ${
          isOpen ? "translate-x-full opacity-0" : "translate-x-0 opacity-100"
        }`}
      >
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
        </span>

        <span className="[writing-mode:vertical-rl] rotate-180 text-xs font-bold tracking-wide text-cyan-100">
          Live Batch Info
        </span>

        <ChevronLeft size={16} className="text-cyan-300" />
      </button>

      {/* Desktop Slide Panel */}
      <div
        className={`fixed right-5 top-[42%] z-[999] hidden w-[285px] -translate-y-1/2 rounded-3xl border border-white/15 bg-slate-950/90 p-4 text-white shadow-2xl backdrop-blur-xl transition-all duration-300 lg:block ${
          isOpen
            ? "translate-x-0 opacity-100"
            : "pointer-events-none translate-x-[130%] opacity-0"
        }`}
      >
        <button
          onClick={() => setIsOpen(false)}
          className="absolute right-3 top-3 rounded-full border border-white/10 bg-white/5 p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          <X size={15} />
        </button>

        <div className="mb-4 flex items-center gap-2 pr-8">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
          </span>

          <p className="text-xs font-semibold text-emerald-300">
            Live Batch Update
          </p>
        </div>

        <div className="space-y-3">
          <div className="rounded-2xl border border-cyan-400/15 bg-cyan-400/10 p-3">
            <div className="flex items-center gap-2">
              <Users size={16} className="text-cyan-300" />
              <p className="text-sm font-semibold">
                Only {seatsLeft} seats left
              </p>
            </div>
            <p className="mt-1 text-xs text-slate-300">
              {enrolledCount}+ learners already showed interest
            </p>
          </div>

          <div className="rounded-2xl border border-orange-400/15 bg-orange-400/10 p-3">
            <div className="flex items-center gap-2">
              <Clock size={16} className="text-orange-300" />
              <p className="text-sm font-semibold">Batch starts soon</p>
            </div>

            <div className="mt-3 grid grid-cols-4 gap-1 text-center">
              <div>
                <p className="text-base font-bold">{timeLeft.days}</p>
                <p className="text-[10px] text-slate-400">Days</p>
              </div>
              <div>
                <p className="text-base font-bold">{timeLeft.hours}</p>
                <p className="text-[10px] text-slate-400">Hrs</p>
              </div>
              <div>
                <p className="text-base font-bold">{timeLeft.minutes}</p>
                <p className="text-[10px] text-slate-400">Min</p>
              </div>
              <div>
                <p className="text-base font-bold">{timeLeft.seconds}</p>
                <p className="text-[10px] text-slate-400">Sec</p>
              </div>
            </div>
          </div>

          <button
            onClick={handleEnrollClick}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-cyan-500/20 transition hover:scale-[1.02]"
          >
            <Zap size={16} />
            Enroll Now
          </button>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-400/20 bg-emerald-500/15 px-4 py-3 text-sm font-bold text-emerald-200 transition hover:bg-emerald-500/20"
          >
            <MessageCircle size={16} />
            Talk on WhatsApp
          </a>
        </div>
      </div>

      {/* Mobile Sticky CTA */}
      <div className="fixed bottom-0 left-0 right-0 z-[9999] border-t border-white/10 bg-slate-950/95 p-3 text-white shadow-2xl backdrop-blur-xl lg:hidden">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div>
            <p className="text-xs text-slate-400">Live batch filling fast</p>
            <p className="text-sm font-bold">Only {seatsLeft} seats left</p>
          </div>

          <div className="rounded-xl border border-orange-400/20 bg-orange-400/10 px-3 py-2 text-center">
            <p className="text-xs font-semibold text-orange-200">
              {timeLeft.days}d {timeLeft.hours}h {timeLeft.minutes}m
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={handleEnrollClick}
            className="rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-3 text-sm font-bold"
          >
            Enroll Now
          </button>

          <a
             href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-400/20 bg-emerald-500/15 px-4 py-3 text-sm font-bold text-emerald-200"
          >
            <MessageCircle size={16} />
            WhatsApp
          </a>
        </div>
      </div>
    </>
  );
}