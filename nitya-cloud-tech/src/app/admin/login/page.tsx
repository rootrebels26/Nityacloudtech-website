"use client";

import { ThemeToggle } from "@/Components/theme/theme-toggle";

import { Loader2, Lock } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/admin";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Email and password are required.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.success) {
        setError(data.message || "Sign in failed. Please try again.");
        return;
      }
      if (data?.user?.must_change_password) {
        router.push("/change-password");
        router.refresh();
        return;
      }
      router.push(next.startsWith("/admin") ? next : "/admin");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="product-scope relative flex min-h-screen items-center justify-center px-4 text-[var(--ui-text)]">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-[32px] border border-white/10 bg-white/[0.05] p-8 shadow-2xl shadow-cyan-500/10"
      >
        <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-400/10 text-cyan-300">
          <Lock />
        </div>

        <p className="mb-2 text-sm font-semibold text-cyan-300">Nitya CloudTech</p>
        <h1 className="text-3xl font-bold">Admin sign in</h1>
        <p className="mt-3 text-sm text-slate-400">
          Use your administrator account. Access is verified by the business API on every
          request.
        </p>

        <div className="mt-8 space-y-4">
          <label className="block">
            <span className="mb-1 block text-xs text-slate-400">Email</span>
            <input
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-2xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none placeholder:text-slate-500 focus:border-cyan-400"
              placeholder="you@nityacloudtech.com"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs text-slate-400">Password</span>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-2xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none placeholder:text-slate-500 focus:border-cyan-400"
              placeholder="••••••••"
            />
          </label>

          <div className="text-right">
            <Link href="/forgot-password" className="text-xs text-cyan-300 hover:underline">
              Forgot password?
            </Link>
          </div>

          {error ? (
            <p role="alert" className="text-sm text-red-400">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-600 px-4 py-3 font-semibold text-white transition hover:scale-[1.02] disabled:opacity-60"
          >
            {loading ? <Loader2 className="animate-spin" size={18} /> : null}
            {loading ? "Verifying…" : "Sign in"}
          </button>
        </div>
      </form>
    </main>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<main className="product-scope min-h-screen" aria-busy="true" />}>
      <LoginForm />
    </Suspense>
  );
}
