"use client";

import Link from "next/link";
import { useState } from "react";
import { MailCheck } from "lucide-react";

import { Alert, Field, Input } from "@/Components/ui";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!email.trim()) {
      setError("Enter your account email.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error?.message || body?.message || "Could not process request.");
        return;
      }
      setSentMessage(
        body?.message ||
          "If an account exists for that email address, a password reset link has been sent.",
      );
    } catch {
      setError("Service unavailable. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-gradient-to-b from-[#F8FAFF] to-white px-4 text-[#202658]">
      <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-8 shadow-[0_14px_32px_rgba(32,38,88,0.08)]">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl border border-[#4361EE]/20 bg-[#EEF2FF] text-[#4361EE]">
          <MailCheck size={22} />
        </div>
        <h1 className="font-jakarta text-2xl font-extrabold text-[#111111]">Forgot password</h1>
        <p className="mt-2 text-sm text-[#4A4A5A]">
          Enter your email and we will send a one-time reset link valid for 30 minutes.
        </p>

        {sentMessage ? (
          <div className="mt-6 space-y-4">
            <Alert tone="success" title="Check your inbox">
              {sentMessage}
            </Alert>
            <Alert tone="warning" title="* Check your Spam / Junk folder">
              * If you don&apos;t see the email in your primary inbox, please check your{" "}
              <strong>Spam</strong> or <strong>Junk</strong> folder — the reset email may land there.
            </Alert>
            <Link href="/login" className="block text-center text-sm font-bold text-[#6D28D9] hover:underline">
              Back to sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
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
              className="y2k-btn-accent w-full py-2.5 text-sm disabled:opacity-60"
            >
              {busy ? "Sending..." : "Send reset link"}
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
