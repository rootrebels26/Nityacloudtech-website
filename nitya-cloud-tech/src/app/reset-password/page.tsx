"use client";

import Link from "next/link";
import { useState } from "react";
import { Eye, EyeOff, KeyRound } from "lucide-react";

import { Alert, Field, Input } from "@/Components/ui";

export default function ResetPasswordPage() {
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [showCpw, setShowCpw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otp.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError("Enter the 6-digit OTP sent to your email.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: cleanEmail,
          otp: cleanOtp,
          new_password: password,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error?.message || body?.message || "Invalid or expired OTP.");
        return;
      }
      setDone(true);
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
          <KeyRound size={22} />
        </div>
        <h1 className="font-jakarta text-2xl font-extrabold text-[#111111]">
          Reset password with OTP
        </h1>
        <p className="mt-1.5 text-sm text-[#4A4A5A]">
          Enter your email, the 6-digit OTP (valid for 5 minutes), and your new password.
        </p>

        {done ? (
          <div className="mt-6 space-y-4">
            <Alert tone="success" title="Password updated">
              Your password has been reset. You can now sign in with your new password.
            </Alert>
            <Link
              href="/login"
              className="block text-center text-sm font-bold text-[#6D28D9] hover:underline"
            >
              Go to sign in →
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <Field id="email" label="Email" required>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </Field>
            <Field id="otp" label="6-digit OTP" required>
              <Input
                id="otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="123456"
              />
            </Field>
            <Field id="password" label="New password (8+ characters)" required>
              <div className="relative">
                <Input
                  id="password"
                  type={showPw ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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
            <Field id="confirm" label="Confirm new password" required>
              <div className="relative">
                <Input
                  id="confirm"
                  type={showCpw ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                />
                <button
                  type="button"
                  aria-label={showCpw ? "Hide confirm password" : "Show confirm password"}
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
              {busy ? "Updating..." : "Verify OTP & Update Password"}
            </button>
            <p className="text-center text-xs text-[#4A4A5A]">
              Need a new OTP?{" "}
              <Link href="/forgot-password" className="font-bold text-[#6D28D9] hover:underline">
                Request OTP
              </Link>
            </p>
          </form>
        )}
      </div>
    </main>
  );
}
