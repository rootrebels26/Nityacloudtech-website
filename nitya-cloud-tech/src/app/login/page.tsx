"use client";

import { ArrowRight, Eye, EyeOff, ShieldCheck, UserCheck } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import AuthProductShowcase, { AuthProductsMini } from "@/Components/auth/AuthProductShowcase";

function UnifiedLoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const explicitNext = params.get("next");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter both your email address and password.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        setError(data.message || "Email or password is incorrect. Please try again.");
        return;
      }

      if (data?.user?.must_change_password) {
        router.push("/change-password");
        router.refresh();
        return;
      }

      const role: string = data?.user?.role ?? "USER";
      const isAdmin = role === "SUPER_ADMIN" || role === "ADMIN";
      const isInstructor = role === "INSTRUCTOR";
      const fallback = isInstructor ? "/instructor/dashboard" : "/";

      // Enforce role-matched ?next= redirects so each role lands in its own portal.
      const safeExplicit =
        explicitNext &&
        explicitNext.startsWith("/") &&
        !explicitNext.startsWith("//") &&
        (isAdmin ||
          (isInstructor &&
            !explicitNext.startsWith("/admin") &&
            !explicitNext.startsWith("/dashboard")) ||
          (!isAdmin &&
            !isInstructor &&
            !explicitNext.startsWith("/admin") &&
            !explicitNext.startsWith("/instructor")));

      router.push(safeExplicit ? explicitNext : fallback);
      router.refresh();
    } catch {
      setError("Could not reach the authentication service. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main
      className="relative min-h-screen overflow-hidden px-4 py-8 sm:px-8 lg:px-14"
      style={{
        background:
          "radial-gradient(circle at 12% 15%, #f4f8e8 0%, transparent 40%), radial-gradient(circle at 52% 20%, #d9d8f8 0%, transparent 45%), radial-gradient(circle at 88% 85%, #7bd19b 0%, transparent 45%), linear-gradient(135deg, #dff1eb 0%, #8ac1c7 48%, #5da88a 100%)",
      }}
    >
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1160px] flex-col justify-between">
        {/* Top-left brand lockup */}
        <header className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <img
              src="/images/nityacloudtech.webp"
              alt="Nitya CloudTech"
              className="h-10 w-10 rounded-xl bg-white/80 p-1 object-contain shadow-sm"
            />
            <div>
              <span className="block text-xl font-bold tracking-tight text-[#111827]">
                Nitya CloudTech
              </span>
              <span className="block text-xs font-medium text-[#374151]">
                Unified Student, Teacher &amp; Admin Portal
              </span>
            </div>
          </Link>
        </header>

        {/* Main 2-column split matching reference */}
        <div className="my-auto grid items-center gap-10 py-8 lg:grid-cols-[1.05fr_0.95fr]">
          {/* Left: premium 3D product showcase (replaces the static illustration) */}
          <div className="hidden items-center justify-center lg:flex">
            <AuthProductShowcase />
          </div>

          {/* Right: Frosted Glass Sign-In Card */}
          <section className="mx-auto w-full max-w-[460px]">
            <div className="rounded-3xl border border-white/35 bg-[#2d6e5e]/55 p-7 text-white shadow-[0_24px_60px_rgba(15,40,35,0.22)] backdrop-blur-xl sm:p-10">
              <h1 className="text-3xl font-bold tracking-tight text-white">
                Sign in to Account
              </h1>
              <p className="mt-1.5 text-sm text-white/85">
                Access your Student, Teacher, or Admin workspace automatically.
              </p>
              <AuthProductsMini />

              {error ? (
                <div
                  role="alert"
                  className="mt-5 rounded-xl border border-red-200/50 bg-red-950/60 px-4 py-3 text-xs text-red-100"
                >
                  <p className="font-semibold">Sign in failed</p>
                  <p className="mt-0.5 text-red-200">{error}</p>
                </div>
              ) : null}

              <form onSubmit={submit} className="mt-7 space-y-6" noValidate>
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-semibold text-white/90"
                  >
                    Email Address
                  </label>
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    className="frosted-input mt-1 w-full border-b border-white/55 bg-transparent py-2.5 text-sm text-white placeholder:text-white/55 focus:border-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-white/90"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      required
                      className="frosted-input mt-1 w-full border-b border-white/55 bg-transparent py-2.5 pr-9 text-sm text-white placeholder:text-white/55 focus:border-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-1 top-1/2 -translate-y-1/2 text-white/80 transition hover:text-white"
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-white/85">
                  <span className="inline-flex items-center gap-1.5">
                    <UserCheck size={14} /> Role auto-detected
                  </span>
                  <Link
                    href="/forgot-password"
                    className="font-semibold text-white underline-offset-4 hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#76D275] py-3 text-sm font-bold text-[#0f291e] shadow-md transition hover:bg-[#67c466] disabled:opacity-60"
                >
                  {loading ? "Verifying credentials…" : "Sign In"}
                  {!loading ? <ArrowRight size={16} /> : null}
                </button>
              </form>

              <p className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-white/80">
                <ShieldCheck size={13} className="shrink-0" />
                Server-verified role routing for Student, Teacher &amp; Admin
              </p>

              <div className="mt-5 border-t border-white/20 pt-4 text-center text-xs text-white/90">
                New student?{" "}
                <Link
                  href={explicitNext ? `/signup?next=${encodeURIComponent(explicitNext)}` : "/signup"}
                  className="font-bold text-white underline underline-offset-4"
                >
                  Create a free account
                </Link>{" "}
                or{" "}
                <Link href="/pricing" className="font-bold text-white underline underline-offset-4">
                  view plans
                </Link>
                .
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

export default function UnifiedLoginPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#dff1eb]" aria-busy="true" />}>
      <UnifiedLoginForm />
    </Suspense>
  );
}
