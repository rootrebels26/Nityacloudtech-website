"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ArrowRight, Eye, EyeOff, ShieldCheck } from "lucide-react";

import { useToast } from "@/Components/ui";
import { ToastProvider } from "@/Components/ui/toast";
import AuthProductShowcase, { AuthProductsMini } from "@/Components/auth/AuthProductShowcase";

function strength(password: string): { score: number; label: string } {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  const label = score <= 2 ? "Weak" : score === 3 ? "Fair" : score === 4 ? "Good" : "Strong";
  return { score, label };
}

export default function SignupPage() {
  return (
    <ToastProvider>
      <Suspense fallback={<main className="min-h-screen bg-[#dff1eb]" aria-busy="true" />}>
        <SignupForm />
      </Suspense>
    </ToastProvider>
  );
}

function SignupForm() {
  const router = useRouter();
  const params = useSearchParams();
  const explicitNext = params.get("next");
  const { toast } = useToast();
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    college_name: "",
    password: "",
    confirm: "",
    terms: false,
  });
  const [show, setShow] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const met = strength(form.password);

  const validate = () => {
    const next: Record<string, string> = {};
    if (form.full_name.trim().length < 2) next.full_name = "Enter your full name.";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) next.email = "Enter a valid email address.";
    if (form.phone.replace(/\D/g, "").length < 10) next.phone = "Enter a valid phone number (at least 10 digits).";
    if (form.password.length < 8) next.password = "Use at least 8 characters.";
    if (form.password !== form.confirm) next.confirm = "Passwords do not match.";
    if (!form.terms) next.terms = "Please accept the terms to continue.";
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!validate()) return;
    setLoading(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: form.full_name.trim(),
          email: form.email.trim(),
          password: form.password,
          phone: form.phone.trim(),
          college_name: form.college_name.trim() || undefined,
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body?.error?.message ?? "Could not create your account.");
        return;
      }
      toast({ tone: "success", title: "Account created", description: "Welcome to Nitya CloudTech." });
      const safeNext =
        explicitNext &&
        explicitNext.startsWith("/") &&
        !explicitNext.startsWith("//") &&
        !explicitNext.startsWith("/admin") &&
        !explicitNext.startsWith("/instructor")
          ? explicitNext
          : "/dashboard";
      router.push(safeNext);
      router.refresh();
    } catch {
      setError("The account service is unreachable. Please try again.");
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
                Create Your Student Learning Account
              </span>
            </div>
          </Link>
        </header>

        {/* Main 2-column split matching reference */}
        <div className="my-auto grid items-center gap-10 py-6 lg:grid-cols-[1.05fr_0.95fr]">
          {/* Left: premium 3D product showcase (replaces the static illustration) */}
          <div className="hidden items-center justify-center lg:flex">
            <AuthProductShowcase />
          </div>

          {/* Right: Frosted Glass Create Account Card */}
          <section className="mx-auto w-full max-w-[460px]">
            <div className="rounded-3xl border border-white/35 bg-[#2d6e5e]/55 p-7 text-white shadow-[0_24px_60px_rgba(15,40,35,0.22)] backdrop-blur-xl sm:p-10">
              <h1 className="text-3xl font-bold tracking-tight text-white">
                Create a New Account
              </h1>
              <p className="mt-1.5 text-sm text-white/85">
                Join Nitya CloudTech today
              </p>
              <AuthProductsMini />

              {error ? (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-red-200/50 bg-red-950/60 px-4 py-3 text-xs text-red-100"
                >
                  <p className="font-semibold">Could not create the account</p>
                  <p className="mt-0.5 text-red-200">{error}</p>
                </div>
              ) : null}

              <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
                <div>
                  <label htmlFor="full_name" className="block text-xs font-semibold text-white/90">
                    Full Name
                  </label>
                  <input
                    id="full_name"
                    name="name"
                    autoComplete="name"
                    value={form.full_name}
                    onChange={(event) => setForm({ ...form, full_name: event.target.value })}
                    placeholder="Aarav Sharma"
                    className="frosted-input mt-0.5 w-full border-b border-white/55 bg-transparent py-2 text-sm text-white placeholder:text-white/55 focus:border-white focus:outline-none"
                  />
                  {fieldErrors.full_name ? (
                    <p className="mt-1 text-[11px] text-amber-200">{fieldErrors.full_name}</p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="email" className="block text-xs font-semibold text-white/90">
                    Email Address
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                    placeholder="you@example.com"
                    className="frosted-input mt-0.5 w-full border-b border-white/55 bg-transparent py-2 text-sm text-white placeholder:text-white/55 focus:border-white focus:outline-none"
                  />
                  {fieldErrors.email ? (
                    <p className="mt-1 text-[11px] text-amber-200">{fieldErrors.email}</p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="phone" className="block text-xs font-semibold text-white/90">
                    Phone Number *
                  </label>
                  <input
                    id="phone"
                    name="tel"
                    type="tel"
                    required
                    autoComplete="tel"
                    value={form.phone}
                    onChange={(event) => setForm({ ...form, phone: event.target.value })}
                    placeholder="+91 98765 43210"
                    className="frosted-input mt-0.5 w-full border-b border-white/55 bg-transparent py-2 text-sm text-white placeholder:text-white/55 focus:border-white focus:outline-none"
                  />
                  {fieldErrors.phone ? (
                    <p className="mt-1 text-[11px] text-amber-200">{fieldErrors.phone}</p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="college_name" className="block text-xs font-semibold text-white/90">
                    College Name (optional)
                  </label>
                  <input
                    id="college_name"
                    name="organization"
                    value={form.college_name}
                    onChange={(event) => setForm({ ...form, college_name: event.target.value })}
                    placeholder="Your college or university (optional)"
                    className="frosted-input mt-0.5 w-full border-b border-white/55 bg-transparent py-2 text-sm text-white placeholder:text-white/55 focus:border-white focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="password" className="block text-xs font-semibold text-white/90">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="password"
                      name="new-password"
                      type={show ? "text" : "password"}
                      autoComplete="new-password"
                      value={form.password}
                      onChange={(event) => setForm({ ...form, password: event.target.value })}
                      placeholder="At least 8 characters"
                      className="frosted-input mt-0.5 w-full border-b border-white/55 bg-transparent py-2 pr-9 text-sm text-white placeholder:text-white/55 focus:border-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShow((prev) => !prev)}
                      aria-label={show ? "Hide password" : "Show password"}
                      className="absolute right-1 top-1/2 -translate-y-1/2 text-white/80 transition hover:text-white"
                    >
                      {show ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {form.password ? (
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-white/80">
                      <div className="flex flex-1 gap-1 pr-3">
                        {[1, 2, 3, 4, 5].map((lvl) => (
                          <span
                            key={lvl}
                            className={`h-1 flex-1 rounded-full ${
                              met.score >= lvl ? "bg-[#76D275]" : "bg-white/25"
                            }`}
                          />
                        ))}
                      </div>
                      <span>{met.label}</span>
                    </div>
                  ) : null}
                  {fieldErrors.password ? (
                    <p className="mt-1 text-[11px] text-amber-200">{fieldErrors.password}</p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="confirm" className="block text-xs font-semibold text-white/90">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <input
                      id="confirm"
                      name="confirm-password"
                      type={showConfirm ? "text" : "password"}
                      autoComplete="new-password"
                      value={form.confirm}
                      onChange={(event) => setForm({ ...form, confirm: event.target.value })}
                      placeholder="Re-enter your password"
                      className="frosted-input mt-0.5 w-full border-b border-white/55 bg-transparent py-2 pr-9 text-sm text-white placeholder:text-white/55 focus:border-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((prev) => !prev)}
                      aria-label={showConfirm ? "Hide password" : "Show password"}
                      className="absolute right-1 top-1/2 -translate-y-1/2 text-white/80 transition hover:text-white"
                    >
                      {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {fieldErrors.confirm ? (
                    <p className="mt-1 text-[11px] text-amber-200">{fieldErrors.confirm}</p>
                  ) : null}
                </div>

                <div>
                  <label className="flex items-start gap-2.5 text-xs text-white/90">
                    <input
                      type="checkbox"
                      checked={form.terms}
                      onChange={(event) => setForm({ ...form, terms: event.target.checked })}
                      className="mt-0.5 h-4 w-4 rounded border-white/50 accent-[#76D275]"
                    />
                    <span>
                      I agree to the{" "}
                      <Link href="/terms" className="font-semibold text-white underline">
                        Terms
                      </Link>{" "}
                      and{" "}
                      <Link href="/privacy-policy" className="font-semibold text-white underline">
                        Privacy Policy
                      </Link>
                      .
                    </span>
                  </label>
                  {fieldErrors.terms ? (
                    <p className="mt-1 text-[11px] text-amber-200">{fieldErrors.terms}</p>
                  ) : null}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#76D275] py-3 text-sm font-bold text-[#0f291e] shadow-md transition hover:bg-[#67c466] disabled:opacity-60"
                >
                  {loading ? "Creating account…" : "Sign Up"}
                  {!loading ? <ArrowRight size={16} /> : null}
                </button>
              </form>

              <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-white/80">
                <ShieldCheck size={13} className="shrink-0" />
                Passwords are hashed securely on the server
              </p>

              <div className="mt-4 border-t border-white/20 pt-4 text-center text-xs text-white/90">
                Already have an account?{" "}
                <Link
                  href={explicitNext ? `/login?next=${encodeURIComponent(explicitNext)}` : "/login"}
                  className="font-bold text-white underline underline-offset-4"
                >
                  Log in
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
