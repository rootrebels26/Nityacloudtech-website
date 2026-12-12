"use client";

import Footer from "@/Components/Footer";
import Script from "next/script";
import { AnimatePresence, motion } from "framer-motion";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import {
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  CheckCircle2,
  Clock,
  GraduationCap,
  Lock,
  Mail,
  MapPin,
  Phone,
  Send,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: Record<string, unknown>,
          ) => void;
        };
      };
    };
  }
}

const HERO_PHRASES = [
  "build, learn, or hire.",
  "launch your data career.",
  "scale cloud platforms.",
  "hire project-ready talent.",
];

const HERO_LEAD_WORDS = ["Tell", "us", "what", "you", "want", "to"];

const contactCards = [
  {
    title: "Email",
    value: "info@nityacloudtech.com",
    href: "mailto:info@nityacloudtech.com",
    icon: Mail,
  },
  {
    title: "Phone",
    value: "+91 8879994576",
    href: "tel:+918879994576",
    icon: Phone,
  },
  {
    title: "Location",
    value: "Sector-46, Gurgaon, Haryana",
    href: "https://maps.google.com/?q=Sector-46%20Gurgaon%20Haryana",
    icon: MapPin,
  },
];

const inquiryTypes = [
  {
    title: "Training",
    desc: "Programs, workshops, career paths, and learner support.",
    icon: GraduationCap,
  },
  {
    title: "Consulting",
    desc: "Dashboards, data, cloud, AI, automation, and project delivery.",
    icon: BriefcaseBusiness,
  },
  {
    title: "Hire Talent",
    desc: "Role discovery, trained profiles, and hiring collaboration.",
    icon: UsersRound,
  },
];

const initialForm = {
  name: "",
  email: "",
  phone: "",
  subject: "",
  program: "",
  career: "",
  message: "",
};

const inputClass =
  "w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-sm text-[#111827] outline-none transition placeholder:text-[#94A3B8] focus:border-[#4361EE] focus:bg-white focus:ring-2 focus:ring-[#EEF2FF]";

type FormStatus =
  | { type: "idle"; message: "" }
  | { type: "success" | "error"; message: string };

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";

