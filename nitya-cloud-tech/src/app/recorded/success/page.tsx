"use client";

import Link from "next/link";
import { CheckCircle } from "lucide-react";

export default function SuccessPage() {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#FAF8FF] px-6 text-[#111111] y2k-artboard-grid">

      {/* Card */}
      <div className="y2k-card z-10 w-full max-w-md p-8 text-center">
        
        {/* Icon */}
        <CheckCircle className="mx-auto mb-4 text-[#16A34A]" size={60} />

        {/* Title */}
        <h1 className="font-jakarta text-2xl font-extrabold text-[#111111]">
          Payment Successful
        </h1>

        {/* Message */}
        <p className="mt-3 text-[#4A4A5A]">
          Your enrollment has been completed successfully.
        </p>

        {/* Info */}
        <p className="mt-4 text-sm text-[#4A4A5A]">
          You will receive course access details on your email shortly 
        </p>

        {/* Buttons */}
        <div className="mt-6 space-y-3">

          {/* Explore Courses */}
          <Link
            href="/recorded"
            className="y2k-btn-accent block w-full px-6 py-3 text-sm"
          >
            Explore More Courses
          </Link>

          {/* Home */}
          <Link
            href="/"
            className="y2k-btn-secondary block w-full px-6 py-3 text-sm"
          >
            Go to Home
          </Link>

        </div>

      </div>
    </div>
  );
}