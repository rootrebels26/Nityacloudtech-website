"use client";

import Footer from "@/Components/Footer";
import { motion } from "framer-motion";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import {
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  CheckCircle2,
  Clock,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  Send,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { useEffect, useState } from "react";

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
  "w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-50";

type FormStatus =
  | { type: "idle"; message: "" }
  | { type: "success" | "error"; message: string };

export default function ContactPage() {
  const [formData, setFormData] = useState(initialForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState<FormStatus>({
    type: "idle",
    message: "",
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const type = params.get("type");

    if (!type) {
      return;
    }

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
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (status.type !== "idle") {
      setStatus({ type: "idle", message: "" });
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setStatus({ type: "idle", message: "" });

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || "Unable to submit inquiry");
      }

      setStatus({
        type: "success",
        message: "Your inquiry has been submitted. Our team will contact you soon.",
      });
      setFormData(initialForm);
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

  return (
    <>
      <main className="overflow-hidden bg-[#f5f9ff] text-slate-950">
        <section className="relative px-6 pt-20 pb-16 lg:pt-24">
          <div className="pointer-events-none absolute left-0 top-28 h-72 w-24 rounded-r-full bg-blue-100/70" />
          <div className="pointer-events-none absolute right-0 bottom-12 h-80 w-28 rounded-l-full bg-blue-100/70" />

          <div className="relative z-10 mx-auto max-w-7xl">
            <div className="mx-auto max-w-4xl text-center">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white px-4 py-2 text-xs font-semibold uppercase tracking-[0.22em] text-blue-900 shadow-sm">
                  <BadgeCheck size={14} />
                  Contact Nitya CloudTech
                </div>

               <h1 className="mt-7 text-4xl font-semibold leading-tight tracking-tight text-slate-700 md:text-4xl">
                  Tell us what you want to build, learn, or hire.
                </h1>

                <p className="mx-auto mt-7 max-w-3xl text-base leading-8 text-slate-600 md:text-lg">
                  Use this page for training inquiries, consulting discussions,
                  hiring support, partnerships, or project conversations. Your
                  inquiry is saved directly for our team to follow up.
                </p>
              </motion.div>
            </div>

            <div className="mt-14 grid gap-6 lg:grid-cols-3">
              {inquiryTypes.map((item, index) => {
                const Icon = item.icon;

                return (
                  <motion.div
                    key={item.title}
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.14 + index * 0.07 }}
                    className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-[0_20px_50px_rgba(15,23,42,0.05)]"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-900">
                      <Icon size={22} />
                    </div>
                    <h2 className="mt-6 text-xl font-semibold text-slate-950">
                      {item.title}
                    </h2>
                    <p className="mt-3 text-sm leading-7 text-slate-600">
                      {item.desc}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="bg-white px-6 py-20 lg:py-24">
          <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
            <motion.aside
              initial={{ opacity: 0, x: -24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="lg:sticky lg:top-28 lg:self-start"
            >
              <div className="rounded-[2.25rem] bg-blue-950 p-6 text-white md:p-8">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-blue-100/80">
                  Direct support
                </p>
                <h2 className="mt-4 text-3xl font-semibold tracking-tight">
                  We route your inquiry to the right conversation.
                </h2>
                <p className="mt-5 text-sm leading-7 text-blue-100/80">
                  Share your requirement clearly and our team can respond with
                  the right next step for programs, consulting, or hiring.
                </p>

                <div className="mt-8 space-y-3">
                  {[
                    "Saved into the leads system",
                    "Reviewed by the Nitya CloudTech team",
                    "Follow-up based on your selected interest",
                  ].map((item) => (
                    <div key={item} className="flex items-center gap-3 text-sm">
                      <CheckCircle2 className="h-4 w-4 text-blue-200" />
                      {item}
                    </div>
                  ))}
                </div>

                <div className="mt-8 rounded-[1.5rem] border border-white/10 bg-white/10 p-5">
                  <div className="flex items-start gap-3">
                    <Clock className="mt-1 h-5 w-5 text-blue-100" />
                    <div>
                      <p className="text-sm font-semibold">Response window</p>
                      <p className="mt-1 text-sm leading-6 text-blue-100/80">
                        Usually within 24 hours on working days.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-5 grid gap-3">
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
                      className="group rounded-[1.5rem] border border-slate-200 bg-slate-50 p-5 transition hover:border-blue-200 hover:bg-white"
                    >
                      <div className="flex items-center gap-4">
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-blue-900 ring-1 ring-slate-200">
                          <Icon size={19} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-950">
                            {item.title}
                          </p>
                          <p className="mt-1 truncate text-sm text-slate-500">
                            {item.value}
                          </p>
                        </div>
                        <ArrowRight
                          size={16}
                          className="ml-auto text-slate-300 transition group-hover:translate-x-1 group-hover:text-blue-900"
                        />
                      </div>
                    </a>
                  );
                })}
              </div>
            </motion.aside>

            <motion.div
              initial={{ opacity: 0, x: 24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-[2.25rem] border border-slate-200 bg-[#f5f9ff] p-4 md:p-6"
            >
              <div className="rounded-[1.8rem] bg-white p-6 md:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.24em] text-blue-900">
                      Inquiry Form
                    </p>
                    <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
                      Send the details
                    </h2>
                  </div>
                  <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-900">
                    <ShieldCheck size={14} />
                    Connected to leads
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="mt-8 grid gap-5">
                  <div className="grid gap-5 md:grid-cols-2">
                    <Field label="Full Name" htmlFor="name">
                      <input
                        required
                        id="name"
                        name="name"
                        type="text"
                        value={formData.name}
                        onChange={handleChange}
                        placeholder="Your name"
                        className={inputClass}
                      />
                    </Field>

                    <Field label="Email Address" htmlFor="email">
                      <input
                        required
                        id="email"
                        name="email"
                        type="email"
                        value={formData.email}
                        onChange={handleChange}
                        placeholder="you@company.com"
                        className={inputClass}
                      />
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
                      className={`rounded-2xl px-4 py-3 text-sm font-medium ${
                        status.type === "success"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-red-50 text-red-700"
                      }`}
                    >
                      {status.message}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="group mt-2 inline-flex w-full items-center justify-center gap-3 rounded-2xl bg-blue-900 px-6 py-4 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {isSubmitting ? "Submitting inquiry..." : "Submit Inquiry"}
                    {!isSubmitting && (
                      <Send
                        size={17}
                        className="transition-transform group-hover:translate-x-1 group-hover:-translate-y-1"
                      />
                    )}
                  </button>
                </form>
              </div>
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
    <label htmlFor={htmlFor} className="grid gap-2">
      <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
        {label}
      </span>
      {children}
    </label>
  );
}
