"use client";

import { motion } from "framer-motion";
import { ShieldCheck, Mail, PlayCircle } from "lucide-react";
import Link from "next/link";

type RecordedAccessGateProps = {
  slug: string;
  email: string;
  otp: string;
  otpSent: boolean;
  checking: boolean;
  message: string;
  onEmailChange: (value: string) => void;
  onOtpChange: (value: string) => void;
  onSendOtp: () => void;
  onVerifyOtp: () => void;
};

export default function RecordedAccessGate({
  slug,
  email,
  otp,
  otpSent,
  checking,
  message,
  onEmailChange,
  onOtpChange,
  onSendOtp,
  onVerifyOtp,
}: RecordedAccessGateProps) {
  return (
    <motion.div
      whileHover={{ scale: 1.005 }}
      className="y2k-card relative min-h-[420px] overflow-hidden text-[#111111]"
    >
      <div className="flex h-full flex-col items-center justify-center px-6 py-12 text-center">
        <ShieldCheck size={56} className="mb-5 text-[#6D28D9]" />

        <h3 className="font-jakarta mb-3 text-2xl font-extrabold text-[#111111]">
          Verify &amp; Unlock This Recorded Course
        </h3>

        <p className="mb-6 max-w-xl text-[#4A4A5A]">
          Enter the same email you used while purchasing this recorded course.
          We will send an OTP to verify access before unlocking lectures.
        </p>

        <div className="w-full max-w-2xl space-y-4">
          <div className="relative">
            <Mail
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6D28D9]"
            />
            <input
              type="email"
              value={email}
              onChange={(e) => onEmailChange(e.target.value)}
              placeholder="Enter your registered email"
              className="w-full rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] py-3 pl-10 pr-4 text-[#111111] placeholder:text-[#6B6B7A] outline-none focus:ring-2 focus:ring-[#C9B3FF]"
            />
          </div>

          {!otpSent ? (
            <button
              onClick={onSendOtp}
              disabled={checking}
              className="y2k-btn-accent w-full px-5 py-3 text-sm disabled:opacity-60 sm:w-auto"
            >
              {checking ? "Sending OTP..." : "Send OTP"}
            </button>
          ) : (
            <div className="space-y-4">
              <input
                type="text"
                value={otp}
                onChange={(e) => onOtpChange(e.target.value)}
                placeholder="Enter 6-digit OTP"
                className="w-full rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] px-4 py-3 text-[#111111] placeholder:text-[#6B6B7A] outline-none focus:ring-2 focus:ring-[#C9B3FF]"
              />

              <div className="flex flex-col justify-center gap-3 sm:flex-row">
                <button
                  onClick={onVerifyOtp}
                  disabled={checking}
                  className="y2k-btn-accent px-5 py-3 text-sm disabled:opacity-60"
                >
                  {checking ? "Verifying..." : "Verify OTP"}
                </button>

                <button
                  onClick={onSendOtp}
                  disabled={checking}
                  className="y2k-btn-secondary px-5 py-3 text-sm disabled:opacity-60"
                >
                  Resend OTP
                </button>
              </div>
            </div>
          )}
        </div>

        {message && (
          <p
            className={`mt-5 text-sm font-medium ${
              message.toLowerCase().includes("sent")
                ? "text-[#166534]"
                : "text-[#DC2626]"
            }`}
          >
            {message}
          </p>
        )}

        <div className="mt-6">
          <Link
            href={`/recorded/${slug}/checkout`}
            className="text-sm font-bold text-[#6D28D9] underline underline-offset-4"
          >
            Haven’t purchased yet? Enroll now
          </Link>
        </div>
      </div>

      <div className="font-y2k-mono absolute bottom-4 left-4 flex items-center gap-2 text-xs font-bold text-[#4A4A5A]">
        <PlayCircle size={15} className="text-[#6D28D9]" />
        OTP Protected Recorded Access
      </div>
    </motion.div>
  );
}