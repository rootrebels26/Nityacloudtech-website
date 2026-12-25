"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Mail,
  Send,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

type LiveCourse = {
  id?: number;
  slug: string;
  title: string;
  type: string;
  duration?: string | null;
  price_inr: number;
  discounted_price_inr?: number | null;
  charge_price: number;
  is_free_override?: boolean;
};

type Message = {
  sender: "bot" | "user";
  text: string;
  courses?: LiveCourse[];
  catalogHref?: string;
  catalogLabel?: string;
};

const COURSE_CATEGORIES: Record<
  string,
  {
    type: "live" | "workshop" | "recorded";
    tag: string;
    intro: string;
    catalogHref: string;
    catalogLabel: string;
    prompts: string[];
  }
> = {
  "Live Cohort Programs": {
    type: "live",
    tag: "Course Tag",
    intro: "Here are all published Live Cohort Programs with live pricing:",
    catalogHref: "/courses?type=live",
    catalogLabel: "View all Live Programs",
    prompts: [
      "What is included in live cohorts?",
      "How do I enroll in a live cohort?",
    ],
  },
  "Technical Workshops": {
    type: "workshop",
    tag: "Course Tag",
    intro: "Here are all published Technical Workshops with live pricing:",
    catalogHref: "/courses?type=workshop",
    catalogLabel: "View all Technical Workshops",
    prompts: [
      "Which workshops are open right now?",
      "Do workshops include Group Chat?",
    ],
  },
  "Recorded Courses": {
    type: "recorded",
    tag: "Course Tag",
    intro: "Here are all published Recorded Courses (LMS Video + Group Chat):",
    catalogHref: "/courses?type=recorded",
    catalogLabel: "View all Recorded Courses",
    prompts: [
      "What is included in Recorded Courses?",
      "Show me recorded course prices",
    ],
  },
};

const TOP_OPTIONS = [
  { label: "Live Cohort Programs", tag: "Course Tag" },
  { label: "Technical Workshops", tag: "Course Tag" },
  { label: "Recorded Courses", tag: "Course Tag" },
  { label: "Contact Us", tag: "Email Us" },
];

const helperMessages = [
  "Ask about courses & live prices 👋",
  "Live, Workshops & Recorded info 💬",
  "Email our team directly ✨",
];

function formatPrice(c: LiveCourse): string {
  const charge = Number(c.charge_price ?? c.discounted_price_inr ?? c.price_inr ?? 0);
  if (c.is_free_override || charge <= 0) return "Free";
  return `₹${charge.toLocaleString("en-IN")}`;
}

const ROUTE_TOKEN_RE = /(\/(?:courses|pricing|consulting|contact|hire-talent|proof|login|dashboard|careers|workshops|recorded)(?:\/[a-zA-Z0-9_-]+)*(?:\?[a-zA-Z0-9_=&-]+)?)/g;

function routeLabel(route: string): string {
  if (route.startsWith("/courses?type=live")) return "All Live Programs";
  if (route.startsWith("/courses?type=workshop")) return "All Workshops";
  if (route.startsWith("/courses?type=recorded")) return "All Recorded Courses";
  if (route.startsWith("/courses/")) return "View Course";
  if (route === "/courses") return "All Courses";
  if (route.startsWith("/pricing")) return "View Pricing";
  if (route.startsWith("/contact")) return "Contact Us";
  if (route.startsWith("/consulting")) return "Consulting";
  return "Open page";
}

