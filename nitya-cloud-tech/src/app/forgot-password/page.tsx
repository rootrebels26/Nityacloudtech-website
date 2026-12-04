"use client";

import Link from "next/link";
import { useState } from "react";
import { MailCheck } from "lucide-react";

import { ThemeToggle } from "@/Components/theme/theme-toggle";
import { Alert, Button, Field, Input } from "@/Components/ui";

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
    <main className="product-scope relative flex min-h-screen items-center justify-center px-4 text-[var(--ui-text)]">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md rounded-[var(--ui-radius-lg)] border border-[var(--ui-border)] bg-[var(--ui-surface)] p-8 shadow-[var(--ui-shadow-md)]">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--ui-brand-soft)] text-[var(--ui-brand)]">
          <MailCheck size={22} />
        </div>
        <h1 className="text-2xl font-bold text-[var(--ui-text)]">Forgot password</h1>
        <p className="mt-2 text-sm text-[var(--ui-text-muted)]">
          Enter your email and we will send a one-time reset link valid for 30 minutes.
        </p>

        {sentMessage ? (
          <div className="mt-6 space-y-4">
            <Alert tone="success" title="Check your inbox">
              {sentMessage}
            </Alert>
            <Link href="/login" className="block text-center text-sm font-medium text-[var(--ui-brand)] hover:underline">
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
            <Button type="submit" block loading={busy}>
              Send reset link
            </Button>
            <p className="text-center text-xs text-[var(--ui-text-muted)]">
              Remembered your password?{" "}
              <Link href="/login" className="text-[var(--ui-brand)] hover:underline">
                Sign in
              </Link>
            </p>
          </form>
        )}
      </div>
    </main>
  );
}
