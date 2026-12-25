"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, Eye, EyeOff, KeyRound, MailCheck } from "lucide-react";

import { Alert, Field, Input } from "@/Components/ui";

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<"email" | "otp" | "done">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [showCpw, setShowCpw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sendOtp = async (event?: React.FormEvent) => {
    event?.preventDefault();
    setError(null);
    setInfoMessage(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Enter a valid account email address.");
      return;
    }
    setEmail(cleanEmail);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error?.message || body?.message || "Could not send OTP.");
        return;
      }
      setInfoMessage(
        body?.message ||
          "If an account exists for that email address, a 6-digit password reset OTP has been sent.",
      );
      setStep("otp");
    } catch {
      setError("Service unavailable. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const resetWithOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const cleanOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError("Enter the 6-digit OTP sent to your email.");
      return;
    }
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: cleanOtp,
          new_password: newPassword,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error?.message || body?.message || "Invalid or expired OTP.");
        return;
      }
      setStep("done");
    } catch {
      setError("Service unavailable. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-gradient-to-b from-[#F8FAFF] to-white px-4 py-10 text-[#202658]">
      <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-8 shadow-[0_14px_32px_rgba(32,38,88,0.08)]">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl border border-[#4361EE]/20 bg-[#EEF2FF] text-[#4361EE]">
          {step === "done" ? (
            <CheckCircle2 size={22} className="text-emerald-600" />
          ) : step === "otp" ? (
            <KeyRound size={22} />
          ) : (
            <MailCheck size={22} />
          )}
        </div>

        <h1 className="font-jakarta text-2xl font-extrabold text-[#111111]">
          {step === "done" ? "Password updated" : "Reset password with OTP"}
        </h1>
        <p className="mt-2 text-sm text-[#4A4A5A]">
          {step === "email"
            ? "Enter your email address and we will send a 6-digit verification OTP valid for 5 minutes."
            : step === "otp"
              ? `Enter the 6-digit OTP sent to ${email} and choose a new password.`
              : "Your password has been reset. You can now sign in with your new password."}
        </p>

        {step === "done" ? (
          <div className="mt-6 space-y-4">
            <Alert tone="success" title="Password updated">
              Your new password is active across your account.
            </Alert>
            <Link
              href="/login"
              className="y2k-btn-accent block w-full py-2.5 text-center text-sm font-bold"
            >
              Sign in now
            </Link>
          </div>
        ) : step === "otp" ? (
          <form onSubmit={resetWithOtp} className="mt-6 space-y-4">
            {infoMessage ? (
              <Alert tone="success" title="Check your inbox (and Spam)">
                {infoMessage}
              </Alert>
            ) : null}

            <Field id="otp" label="6-digit OTP" required>
              <Input
                id="otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              />
            </Field>

            <Field id="newPassword" label="New password (min 8 chars)" required>
              <div className="relative">
                <Input
                  id="newPassword"
                  type={showPw ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <button
                  type="button"
                  aria-label={showPw ? "Hide password" : "Show password"}
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B]"
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </Field>

            <Field id="confirmPassword" label="Confirm new password" required>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  type={showCpw ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                <button
                  type="button"
                  aria-label={showCpw ? "Hide password" : "Show password"}
                  onClick={() => setShowCpw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B]"
                >
                  {showCpw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </Field>

            {error ? <Alert tone="danger">{error}</Alert> : null}

            <button
              type="submit"
              disabled={busy}
              className="y2k-btn-accent w-full py-2.5 text-sm font-bold disabled:opacity-60"
            >
              {busy ? "Verifying..." : "Verify OTP & Reset Password"}
            </button>

            <div className="flex items-center justify-between text-xs text-[#4A4A5A]">
              <button
                type="button"
                disabled={busy}
                onClick={() => void sendOtp()}
                className="font-bold text-[#6D28D9] hover:underline disabled:opacity-50"
              >
                Resend OTP
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setError(null);
                  setOtp("");
                }}
                className="font-semibold hover:underline"
              >
                Change email
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={sendOtp} className="mt-6 space-y-4">
            <Field id="email" label="Email" required>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            {error ? <Alert tone="danger">{error}</Alert> : null}
            <button
              type="submit"
              disabled={busy}
              className="y2k-btn-accent w-full py-2.5 text-sm font-bold disabled:opacity-60"
            >
              {busy ? "Sending OTP..." : "Send 6-digit OTP"}
            </button>
            <p className="text-center text-xs text-[#4A4A5A]">
              Remembered your password?{" "}
              <Link href="/login" className="font-bold text-[#6D28D9] hover:underline">
                Sign in
              </Link>
            </p>
          </form>
        )}
      </div>
    </main>
  );
}