function BotMessageBody({
  text,
  onNavigate,
}: {
  text: string;
  onNavigate: () => void;
}) {
  const clean = text.replace(/\*\*/g, "").replace(/__/g, "").replace(/`/g, "");
  const parts = clean.split(ROUTE_TOKEN_RE);

  return (
    <>
      {parts.map((part, i) => {
        if (i % 2 === 1 && part.startsWith("/")) {
          return (
            <Link
              key={i}
              href={part}
              onClick={onNavigate}
              className="mx-0.5 inline-flex items-center gap-1 rounded-md bg-[#EDE9FE] px-1.5 py-0.5 text-xs font-semibold text-[#5B21B6] underline decoration-[#7C72FF]/50 underline-offset-2 transition hover:bg-[#DDD6FE]"
            >
              {routeLabel(part)}
              <ArrowRight size={11} />
            </Link>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedOption, setSelectedOption] = useState("");
  const [loadingCourses, setLoadingCourses] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [queryText, setQueryText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [contactSent, setContactSent] = useState(false);

  const [userQuestion, setUserQuestion] = useState("");
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [helperText, setHelperText] = useState(helperMessages[0]);
  const [showHelper, setShowHelper] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const [messages, setMessages] = useState<Message[]>([
    {
      sender: "bot",
      text: "Hi! Welcome to Nitya CloudTech 👋 Choose a course category or Contact Us below, or ask me about any program & price.",
    },
  ]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isAiThinking, loadingCourses, selectedOption]);

  useEffect(() => {
    setHelperText(
      helperMessages[Math.floor(Math.random() * helperMessages.length)],
    );
  }, []);

  useEffect(() => {
    const showTimer = setTimeout(() => setShowHelper(true), 2000);
    const hideTimer = setTimeout(() => setShowHelper(false), 7000);
    return () => {
      clearTimeout(showTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  const handleOptionClick = async (label: string) => {
    setSelectedOption(label);
    setContactSent(false);

    if (label === "Contact Us") {
      setMessages((prev) => [
        ...prev,
        { sender: "user", text: "Contact Us" },
        {
          sender: "bot",
          text: "Enter your name, email, and query below—our team will receive it right away and get back to you.",
        },
      ]);
      return;
    }

    const cat = COURSE_CATEGORIES[label];
    if (!cat) return;

    setMessages((prev) => [...prev, { sender: "user", text: label }]);
    setLoadingCourses(true);
    try {
      const res = await fetch(`/api/public/courses?type=${encodeURIComponent(cat.type)}`, {
        cache: "no-store",
      });
      const json = (await res.json().catch(() => ({}))) as { items?: LiveCourse[] };
      const items = json.items ?? [];
      setMessages((prev) => [
        ...prev,
        {
          sender: "bot",
          text:
            items.length > 0
              ? cat.intro
              : `No ${label.toLowerCase()} are published right now. You can still browse our catalog or use Contact Us!`,
          courses: items,
          catalogHref: cat.catalogHref,
          catalogLabel: cat.catalogLabel,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          sender: "bot",
          text: "Could not load live courses right now. Please try again or use Contact Us.",
        },
      ]);
    } finally {
      setLoadingCourses(false);
    }
  };

  const handleBack = () => {
    setSelectedOption("");
    setContactSent(false);
    setUserQuestion("");
    setMessages([
      {
        sender: "bot",
        text: "Select a course category or Contact Us below, or ask any question directly.",
      },
    ]);
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanQuery = queryText.trim();

    if (cleanName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setMessages((prev) => [
        ...prev,
        { sender: "bot", text: "Please enter a valid name and email address." },
      ]);
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await fetch("/api/chatbot-lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          interest: selectedOption || "Contact Us",
          query: cleanQuery,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
      };
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to send query");
      }

      setContactSent(true);
      setQueryText("");
      setMessages((prev) => [
        ...prev,
        {
          sender: "user",
          text: `${cleanName} (${cleanEmail})${cleanQuery ? ` — ${cleanQuery}` : ""}`,
        },
        {
          sender: "bot",
          text:
            data.message ||
            "Thank you! Your query has been sent to our team. We'll reach out shortly.",
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          sender: "bot",
          text: "Could not send email right now. Please try WhatsApp below or /contact.",
        },
      ]);
    } finally {
      setIsSubmitting(false);
    }
  };

  const askQuestion = async (raw: string) => {
    const question = raw.trim();
    if (!question || isAiThinking) return;
    setUserQuestion("");
    setMessages((prev) => [...prev, { sender: "user", text: question }]);

    try {
      setIsAiThinking(true);
      const res = await fetch("/api/chatbot-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          selectedInterest: selectedOption || "All Courses",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        answer?: string;
        message?: string;
      };
      setMessages((prev) => [
        ...prev,
        {
          sender: "bot",
          text:
            data.answer ||
            data.message ||
            "Please click Contact Us to email our team directly!",
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          sender: "bot",
          text: "Sorry, I could not answer right now. Click Contact Us to email our team directly!",
        },
      ]);
    } finally {
      setIsAiThinking(false);
    }
  };

  const whatsappMessage = encodeURIComponent(
    `Hi Nitya CloudTech, I have a query about ${selectedOption || "your courses"}.`,
  );
  const whatsappLink = `https://wa.me/918879994576?text=${whatsappMessage}`;
  const activePrompts =
    selectedOption && COURSE_CATEGORIES[selectedOption]
      ? COURSE_CATEGORIES[selectedOption].prompts
      : [];

  return (
    <>
      <button
        onClick={() => {
          setIsOpen(true);
          setShowHelper(false);
        }}
        className="fixed bottom-4 right-4 z-30 flex h-12 w-12 items-center justify-center rounded-full border border-white/30 bg-[#202658] text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-[#161B42] sm:bottom-6 sm:right-6 sm:h-14 sm:w-14"
        aria-label="Open chatbot"
      >
        <Bot size={24} />
      </button>

      <AnimatePresence>
        {showHelper && !isOpen && (
          <motion.div
            key="chatbot-helper"
            initial={{ opacity: 0, y: 10, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.9 }}
            className="fixed bottom-24 right-6 z-30 hidden max-w-[230px] rounded-2xl border border-[#7C72FF]/25 bg-white/85 px-4 py-3 text-sm font-semibold text-[#202658] shadow-lg backdrop-blur-xl sm:block"
          >
            {helperText}
          </motion.div>
        )}

        {isOpen && (
          <motion.div
            key="chatbot-panel"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.96 }}
            transition={{ duration: 0.25 }}
            className="fixed bottom-[88px] right-3 top-[88px] z-[9999] flex w-[calc(100vw-24px)] max-w-[430px] flex-col overflow-hidden rounded-2xl border border-[#7C72FF]/30 bg-white/90 text-[#111111] shadow-[0_24px_64px_-20px_rgba(32,38,88,0.35)] backdrop-blur-2xl sm:right-5"
          >
            {/* Header */}
            <div className="shrink-0 border-b border-white/15 bg-gradient-to-r from-[#1E2452] to-[#3B2F7A] px-5 py-4 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#7CFF00] text-[#111111] shadow-sm">
                    <Bot size={21} />
                  </div>
                  <div>
                    <h3 className="text-base font-bold">
                      Nitya CloudTech Assistant
                    </h3>
                    <p className="text-xs text-white/80">
                      Live Courses &amp; Pricing • AI Help • Email Support
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsOpen(false)}
                  className="rounded-full bg-white/15 p-2 transition hover:bg-white/25"
                  aria-label="Close chatbot"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Messages Scroll Area */}
            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto bg-gradient-to-b from-[#FAF8FF]/85 to-white/80 px-4 py-4">
              {messages.map((message, index) => (
                <div key={index} className="space-y-2">
                  <div
                    className={`flex gap-2 ${
                      message.sender === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    {message.sender === "bot" && (
                      <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#7C72FF]/30 bg-[#F3ECFF] text-[#202658]">
                        <Bot size={16} />
                      </div>
                    )}

                    <div
                      className={`max-w-[82%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        message.sender === "user"
                          ? "bg-[#202658] font-medium text-white shadow-sm"
                          : "border border-[#7C72FF]/20 bg-white/95 text-[#111111] shadow-sm"
                      }`}
                    >
                      {message.sender === "bot" ? (
                        <BotMessageBody
                          text={message.text}
                          onNavigate={() => setIsOpen(false)}
                        />
                      ) : (
                        message.text
                      )}
                    </div>

                    {message.sender === "user" && (
                      <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#7CFF00] text-[#111111]">
                        <User size={16} />
                      </div>
                    )}
                  </div>

                  {message.courses && message.courses.length > 0 ? (
                    <div className="ml-10 space-y-2">
                      {message.courses.map((c, cIdx) => (
                        <Link
                          key={`${c.type}-${c.slug}-${cIdx}`}
                          href={`/courses/${encodeURIComponent(c.slug)}?type=${encodeURIComponent(c.type)}`}
                          onClick={() => setIsOpen(false)}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[#7C72FF]/25 bg-white px-3.5 py-2.5 text-xs shadow-sm transition hover:-translate-y-0.5 hover:border-[#6D28D9]"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-bold text-[#202658]">
                              {c.title}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {c.duration || c.type}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="rounded-full bg-[#EDE9FE] px-2.5 py-1 font-bold text-[#5B21B6]">
                              {formatPrice(c)}
                            </span>
                            <ArrowRight size={13} className="text-[#5B21B6]" />
                          </div>
                        </Link>
                      ))}
                    </div>
                  ) : null}

                  {message.catalogHref && message.catalogLabel ? (
                    <div className="ml-10">
                      <Link
                        href={message.catalogHref}
                        onClick={() => setIsOpen(false)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#6D28D9]/25 bg-[#F5F3FF] px-3 py-1.5 text-xs font-semibold text-[#5B21B6] transition hover:bg-[#EDE9FE]"
                      >
                        {message.catalogLabel}
                        <ArrowRight size={13} />
                      </Link>
                    </div>
                  ) : null}
                </div>
              ))}

              {(loadingCourses || isAiThinking) && (
                <div className="flex justify-start gap-2">
                  <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#202658] ring-1 ring-[#7C72FF]/25">
                    <Bot size={16} />
                  </div>
                  <div className="rounded-2xl border border-[#7C72FF]/20 bg-white/95 px-4 py-3 text-sm text-slate-600 shadow-sm">
                    {loadingCourses ? "Fetching live programs..." : "Thinking..."}
                  </div>
                </div>
              )}

              {!selectedOption && (
                <div className="space-y-2 pt-1">
                  {TOP_OPTIONS.map((opt) => (
                    <button
                      key={opt.label}
                      onClick={() => void handleOptionClick(opt.label)}
                      className="flex w-full items-center justify-between rounded-2xl border border-[#7C72FF]/25 bg-white/95 px-4 py-3 text-left text-sm font-semibold text-[#202658] shadow-sm transition hover:-translate-y-0.5 hover:border-[#6D28D9] hover:bg-[#F5F3FF]"
                    >
                      <span>{opt.label}</span>
                      <span className="rounded-full bg-[#EDE9FE] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#5B21B6]">
                        {opt.tag}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {selectedOption && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleBack}
                    className="flex items-center gap-1.5 rounded-xl border border-[#7C72FF]/25 bg-white/95 px-3 py-1.5 text-xs font-medium text-[#202658] transition hover:bg-[#F5F3FF]"
                  >
                    <ArrowLeft size={13} />
                    All options
                  </button>
                  {selectedOption !== "Contact Us" && (
                    <button
                      onClick={() => void handleOptionClick("Contact Us")}
                      className="flex items-center gap-1.5 rounded-xl border border-[#6D28D9]/30 bg-[#EDE9FE] px-3 py-1.5 text-xs font-semibold text-[#5B21B6] transition hover:bg-[#DDD6FE]"
                    >
                      <Mail size={13} />
                      Contact Us
                    </button>
                  )}
                </div>
              )}

              {activePrompts.length > 0 && !loadingCourses && (
                <div className="rounded-2xl border border-[#7C72FF]/20 bg-white/95 p-3.5 shadow-sm">
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#5B21B6]">
                    <Sparkles size={12} />
                    Ask AI · {selectedOption}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {activePrompts.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => void askQuestion(p)}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition hover:border-[#6D28D9]/40 hover:bg-[#F5F3FF] hover:text-[#202658]"
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {selectedOption === "Contact Us" && !contactSent && (
                <form
                  onSubmit={handleContactSubmit}
                  className="space-y-2.5 rounded-2xl border border-[#7C72FF]/25 bg-white/95 p-4 shadow-sm"
                >
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#202658]">
                    <Mail size={14} className="text-[#6D28D9]" />
                    Contact Us (Email Query)
                  </p>
                  <input
                    type="text"
                    placeholder="Your Name *"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-950 outline-none focus:border-[#6D28D9] focus:bg-white"
                  />
                  <input
                    type="email"
                    placeholder="Your Email Address *"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-950 outline-none focus:border-[#6D28D9] focus:bg-white"
                  />
                  <textarea
                    rows={2}
                    placeholder="Write your query..."
                    value={queryText}
                    onChange={(e) => setQueryText(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-950 outline-none focus:border-[#6D28D9] focus:bg-white"
                  />
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="y2k-btn-accent flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold disabled:opacity-60"
                  >
                    <Send size={15} />
                    {isSubmitting ? "Sending..." : "Send Email"}
                  </button>
                </form>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Bottom Input */}
            <div className="shrink-0 border-t border-slate-200/80 bg-white/95 p-3.5">
              <div className="mb-2.5 flex gap-2">
                <input
                  type="text"
                  value={userQuestion}
                  onChange={(e) => setUserQuestion(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void askQuestion(userQuestion);
                  }}
                  placeholder="Ask anything about courses, prices, or schedules..."
                  disabled={isAiThinking}
                  className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-950 outline-none placeholder:text-slate-400 focus:border-[#6D28D9] focus:bg-white disabled:opacity-60"
                />
                <button
                  onClick={() => void askQuestion(userQuestion)}
                  disabled={isAiThinking || !userQuestion.trim()}
                  className="flex h-[44px] w-[50px] shrink-0 items-center justify-center rounded-xl bg-[#202658] text-white transition hover:bg-[#161B42] disabled:opacity-50"
                  aria-label="Send message"
                >
                  {isAiThinking ? "..." : <Send size={17} />}
                </button>
              </div>

              <a
                href={whatsappLink}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-600"
              >
                <Send size={15} />
                Continue on WhatsApp
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
