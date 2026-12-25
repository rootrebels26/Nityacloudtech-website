"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { KeyRound } from "lucide-react";

import { Alert, Field, Input } from "@/Components/ui";

function ResetForm() {
  const params = useSearchParams();
  const initialToken = params.get("token") ?? "";
  const [token, setToken] = useState(initialToken);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!token.trim()) {
      setError("Reset token is missing.");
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
        body: JSON.stringify({ token: token.trim(), new_password: password }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error?.message || body?.message || "Invalid or expired reset link.");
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
    <main className="relative flex min-h-screen items-center justify-center bg-gradient-to-b from-[#F8FAFF] to-white px-4 text-[#202658]">
      <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-8 shadow-[0_14px_32px_rgba(32,38,88,0.08)]">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl border border-[#4361EE]/20 bg-[#EEF2FF] text-[#4361EE]">
          <KeyRound size={22} />
        </div>
        <h1 className="font-jakarta text-2xl font-extrabold text-[#111111]">Set a new password</h1>

        {done ? (
          <div className="mt-6 space-y-4">
            <Alert tone="success" title="Password updated">
              Your password has been reset. You can now sign in with your new password.
            </Alert>
            <Link href="/login" className="block text-center text-sm font-bold text-[#6D28D9] hover:underline">
              Go to sign in →
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            {!initialToken ? (
              <Field id="token" label="Reset token" required>
                <Input
                  id="token"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste reset token"
                />
              </Field>
            ) : null}
            <Field id="password" label="New password (8+ characters)" required>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            <Field id="confirm" label="Confirm new password" required>
              <Input
                id="confirm"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </Field>
            {error ? <Alert tone="danger">{error}</Alert> : null}
            <button
              type="submit"
              disabled={busy}
              className="y2k-btn-accent w-full py-2.5 text-sm disabled:opacity-60"
            >
              {busy ? "Updating..." : "Update password"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#FAF8FF]" aria-busy="true" />}>
      <ResetForm />
    </Suspense>
  );
}
