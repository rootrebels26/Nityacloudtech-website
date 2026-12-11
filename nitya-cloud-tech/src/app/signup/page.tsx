"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Check, Eye, EyeOff, ShieldCheck } from "lucide-react";

import { Alert, Field, Input, useToast } from "@/Components/ui";
import { ToastProvider } from "@/Components/ui/toast";

const BENEFITS = [
  "Course rooms with topic-wise classes and Drive materials",
  "Instructor-led hands-on projects with real datasets",
  "Certification readiness and dedicated mentor support",
];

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
      <SignupForm />
    </ToastProvider>
  );
}

function SignupForm() {
  const router = useRouter();
  const { toast } = useToast();
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    password: "",
    confirm: "",
    terms: false,
  });
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const met = strength(form.password);

  const validate = () => {
    const next: Record<string, string> = {};
    if (form.full_name.trim().length < 2) next.full_name = "Enter your full name.";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) next.email = "Enter a valid email address.";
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
          phone: form.phone.trim() || undefined,
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body?.error?.message ?? "Could not create your account.");
        return;
      }
      toast({ tone: "success", title: "Account created", description: "Welcome to Nitya CloudTech." });
      router.push("/dashboard");
    } catch {
      setError("The account service is unreachable. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen bg-[#FAF8FF] text-[#111111] y2k-artboard-grid">
      <div className="mx-auto grid min-h-screen max-w-6xl items-stretch gap-6 px-4 py-10 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
        <aside className="hidden flex-col justify-between rounded-2xl border-2 border-[#111111] bg-[#F3ECFF] p-10 text-[#111111] shadow-[6px_6px_0_#111111] lg:flex">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-white/10 text-xs font-bold">
              NC
            </span>
            <span className="text-sm font-semibold">Nitya CloudTech</span>
          </Link>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-300">
              Create your account
            </p>
            <h1 className="mt-4 text-3xl font-semibold leading-tight">
              One account for courses, chat and AI career tools.
            </h1>
            <ul className="mt-8 space-y-3 text-sm text-slate-300">
              {BENEFITS.map((benefit) => (
                <li key={benefit} className="flex items-start gap-2">
                  <Check size={16} className="mt-0.5 shrink-0 text-cyan-300" />
                  {benefit}
                </li>
              ))}
            </ul>
          </div>
          <p className="flex items-start gap-2 text-[11px] leading-5 text-slate-400">
            <ShieldCheck size={14} className="mt-0.5 shrink-0" />
            Passwords are hashed on the server. Public signup creates student accounts only —
            instructor and admin accounts are issued by the platform team.
          </p>
        </aside>

        <section className="flex items-center justify-center px-4 py-12 sm:px-8">
          <div className="w-full max-w-md">
            <div className="mb-8 lg:hidden">
              <Link href="/" className="text-sm font-semibold text-[var(--ui-text)]">
                Nitya CloudTech
              </Link>
            </div>

            <h2 className="text-2xl font-semibold tracking-tight text-[var(--ui-text)]">
              Create your student account
            </h2>
            <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
              Already registered?{" "}
              <Link href="/login" className="font-medium text-[var(--ui-brand)] hover:underline">
                Sign in
              </Link>
            </p>

            {error ? (
              <div className="mt-5">
                <Alert tone="danger" title="Could not create the account">
                  {error}
                </Alert>
              </div>
            ) : null}

            <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
              <Field id="full_name" label="Full name" required error={fieldErrors.full_name}>
                <Input
                  id="full_name"
                  name="name"
                  autoComplete="name"
                  value={form.full_name}
                  aria-invalid={Boolean(fieldErrors.full_name)}
                  aria-describedby={fieldErrors.full_name ? "full_name-error" : undefined}
                  onChange={(event) => setForm({ ...form, full_name: event.target.value })}
                  placeholder="Aarav Sharma"
                />
              </Field>

              <Field id="email" label="Email" required error={fieldErrors.email}>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? "email-error" : undefined}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                  placeholder="you@example.com"
                />
              </Field>

              <Field id="phone" label="Phone (optional)" hint="Used only for class reminders.">
                <Input
                  id="phone"
                  name="tel"
                  type="tel"
                  autoComplete="tel"
                  value={form.phone}
                  onChange={(event) => setForm({ ...form, phone: event.target.value })}
                  placeholder="+91 98765 43210"
                />
              </Field>

              <Field id="password" label="Password" required error={fieldErrors.password}>
                <div className="relative">
                  <Input
                    id="password"
                    name="new-password"
                    type={show ? "text" : "password"}
                    autoComplete="new-password"
                    value={form.password}
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? "password-error" : "password-hint"}
                    onChange={(event) => setForm({ ...form, password: event.target.value })}
                    className="pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShow((value) => !value)}
                    aria-label={show ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-[var(--ui-text-subtle)] hover:text-[var(--ui-text)]"
                  >
                    {show ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {form.password ? (
                  <div id="password-hint" className="mt-2">
                    <div className="flex gap-1" aria-hidden="true">
                      {[0, 1, 2, 3, 4].map((index) => (
                        <span
                          key={index}
                          className={`h-1 flex-1 rounded-full ${
                            index < met.score
                              ? met.score <= 2
                                ? "bg-[var(--ui-danger)]"
                                : met.score === 3
                                  ? "bg-[var(--ui-warning)]"
                                  : "bg-[var(--ui-success)]"
                              : "bg-[var(--ui-surface-muted)]"
                          }`}
                        />
                      ))}
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--ui-text-subtle)]">
                      Password strength: {met.label} · at least 8 characters
                    </p>
                  </div>
                ) : null}
              </Field>

              <Field id="confirm" label="Confirm password" required error={fieldErrors.confirm}>
                <Input
                  id="confirm"
                  name="confirm-password"
                  type={show ? "text" : "password"}
                  autoComplete="new-password"
                  value={form.confirm}
                  aria-invalid={Boolean(fieldErrors.confirm)}
                  aria-describedby={fieldErrors.confirm ? "confirm-error" : undefined}
                  onChange={(event) => setForm({ ...form, confirm: event.target.value })}
                />
              </Field>

              <div>
                <label className="flex items-start gap-2 text-xs text-[var(--ui-text-muted)]">
                  <input
                    type="checkbox"
                    checked={form.terms}
                    onChange={(event) => setForm({ ...form, terms: event.target.checked })}
                    aria-invalid={Boolean(fieldErrors.terms)}
                    className="mt-0.5 h-4 w-4 rounded border-[var(--ui-border-strong)] text-[var(--ui-brand)]"
                  />
                  <span>
                    I accept the{" "}
                    <Link href="/terms" className="underline">
                      terms
                    </Link>{" "}
                    and{" "}
                    <Link href="/privacy-policy" className="underline">
                      privacy policy
                    </Link>
                    .
                  </span>
                </label>
                {fieldErrors.terms ? (
                  <p role="alert" className="mt-1 text-xs text-[var(--ui-danger)]">
                    {fieldErrors.terms}
                  </p>
                ) : null}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="y2k-btn-accent flex w-full items-center justify-center gap-2 py-3 text-sm disabled:opacity-60"
              >
                {loading ? "Creating account..." : "Create account"} <ArrowRight size={15} />
              </button>
            </form>

            <p className="mt-4 text-center text-[11px] text-[var(--ui-text-subtle)]">
              Instructors and admins cannot self-register. Accounts are issued by the platform team.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}

