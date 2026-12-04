"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShieldCheck } from "lucide-react";

import { ThemeToggle } from "@/Components/theme/theme-toggle";
import { Alert, Button, Field, Input } from "@/Components/ui";

export default function ChangePasswordPage() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error?.message || body?.message || "Could not update password.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Service unreachable.");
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
          <ShieldCheck size={22} />
        </div>
        <h1 className="text-2xl font-bold text-[var(--ui-text)]">Update your password</h1>
        <p className="mt-2 text-sm text-[var(--ui-text-muted)]">
          Replace your temporary password with a private password before continuing.
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <Field id="cur" label="Current / temporary password" required>
            <Input
              id="cur"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </Field>
          <Field id="new" label="New password (8+ characters)" required>
            <Input
              id="new"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </Field>
          <Field id="conf" label="Confirm new password" required>
            <Input
              id="conf"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </Field>
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <Button type="submit" block loading={busy}>
            Save new password
          </Button>
        </form>
      </div>
    </main>
  );
}