export default function ContactPage() {
  const [formData, setFormData] = useState(initialForm);
  const [googleCredential, setGoogleCredential] = useState<string | null>(null);
  const [isVerifyingGoogle, setIsVerifyingGoogle] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [status, setStatus] = useState<FormStatus>({
    type: "idle",
    message: "",
  });

  const googleBtnRef = useRef<HTMLDivElement>(null);

  const handleGoogleResponse = useCallback(
    async (response: { credential?: string }) => {
      if (!response?.credential) return;
      setIsVerifyingGoogle(true);
      setStatus({ type: "idle", message: "" });
      try {
        const res = await fetch("/api/auth/google-verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ credential: response.credential }),
        });
        const data = await res.json();
        if (!res.ok || !data.success || !data.email) {
          throw new Error(data.message || "Google sign-in verification failed.");
        }
        setGoogleCredential(response.credential);
        setFormData((prev) => ({
          ...prev,
          email: data.email,
          name: prev.name || data.name || "",
        }));
      } catch (err) {
        setStatus({
          type: "error",
          message:
            err instanceof Error
              ? err.message
              : "Could not verify Google account.",
        });
      } finally {
        setIsVerifyingGoogle(false);
      }
    },
    [],
  );

  const initGoogleButton = useCallback(() => {
    if (!GOOGLE_CLIENT_ID || !window.google?.accounts?.id || !googleBtnRef.current) {
      return;
    }
    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: handleGoogleResponse,
    });
    googleBtnRef.current.innerHTML = "";
    window.google.accounts.id.renderButton(googleBtnRef.current, {
      theme: "outline",
      size: "large",
      shape: "pill",
      text: "continue_with",
      width: 280,
    });
  }, [handleGoogleResponse]);

  useEffect(() => {
    initGoogleButton();
  }, [initGoogleButton]);

  useEffect(() => {
    const timer = setInterval(() => {
      setPhraseIdx((prev) => (prev + 1) % HERO_PHRASES.length);
    }, 2800);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const type = params.get("type");

    if (!type) return;

    const presets: Record<string, Partial<typeof initialForm>> = {
      consulting: {
        subject: "Consulting discussion",
        career: "Consulting Project",
        program: "none",
      },
      hiring: {
        subject: "Hire trained talent",
        career: "Hire Talent",
        program: "none",
      },
      partnership: {
        subject: "Partnership discussion",
        career: "Partnership",
        program: "none",
      },
      general: {
        subject: "General inquiry",
      },
    };

    const preset = presets[type.toLowerCase()];
    if (preset) {
      setFormData((current) => ({ ...current, ...preset }));
    }
  }, []);

  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    // Email is strictly locked to the verified Google account and cannot be edited
    if (e.target.name === "email") return;
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (status.type !== "idle") {
      setStatus({ type: "idle", message: "" });
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!googleCredential || !formData.email) {
      setStatus({
        type: "error",
        message: "Please authenticate with Google first to send your inquiry.",
      });
      return;
    }

    setIsSubmitting(true);
    setStatus({ type: "idle", message: "" });

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          googleCredential,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || "Unable to submit inquiry");
      }

      setStatus({
        type: "success",
        message: "Your inquiry has been submitted. Our team will contact you soon.",
      });
      setFormData((prev) => ({
        ...initialForm,
        email: prev.email,
        name: prev.name,
      }));
    } catch (error) {
      setStatus({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "Something went wrong. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const isGoogleVerified = Boolean(googleCredential && formData.email);

  return (
    <>
      {GOOGLE_CLIENT_ID ? (
        <Script
          src="https://accounts.google.com/gsi/client"
          strategy="afterInteractive"
          onLoad={initGoogleButton}
        />
      ) : null}

      <main className="overflow-hidden bg-white text-[#111827]">
        {/* Hero */}
        <section className="relative bg-white px-4 pb-14 pt-12 sm:px-6 lg:pb-16 lg:pt-16">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-[380px] w-[380px] rounded-full bg-[#EEF2FF] blur-3xl"
          />

          <div className="relative z-10 mx-auto max-w-7xl">
            <div className="mx-auto max-w-4xl text-center">
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className="inline-flex items-center gap-2 rounded-full bg-[#EEF2FF] px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#4361EE]"
              >
                <BadgeCheck size={14} />
                Contact Nitya CloudTech
              </motion.div>

              <h1 className="mt-5 text-3xl font-bold leading-[1.15] tracking-tight text-[#202658] sm:text-5xl">
                {HERO_LEAD_WORDS.map((word, idx) => (
                  <motion.span
                    key={`${word}-${idx}`}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, delay: idx * 0.04 }}
                    className="mr-[0.26em] inline-block"
                  >
                    {word}
                  </motion.span>
                ))}
                <span className="mt-1 block min-h-[1.25em] overflow-hidden text-[#4F6DF5]">
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={HERO_PHRASES[phraseIdx]}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -14 }}
                      transition={{ duration: 0.35 }}
                      className="inline-block"
                    >
                      {HERO_PHRASES[phraseIdx]}
                    </motion.span>
                  </AnimatePresence>
                </span>
              </h1>

              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.2 }}
                className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#4B5563] sm:text-lg"
              >
                Use this page for training inquiries, consulting discussions,
                hiring support, partnerships, or project conversations. Your
                inquiry is saved directly for our team to follow up.
              </motion.p>
            </div>

            <div className="mt-12 grid gap-5 lg:grid-cols-3">
              {inquiryTypes.map((item, index) => {
                const Icon = item.icon;
                return (
                  <motion.div
                    key={item.title}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.14 + index * 0.06 }}
                    className="y2k-card p-6"
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4361EE]">
                      <Icon size={20} />
                    </div>
                    <h2 className="mt-5 text-lg font-bold text-[#202658]">
                      {item.title}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                      {item.desc}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Contact Details + Form */}
        <section className="border-t border-[#E5E7EB] bg-[#F8FAFC] px-4 py-14 sm:px-6 lg:py-20">
          <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
            <motion.aside
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.45 }}
              className="lg:sticky lg:top-24 lg:self-start"
            >
              <div className="rounded-2xl bg-gradient-to-br from-[#1A2156] to-[#283583] p-6 text-white shadow-lg sm:p-8">
                <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
                  Direct Support
                </span>
                <h2 className="mt-4 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  We route your inquiry to the right conversation.
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-200">
                  Share your requirement clearly and our team can respond with
                  the right next step for programs, consulting, or hiring.
                </p>

                <div className="mt-6 space-y-2.5">
                  {[
                    "Google-verified sender email protection",
                    "Reviewed by the Nitya CloudTech team",
                    "Follow-up based on your selected interest",
                  ].map((item) => (
                    <div
                      key={item}
                      className="flex items-center gap-2.5 text-sm text-slate-100"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#8AB8FE]" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-6 rounded-xl border border-white/15 bg-white/10 p-4">
                  <div className="flex items-start gap-3">
                    <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#93C5FD]" />
                    <div>
                      <p className="text-sm font-semibold text-white">
                        Response Window
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-200">
                        Usually within 24 hours on working days.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid gap-3">
                {contactCards.map((item) => {
                  const Icon = item.icon;
                  return (
                    <a
                      key={item.title}
                      href={item.href}
                      target={item.href.startsWith("http") ? "_blank" : undefined}
                      rel={
                        item.href.startsWith("http")
                          ? "noopener noreferrer"
                          : undefined
                      }
                      className="y2k-card group p-4"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4361EE]">
                          <Icon size={18} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                            {item.title}
                          </p>
                          <p className="mt-0.5 truncate text-sm font-bold text-[#202658]">
                            {item.value}
                          </p>
                        </div>
                        <ArrowRight
                          size={16}
                          className="ml-auto shrink-0 text-[#64748B] transition group-hover:translate-x-1 group-hover:text-[#4361EE]"
                        />
                      </div>
                    </a>
                  );
                })}
              </div>
            </motion.aside>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.45, delay: 0.06 }}
              className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-sm sm:p-8"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5E7EB] pb-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#4F6DF5]">
                    Inquiry Form
                  </p>
                  <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#202658] sm:text-3xl">
                    Send the details
                  </h2>
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF2FF] px-3.5 py-1.5 text-xs font-semibold text-[#3B5BDB]">
                  <ShieldCheck size={14} />
                  Google Verified Required
                </div>
              </div>

              {/* Google Authentication Gate */}
              <div className="mt-6 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 sm:p-5">
                {isGoogleVerified ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                          Google Verified
                        </p>
                        <p className="text-sm font-bold text-[#202658]">
                          {formData.email}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setGoogleCredential(null);
                        setFormData((prev) => ({ ...prev, email: "" }));
                        setTimeout(initGoogleButton, 0);
                      }}
                      className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#202658] transition hover:bg-[#F1F5F9]"
                    >
                      Switch Google Account
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-sm font-bold text-[#202658]">
                        1. Verify your Google account
                      </p>
                      <p className="mt-0.5 text-xs text-[#4B5563]">
                        Sign in with Google to extract your verified email ID.
                        Without Google authentication, inquiries cannot be sent.
                      </p>
                    </div>
                    {GOOGLE_CLIENT_ID ? (
                      <div className="shrink-0">
                        <div ref={googleBtnRef} />
                        {isVerifyingGoogle ? (
                          <p className="mt-1 text-xs text-[#4361EE]">
                            Verifying Google account…
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <span className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
                        Set NEXT_PUBLIC_GOOGLE_CLIENT_ID in .env.local
                      </span>
                    )}
                  </div>
                )}
              </div>

              <form onSubmit={handleSubmit} className="mt-6 grid gap-5">
                <div className="grid gap-5 md:grid-cols-2">
                  <Field label="Full Name (Editable)" htmlFor="name">
                    <input
                      required
                      id="name"
                      name="name"
                      type="text"
                      value={formData.name}
                      onChange={handleChange}
                      placeholder={
                        isGoogleVerified
                          ? "Edit your name if needed"
                          : "Verify Google first to pre-fill name"
                      }
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Google Email Address (Locked)" htmlFor="email">
                    <div className="relative">
                      <input
                        required
                        readOnly
                        id="email"
                        name="email"
                        type="email"
                        value={formData.email}
                        placeholder="Extracted from Google Sign-In"
                        aria-readonly="true"
                        className={`${inputClass} cursor-not-allowed bg-[#EEF2FF]/60 pr-10 text-[#475569]`}
                      />
                      <Lock
                        size={15}
                        className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B]"
                      />
                    </div>
                  </Field>
                </div>

                <div className="grid gap-5 md:grid-cols-2">
                  <Field label="Phone Number" htmlFor="phone">
                    <input
                      required
                      id="phone"
                      name="phone"
                      type="tel"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="+91 xxxx xxxxxx"
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Subject" htmlFor="subject">
                    <input
                      required
                      id="subject"
                      name="subject"
                      type="text"
                      value={formData.subject}
                      onChange={handleChange}
                      placeholder="How can we help?"
                      className={inputClass}
                    />
                  </Field>
                </div>

                <div className="grid gap-5 md:grid-cols-2">
                  <Field label="Interested Program" htmlFor="program">
                    <select
                      id="program"
                      name="program"
                      value={formData.program}
                      onChange={handleChange}
                      className={inputClass}
                    >
                      <option value="">Select a program</option>
                      <option value="AI/ML Program">AI/ML Program</option>
                      <option value="Data Analyst Program">Data Analyst Program</option>
                      <option value="Data Science Program">Data Science Program</option>
                      <option value="MS Data Engineer">Microsoft Fabric Data Engineer</option>
                      <option value="none">None</option>
                    </select>
                  </Field>

                  <Field label="Inquiry Type" htmlFor="career">
                    <select
                      id="career"
                      name="career"
                      value={formData.career}
                      onChange={handleChange}
                      className={inputClass}
                    >
                      <option value="">Select inquiry type</option>
                      <option value="Training Inquiry">Training Inquiry</option>
                      <option value="Consulting Project">Consulting Project</option>
                      <option value="Hire Talent">Hire Talent</option>
                      <option value="Website Development">Website Development</option>
                      <option value="Internships">Internships</option>
                      <option value="Placement Support">Placement Support</option>
                      <option value="Partnership">Partnership</option>
                    </select>
                  </Field>
                </div>

                <Field label="Message" htmlFor="message">
                  <textarea
                    required
                    id="message"
                    name="message"
                    rows={5}
                    value={formData.message}
                    onChange={handleChange}
                    placeholder="Tell us about your requirement, timeline, or question..."
                    className={`${inputClass} resize-none`}
                  />
                </Field>

                {status.type !== "idle" && (
                  <div
                    className={`rounded-xl border px-4 py-3 text-sm font-medium ${
                      status.type === "success"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-red-200 bg-red-50 text-red-700"
                    }`}
                  >
                    {status.message}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting || !isGoogleVerified}
                  className="y2k-btn-primary group mt-1 w-full justify-center py-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {isSubmitting
                    ? "Submitting inquiry..."
                    : isGoogleVerified
                      ? "Submit Inquiry"
                      : "Sign in with Google above to Submit"}
                  {!isSubmitting && isGoogleVerified && (
                    <Send
                      size={16}
                      className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    />
                  )}
                </button>
              </form>
            </motion.div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <label htmlFor={htmlFor} className="grid gap-1.5">
      <span className="text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
        {label}
      </span>
      {children}
    </label>
  );
}
