"use client";

import {
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import { Alert, Field, Input } from "@/Components/ui";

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
      const isStaff = role === "SUPER_ADMIN" || role === "ADMIN" || role === "INSTRUCTOR";
      const fallback = isStaff ? "/admin" : "/dashboard";

      // Never allow a student account to follow an `/admin` ?next= parameter.
      const safeExplicit =
        explicitNext &&
        explicitNext.startsWith("/") &&
        !explicitNext.startsWith("//") &&
        (isStaff || !explicitNext.startsWith("/admin"));

      router.push(safeExplicit ? explicitNext : fallback);
      router.refresh();
    } catch {
      setError("Could not reach the authentication service. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen bg-[#FAF8FF] text-[#111111] y2k-artboard-grid">
      <div className="mx-auto grid min-h-screen max-w-6xl items-stretch gap-6 px-4 py-10 lg:grid-cols-[0.95fr_1.05fr] lg:px-8">
        {/* Left brand & portal overview panel */}
        <aside className="hidden flex-col justify-between rounded-2xl border-2 border-[#111111] bg-[#F3ECFF] p-10 text-[#111111] shadow-[6px_6px_0_#111111] lg:flex">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border-[1.5px] border-[#111111] bg-[#7CFF00] text-xs font-extrabold tracking-wider text-[#111111]">
              NC
            </span>
            <span className="font-jakarta text-sm font-bold text-[#111111]">Nitya CloudTech</span>
          </Link>

          <div>
            <p className="font-y2k-mono inline-block rounded-full border border-[#111111] bg-[#7CFF00] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-[#111111]">
              Unified Portal Access
            </p>
            <h1 className="font-jakarta mt-4 text-3xl font-extrabold leading-tight tracking-tight text-[#111111]">
              One sign-in for students, teachers &amp; admins.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#4A4A5A]">
              Enter your registered credentials once. Your workspace is automatically verified and
              routed by the server.
            </p>

            <div className="mt-8 space-y-3">
              <div className="rounded-xl border-[1.5px] border-[#111111] bg-white p-3.5 shadow-[3px_3px_0_#111111]">
                <p className="flex items-center gap-2 text-xs font-bold text-[#111111]">
                  <GraduationCap size={15} className="text-[#6D28D9]" /> Student Portal
                </p>
                <p className="mt-1 text-xs text-[#4A4A5A]">
                  Enrolled courses, Drive resources, batch chat &amp; dedicated career workspace.
                </p>
              </div>
              <div className="rounded-xl border-[1.5px] border-[#111111] bg-white p-3.5 shadow-[3px_3px_0_#111111]">
                <p className="flex items-center gap-2 text-xs font-bold text-[#111111]">
                  <BookOpen size={15} className="text-[#166534]" /> Teacher / Instructor Console
                </p>
                <p className="mt-1 text-xs text-[#4A4A5A]">
                  Assigned batches, live class links, attendance, assignments &amp; student chat.
                </p>
              </div>
              <div className="rounded-xl border-[1.5px] border-[#111111] bg-white p-3.5 shadow-[3px_3px_0_#111111]">
                <p className="flex items-center gap-2 text-xs font-bold text-[#111111]">
                  <Sparkles size={15} className="text-[#6D28D9]" /> Admin ERP Control Center
                </p>
                <p className="mt-1 text-xs text-[#4A4A5A]">
                  Revenue analytics, courses, pricing, coupons, entitlements &amp; batch oversight.
                </p>
              </div>
            </div>
          </div>

          <p className="flex items-start gap-2 rounded-xl border border-[#111111]/20 bg-white/80 p-3 text-[11px] leading-5 text-[#4A4A5A]">
            <ShieldCheck size={14} className="mt-0.5 shrink-0 text-[#6D28D9]" />
            Role routing and permissions are enforced server-side on every API request — never
            from browser state.
          </p>
        </aside>

        {/* Right clean high-contrast sign in form */}
        <section className="flex items-center justify-center">
          <div className="w-full max-w-md rounded-2xl border-2 border-[#111111] bg-white p-6 shadow-[6px_6px_0_#C9B3FF] sm:p-8">
            <div className="mb-6 flex items-center justify-between lg:hidden">
              <Link href="/" className="flex items-center gap-2 font-jakarta text-sm font-bold text-[#111111]">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#111111] bg-[#7CFF00] text-xs font-extrabold text-[#111111]">
                  NC
                </span>
                Nitya CloudTech
              </Link>
            </div>

            <h2 className="font-jakarta text-2xl font-extrabold tracking-tight text-[#111111]">
              Sign in to Nitya CloudTech
            </h2>
            <p className="mt-1 text-sm text-[#4A4A5A]">
              Sign in with your account credentials — your portal is selected automatically.
            </p>

            {error ? (
              <div className="mt-5">
                <Alert tone="danger" title="Sign in failed">
                  {error}
                </Alert>
              </div>
            ) : null}

            <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
              <Field id="login-email" label="Email address" required>
                <Input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </Field>

              <Field id="login-password" label="Password" required>
                <div className="relative">
                  <Input
                    id="login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--ui-text-subtle)] hover:text-[var(--ui-text)]"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </Field>

              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 text-[#4A4A5A]">
                  <UserCheck size={13} /> Role auto-detected
                </span>
                <Link
                  href="/forgot-password"
                  className="font-semibold text-[#6D28D9] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="y2k-btn-accent flex w-full items-center justify-center gap-2 py-3 text-sm disabled:opacity-60"
              >
                {loading ? "Verifying credentials…" : "Sign in"}
                {!loading ? <ArrowRight size={15} /> : null}
              </button>
            </form>

            <div className="mt-5 rounded-xl border border-[#111111]/20 bg-[#FAF8FF] px-3 py-2.5 text-xs text-[#4A4A5A]">
              Automatically opens Student Dashboard, Teacher Console, or Admin ERP based on your verified role.
            </div>

            <div className="mt-6 border-t border-[#111111]/15 pt-4 text-center text-xs text-[#4A4A5A]">
              New student?{" "}
              <Link href="/signup" className="font-bold text-[#6D28D9] hover:underline">
                Create a free student account
              </Link>{" "}
              or{" "}
              <Link href="/pricing" className="font-bold text-[#6D28D9] hover:underline">
                view plans
              </Link>
              .
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

export default function UnifiedLoginPage() {
  return (
    <Suspense fallback={<main className="product-scope min-h-screen bg-[var(--ui-bg)]" aria-busy="true" />}>
      <UnifiedLoginForm />
    </Suspense>
  );
}
