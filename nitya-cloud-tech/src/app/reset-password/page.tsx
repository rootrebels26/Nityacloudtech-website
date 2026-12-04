"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { KeyRound } from "lucide-react";

import { ThemeToggle } from "@/Components/theme/theme-toggle";
import { Alert, Button, Field, Input } from "@/Components/ui";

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
    <main className="product-scope relative flex min-h-screen items-center justify-center px-4 text-[var(--ui-text)]">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md rounded-[var(--ui-radius-lg)] border border-[var(--ui-border)] bg-[var(--ui-surface)] p-8 shadow-[var(--ui-shadow-md)]">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--ui-brand-soft)] text-[var(--ui-brand)]">
          <KeyRound size={22} />
        </div>
        <h1 className="text-2xl font-bold text-[var(--ui-text)]">Set a new password</h1>

        {done ? (
          <div className="mt-6 space-y-4">
            <Alert tone="success" title="Password updated">
              Your password has been reset. You can now sign in with your new password.
            </Alert>
            <Link href="/login" className="block text-center text-sm font-semibold text-[var(--ui-brand)] hover:underline">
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
            <Button type="submit" block loading={busy}>
              Update password
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<main className="product-scope min-h-screen" aria-busy="true" />}>
      <ResetForm />
    </Suspense>
  );
}
