"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { CheckCircle, Loader2, Lock, Mail } from "lucide-react";

type ActivationInfo = {
  valid: boolean;
  purpose: "activate_new" | "link_existing";
  order_ref: string;
  masked_email: string;
  courses: string[];
};

function ActivateContent() {
  const search = useSearchParams();
  const token = search.get("token") || "";

  const [loading, setLoading] = useState(true);
  const [info, setInfo] = useState<ActivationInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ email: string; order_ref: string } | null>(null);

  // Resend recovery state
  const [resendEmail, setResendEmail] = useState("");
  const [resendRef, setResendRef] = useState("");
  const [resendStatus, setResendStatus] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!token) {
      setError("Missing activation token.");
      setLoading(false);
      return;
    }
    fetch(`/api/public/checkout/guest-checkout/activation-info?token=${encodeURIComponent(token)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(json?.error?.message || "This activation link is invalid or expired.");
          return;
        }
        setInfo(json as ActivationInfo);
      })
      .catch(() => setError("Could not verify activation link."))
      .finally(() => setLoading(false));
  }, [token]);

  const submitActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!info) return;
    setError(null);

    if (info.purpose === "activate_new") {
      if (password.length < 8) {
        setError("Password must be at least 8 characters.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
    }

    setBusy(true);
    try {
      const endpoint =
        info.purpose === "activate_new"
          ? "/api/public/checkout/guest-checkout/activate"
          : "/api/public/checkout/guest-checkout/link-existing";
      const payload =
        info.purpose === "activate_new"
          ? { token, password, full_name: fullName.trim() || undefined }
          : { token, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json?.error?.message || "Could not complete activation.");
        return;
      }
      setDone({ email: json.email, order_ref: json.order_ref });
    } finally {
      setBusy(false);
    }
  };

  const submitResend = async (e: React.FormEvent) => {
    e.preventDefault();
    setResending(true);
    setResendStatus(null);
    try {
      const res = await fetch("/api/public/checkout/guest-checkout/resend-activation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: resendEmail.trim(), order_ref: resendRef.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      setResendStatus(
        json?.message || json?.error?.message || "Check your email for the new activation link.",
      );
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF8FF] px-6 py-16 text-[#111111] y2k-artboard-grid">
      <div className="y2k-card w-full max-w-lg p-8">
        <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6D28D9]">
          <Lock size={14} />
          Account Activation &amp; Course Access
        </div>

        {loading ? (
          <div className="flex items-center gap-2 py-8 text-sm text-[#4A4A5A]">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Validating your activation link...</span>
          </div>
        ) : done ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#16A34A] bg-[#DCFCE7] p-4 text-sm text-[#166534]">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle size={18} />
                <span>Account ready!</span>
              </div>
              <p className="mt-1 text-xs">
                Your purchase ({done.order_ref}) is now linked to <strong>{done.email}</strong>.
              </p>
            </div>
            <Link
              href="/login"
              className="y2k-btn-accent inline-flex w-full items-center justify-center px-5 py-3 text-sm font-bold"
            >
              Sign in to Student Dashboard →
            </Link>
          </div>
        ) : info ? (
          <form onSubmit={submitActivate} className="space-y-4">
            <h1 className="font-jakarta text-2xl font-extrabold text-[#111111]">
              {info.purpose === "activate_new"
                ? "Set Your Password"
                : "Verify Existing Account"}
            </h1>
            <p className="text-xs text-[#4A4A5A]">
              Order <span className="font-mono font-bold">{info.order_ref}</span> for{" "}
              <strong>{info.courses.join(", ")}</strong> ({info.masked_email})
            </p>

            {info.purpose === "activate_new" && (
              <>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name (optional)"
                  className="w-full rounded-xl border-[1.5px] border-[#111111] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#6D28D9]"
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create Password (min 8 characters) *"
                  minLength={8}
                  required
                  className="w-full rounded-xl border-[1.5px] border-[#111111] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#6D28D9]"
                />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm Password *"
                  minLength={8}
                  required
                  className="w-full rounded-xl border-[1.5px] border-[#111111] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#6D28D9]"
                />
              </>
            )}

            {info.purpose === "link_existing" && (
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your existing account password *"
                required
                className="w-full rounded-xl border-[1.5px] border-[#111111] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#6D28D9]"
              />
            )}

            {error && (
              <p className="rounded-xl border border-[#DC2626] bg-[#FEE2E2] px-3 py-2 text-xs font-semibold text-[#991B1B]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="y2k-btn-accent flex w-full items-center justify-center gap-2 px-5 py-3 text-sm font-bold disabled:opacity-60"
            >
              {busy ? "Processing..." : info.purpose === "activate_new" ? "Activate & Unlock Course" : "Verify & Link Course"}
            </button>
          </form>
        ) : (
          <div className="space-y-5">
            <div className="rounded-xl border border-[#DC2626] bg-[#FEE2E2] p-4 text-xs font-semibold text-[#991B1B]">
              {error || "This activation link is invalid or has expired."}
            </div>
            <form onSubmit={submitResend} className="space-y-3 border-t border-[#111111]/15 pt-4">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#111111]">
                <Mail size={14} className="text-[#6D28D9]" />
                Request a new activation link
              </p>
              <input
                type="email"
                value={resendEmail}
                onChange={(e) => setResendEmail(e.target.value)}
                placeholder="Email used at checkout *"
                required
                className="w-full rounded-xl border-[1.5px] border-[#111111] bg-white px-4 py-2.5 text-sm outline-none"
              />
              <input
                type="text"
                value={resendRef}
                onChange={(e) => setResendRef(e.target.value)}
                placeholder="Order Reference (e.g. NCT-20261223-XXXXXX) *"
                required
                className="w-full rounded-xl border-[1.5px] border-[#111111] bg-white px-4 py-2.5 text-sm outline-none"
              />
              <button
                type="submit"
                disabled={resending}
                className="w-full rounded-xl border-[1.5px] border-[#111111] bg-[#EDE9FE] px-4 py-2.5 text-xs font-bold text-[#5B21B6]"
              >
                {resending ? "Sending..." : "Send New Activation Link"}
              </button>
              {resendStatus && (
                <p className="text-xs font-medium text-[#15803D]">{resendStatus}</p>
              )}
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

export default function GuestActivatePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#FAF8FF] text-sm text-[#4A4A5A]">
          Loading activation...
        </div>
      }
    >
      <ActivateContent />
    </Suspense>
  );
}
