"use client";

import Link from "next/link";
import { CheckCircle } from "lucide-react";

export default function SuccessPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center px-6 relative overflow-hidden">

      {/* Glow Effects */}
      <div className="absolute top-[-10%] right-[-5%] w-[40%] h-[40%] bg-blue-600/10 blur-[120px] rounded-full" />
      <div className="absolute bottom-[-10%] left-[-5%] w-[35%] h-[35%] bg-indigo-500/10 blur-[120px] rounded-full" />

      {/* Card */}
      <div className="max-w-md w-full bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-8 text-center shadow-[0_20px_60px_-10px_rgba(0,0,0,0.7)] z-10">
        
        {/* Icon */}
        <CheckCircle className="text-green-400 mx-auto mb-4" size={60} />

        {/* Title */}
        <h1 className="text-2xl font-bold">
          🎉 Payment Successful
        </h1>

        {/* Message */}
        <p className="text-slate-300 mt-3">
          Your enrollment has been completed successfully.
        </p>

        {/* Info */}
        <p className="text-slate-400 mt-4 text-sm">
          You will receive course access details on your email shortly 
        </p>

        {/* Buttons */}
        <div className="mt-6 space-y-3">

          {/* Explore Courses */}
          <Link
            href="/recorded"
            className="block w-full px-6 py-3 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:opacity-90 transition"
          >
            Explore More Courses
          </Link>

          {/* Home */}
          <Link
            href="/"
            className="block w-full px-6 py-3 rounded-lg bg-white/10 hover:bg-white/20 transition"
          >
            Go to Home
          </Link>

        </div>

      </div>
    </div>
  );
}