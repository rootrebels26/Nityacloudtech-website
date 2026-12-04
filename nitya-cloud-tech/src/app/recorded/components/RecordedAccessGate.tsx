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
      className="relative min-h-[420px] rounded-3xl overflow-hidden bg-black/70 border border-white/10 backdrop-blur-xl shadow-[0_0_60px_rgba(59,130,246,0.2)]"
    >
      <div className="h-full flex flex-col items-center justify-center text-center px-6 py-12">
        <ShieldCheck size={64} className="text-white/80 mb-5" />

        <h3 className="text-2xl font-bold mb-3">
          Verify & Unlock This Recorded Course
        </h3>

        <p className="text-slate-400 max-w-xl mb-6">
          Enter the same email you used while purchasing this recorded course.
          We will send an OTP to verify access before unlocking lectures.
        </p>

        <div className="w-full max-w-2xl space-y-4">
          <div className="relative">
            <Mail
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="email"
              value={email}
              onChange={(e) => onEmailChange(e.target.value)}
              placeholder="Enter your registered email"
              className="w-full rounded-xl bg-white/10 border border-white/10 py-3 pl-10 pr-4 text-white placeholder:text-slate-400 outline-none focus:border-blue-400"
            />
          </div>

          {!otpSent ? (
            <button
              onClick={onSendOtp}
              disabled={checking}
              className="w-full sm:w-auto px-5 py-3 rounded-xl font-semibold bg-gradient-to-r from-blue-500 to-indigo-500 hover:opacity-90 transition disabled:opacity-60"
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
                className="w-full rounded-xl bg-white/10 border border-white/10 py-3 px-4 text-white placeholder:text-slate-400 outline-none focus:border-blue-400"
              />

              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <button
                  onClick={onVerifyOtp}
                  disabled={checking}
                  className="px-5 py-3 rounded-xl font-semibold bg-gradient-to-r from-blue-500 to-indigo-500 hover:opacity-90 transition disabled:opacity-60"
                >
                  {checking ? "Verifying..." : "Verify OTP"}
                </button>

                <button
                  onClick={onSendOtp}
                  disabled={checking}
                  className="px-5 py-3 rounded-xl font-semibold border border-white/10 bg-white/5 hover:bg-white/10 transition disabled:opacity-60"
                >
                  Resend OTP
                </button>
              </div>
            </div>
          )}
        </div>

        {message && (
          <p
            className={`mt-5 text-sm ${
              message.toLowerCase().includes("sent")
                ? "text-blue-400"
                : "text-red-400"
            }`}
          >
            {message}
          </p>
        )}

        <div className="mt-6">
          <Link
            href={`/recorded/${slug}/checkout`}
            className="text-blue-400 hover:text-blue-300 text-sm underline underline-offset-4"
          >
            Haven’t purchased yet? Enroll now
          </Link>
        </div>
      </div>

      <div className="absolute bottom-4 left-4 text-sm text-white/80 flex items-center gap-2">
        <PlayCircle size={16} />
        OTP Protected Recorded Access
      </div>
    </motion.div>
  );
}