"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, Send, User, X, ArrowLeft } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

type Message = {
  sender: "bot" | "user";
  text: string;
};

type FAQ = {
  question: string;
  answer: string;
};

type ChatbotSection = {
  intro: string;
  faqs: FAQ[];
};

const chatbotData: Record<string, ChatbotSection> = {
  "Microsoft Fabric Training": {
    intro:
      "Great choice! Microsoft Fabric Data Engineering is our industry-focused training program for students and professionals who want to build strong data engineering skills.",
    faqs: [
      {
        question: "What is this course about?",
        answer:
          "This course is about learning Microsoft Fabric for real-world data engineering. You will understand Lakehouse, Data Pipelines, Dataflows, Notebooks, Power BI integration, and end-to-end project workflows.",
      },
      {
        question: "What will I learn?",
        answer:
          "You will learn data ingestion, data cleaning, Lakehouse concepts, Delta tables, Data Pipelines, Notebooks, medallion architecture, Power BI reporting, and real-world project implementation.",
      },
      {
        question: "What is the duration?",
        answer:
          "The Microsoft Fabric Data Engineer Program is a 6-week enterprise training program",
      },
      {
        question: "Who is the instructor?",
        answer:
          "The course is guided by industry mentor Aditya Chandak from Nitya CloudTech with 11+ years of practical experience in data, cloud, and Microsoft Fabric related technologies.",
      },
      {
        question: "Is this live or recorded?",
        answer:
          "Nitya CloudTech offers live programs, workshops, and recorded courses. For Microsoft Fabric, live training is usually recommended because students get proper mentor guidance and doubt support.",
      },
      {
        question: "Is placement support available?",
        answer:
          "Yes, guidance is provided for resume building, interview preparation, project explanation, and job readiness. Placement support depends on the program type and batch offering.",
      },
       {
        question: "Who can join?",
        answer:
          "Students, freshers,Working Professionals, MCA/BCA/B.Tech graduates, and anyone who wants to start in data engineering and upskill the current trend can join.",
      },
      {
        question: "How can I join?",
        answer:
          "You can join our community through link: https://chat.whatsapp.com/FSiWp4Wffd02rVEmbBUM6q .",
      },
    ],
  },

  "Data Analyst / Power BI Course": {
    intro:
      "Nice! Our Data Analyst / Power BI training is designed for students who want to start a career in analytics, reporting, and dashboard development.",
    faqs: [
      {
        question: "What is this course about?",
        answer:
          "This course focuses on data analysis, dashboard creation, business reporting, SQL basics, Excel/Power BI concepts, and practical analytics projects.",
      },
      {
        question: "What will I learn?",
        answer:
          "You will learn data cleaning, visualization, Power BI dashboards, DAX basics, SQL queries, business insights, and report presentation.",
      },
      {
        question: "Who can join?",
        answer:
          "Students, freshers, MCA/BCA/B.Tech graduates, and anyone who wants to start in data analytics can join.",
      },
      {
        question: "Is coding required?",
        answer:
          "Basic coding knowledge is helpful but not compulsory. The course starts from fundamentals and gradually moves toward practical dashboards.",
      },
      {
        question: "Will I get projects?",
        answer:
          "Yes, you will work on practical dashboards and real-world style reporting projects that can be added to your portfolio.",
      },
      {
        question: "How to contact?",
        answer:
          "You can submit your details in the chatbot or click WhatsApp to connect with the Nitya CloudTech team.",
      },
    ],
  },

  "College Internship": {
    intro:
      "Great! Nitya CloudTech offers internship opportunities where students can gain practical exposure and work on real-time projects.",
    faqs: [
      {
        question: "What is the internship about?",
        answer:
          "The internship focuses on practical learning, real-time project exposure, portfolio building, and improving job readiness.",
      },
      {
        question: "Who can apply?",
        answer:
          "College students, MCA, BCA, B.Tech, and other technical students who want hands-on experience can apply.",
      },
      {
        question: "What will I work on?",
        answer:
          "Depending on the internship track, students may work on web development, data, cloud, AI, project documentation, or real-world business tasks.",
      },
      {
        question: "Will I get a certificate?",
        answer:
          "Certificate availability depends on the internship program. You can contact the team for current internship details.",
      },
      {
        question: "Is it online or offline?",
        answer:
          "The mode depends on the current internship batch. Some programs may be online, hybrid, or college-collaboration based.",
      },
      {
        question: "How to apply?",
        answer:
          "Submit your name and phone number here, or continue on WhatsApp. Our team will guide you with the next steps.",
      },
    ],
  },

  "Industrial Training": {
    intro:
      "Perfect! Industrial Training at Nitya CloudTech is focused on practical skills, project-based learning, and industry-level exposure.",
    faqs: [
      {
        question: "What is industrial training?",
        answer:
          "Industrial training helps students understand how real projects are planned, developed, tested, and delivered in the industry.",
      },
      {
        question: "What technologies are covered?",
        answer:
          "Training can include web development, data analytics, cloud, AI/ML, Microsoft Fabric, Power BI, and project-based modules depending on the program.",
      },
      {
        question: "Is it useful for final year students?",
        answer:
          "Yes, it is especially useful for final year students because it helps with practical project experience, resume building, and interview preparation.",
      },
      {
        question: "Will I get project guidance?",
        answer:
          "Yes, project guidance is usually included so students can build practical work for their portfolio.",
      },
      {
        question: "How can I join?",
        answer:
          "You can submit your details or contact the Nitya CloudTech team on WhatsApp for the latest training batch.",
      },
    ],
  },

  "Website Development": {
    intro:
      "Awesome! Nitya CloudTech also provides professional website development services for businesses, institutes, schools, hospitals, hotels, and startups.",
    faqs: [
      {
        question: "What websites do you build?",
        answer:
          "We build business websites, education websites, hospital websites, hotel websites, portfolio websites, landing pages, and custom web applications.",
      },
      {
        question: "Do you build responsive websites?",
        answer:
          "Yes, websites are designed to work properly on mobile, tablet, and desktop devices.",
      },
      {
        question: "Can you build premium UI?",
        answer:
          "Yes, we focus on modern, premium, and professional UI with clean sections, strong branding, and conversion-focused layouts.",
      },
      {
        question: "Do you provide hosting support?",
        answer:
          "Yes, we can guide or support with domain, hosting, deployment, and basic website setup.",
      },
      {
        question: "How can I discuss my project?",
        answer:
          "Submit your details or click WhatsApp. Our team will understand your requirements and share the next process.",
      },
    ],
  },

  "Staffing Services": {
    intro:
      "Good choice! Nitya CloudTech helps businesses connect with skilled candidates and supports hiring-related requirements.",
    faqs: [
      {
        question: "What are staffing services?",
        answer:
          "Staffing services help companies find suitable candidates for technical and non-technical roles based on their hiring requirements.",
      },
      {
        question: "Which roles do you support?",
        answer:
          "Roles may include software development, data, cloud, analytics, internships, entry-level roles, and other business requirements.",
      },
      {
        question: "Is it for companies only?",
        answer:
          "Mainly staffing services are for companies, but students can also connect for career opportunities and guidance.",
      },
      {
        question: "How can a company contact?",
        answer:
          "A company representative can submit details here or connect with the Nitya CloudTech team on WhatsApp.",
      },
    ],
  },
};
const helperMessages = [
  "Need any help? ",
  "Confused about course? ",
  "Ask me anything ",
];
const interests = Object.keys(chatbotData);

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedInterest, setSelectedInterest] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [leadSaved, setLeadSaved] = useState(false);
  const [userQuestion, setUserQuestion] = useState("");
  const [isAiThinking, setIsAiThinking] = useState(false);
 const [helperText, setHelperText] = useState(helperMessages[0]);
const [showHelper, setShowHelper] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const [messages, setMessages] = useState<Message[]>([
    {
      sender: "bot",
      text: "Hi! Welcome to Nitya CloudTech 👋 Please select what you are interested in.",
    },
  ]);

  const currentFAQs = selectedInterest
    ? chatbotData[selectedInterest]?.faqs || []
    : [];

  const showSuggestions =
    selectedInterest &&
    !userQuestion.trim() &&
    messages.length <= 4 &&
    !isAiThinking;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isAiThinking]);
 useEffect(() => {
  setHelperText(
    helperMessages[Math.floor(Math.random() * helperMessages.length)]
  );
}, []);
useEffect(() => {
  const showTimer = setTimeout(() => {
    setShowHelper(true);
  }, 2000);

  const hideTimer = setTimeout(() => {
    setShowHelper(false);
  }, 7000);

  return () => {
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
  };
}, []);

  const handleInterestClick = (interest: string) => {
    setSelectedInterest(interest);
    setLeadSaved(false);

    setMessages((prev) => [
      ...prev,
      { sender: "user", text: interest },
      { sender: "bot", text: chatbotData[interest].intro },
      {
        sender: "bot",
        text: "You can ask these common questions below, or type your own question.",
      },
    ]);
  };

  const handleFAQClick = (faq: FAQ) => {
    setMessages((prev) => [
      ...prev,
      { sender: "user", text: faq.question },
      { sender: "bot", text: faq.answer },
    ]);
  };

  const handleBack = () => {
    setSelectedInterest("");
    setLeadSaved(false);
    setUserQuestion("");
    setMessages([
      {
        sender: "bot",
        text: "Please select what you are interested in.",
      },
    ]);
  };

  const handleSubmit = async () => {
    if (!name.trim() || !phone.trim() || !selectedInterest) {
      setMessages((prev) => [
        ...prev,
        {
          sender: "bot",
          text: "Please enter your name, phone number, and select an interest.",
        },
      ]);
      return;
    }

    if (phone.replace(/\D/g, "").length < 10) {
      setMessages((prev) => [
        ...prev,
        {
          sender: "bot",
          text: "Please enter a valid phone number.",
        },
      ]);
      return;
    }

    try {
      setIsSubmitting(true);

      const res = await fetch("/api/chatbot-lead", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          phone,
          interest: selectedInterest,
          message: `Lead came from chatbot for ${selectedInterest}`,
        }),
      });

      const data = await res.json();

      if (!data.success) {
        throw new Error(data.message);
      }

      setLeadSaved(true);

      setMessages((prev) => [
        ...prev,
        { sender: "user", text: `Name: ${name}, Phone: ${phone}` },
        {
          sender: "bot",
          text: "Thank you! Your enquiry has been submitted successfully. Our counsellor will contact you soon.",
        },
      ]);
    } catch (error) {
      console.error(error);

      setMessages((prev) => [
        ...prev,
        {
          sender: "bot",
          text: "Sorry, something went wrong while submitting your enquiry. You can still contact us directly on WhatsApp.",
        },
      ]);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAskAI = async () => {
    if (!userQuestion.trim() || isAiThinking) return;

    const question = userQuestion.trim();
    setUserQuestion("");

    setMessages((prev) => [...prev, { sender: "user", text: question }]);

    try {
      setIsAiThinking(true);

      const res = await fetch("/api/chatbot-ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question,
          selectedInterest,
        }),
      });

      const data = await res.json();

      setMessages((prev) => [
        ...prev,
        {
          sender: "bot",
          text:
            data.answer ||
            data.message ||
            "Please connect with our counsellor on WhatsApp for more details.",
        },
      ]);
    } catch (error) {
      console.error(error);

      setMessages((prev) => [
        ...prev,
        {
          sender: "bot",
          text: "Sorry, I could not answer right now. Please contact us on WhatsApp.",
        },
      ]);
    } finally {
      setIsAiThinking(false);
    }
  };

  const whatsappMessage = encodeURIComponent(
    `Hi Nitya CloudTech, I am interested in ${
      selectedInterest || "your courses/services"
    }. My name is ${name || ""} and phone number is ${phone || ""}.`
  );

  const whatsappLink = `https://wa.me/918879994576?text=${whatsappMessage}`;

  return (
    <>
      <button
        onClick={() => {
  setIsOpen(true);
  setShowHelper(false);
}}
        className="fixed bottom-4 right-4 z-30 flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-[#202658] text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-[#161B42] sm:bottom-6 sm:right-6 sm:h-14 sm:w-14"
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
            className="fixed bottom-24 right-6 z-30 hidden max-w-[220px] rounded-2xl border border-[#E5E7EB] bg-white px-4 py-3 text-sm font-semibold text-[#202658] shadow-lg sm:block"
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
    className="fixed right-3 top-[88px] bottom-[88px] z-[9999] flex w-[calc(100vw-24px)] max-w-[430px] flex-col overflow-hidden rounded-2xl border-2 border-[#111111] bg-white text-[#111111] shadow-[8px_8px_0_#111111] sm:right-5"
  >
    {/* Header */}
    <div className="shrink-0 border-b-2 border-[#111111] bg-[#111111] px-5 py-4 text-white">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#111111] bg-[#7CFF00] text-[#111111]">
            <Bot size={21} />
          </div>
          <div>
          <h3 className="font-jakarta text-base font-bold">
            Nitya CloudTech Assistant
          </h3>
          <p className="text-xs text-white/75">
            Online support • Courses • Services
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
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-[#FAF8FF] px-4 py-5">
      {messages.map((message, index) => (
        <div
          key={index}
          className={`flex gap-2 ${
            message.sender === "user" ? "justify-end" : "justify-start"
          }`}
        >
          {message.sender === "bot" && (
            <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#111111] bg-[#F3ECFF] text-[#111111]">
              <Bot size={16} />
            </div>
          )}

          <div
            className={`max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
              message.sender === "user"
                ? "border border-[#111111] bg-[#7CFF00] font-medium text-[#111111]"
                : "border border-[#111111]/25 bg-white text-[#111111]"
            }`}
          >
            {message.text}
          </div>

          {message.sender === "user" && (
            <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#111111] bg-[#7CFF00] text-[#111111]">
              <User size={16} />
            </div>
          )}
        </div>
      ))}

      {isAiThinking && (
        <div className="flex justify-start gap-2">
          <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-blue-900 ring-1 ring-slate-200">
            <Bot size={16} />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-sm">
            typing...
          </div>
        </div>
      )}

      {!selectedInterest && (
        <div className="space-y-3 pt-2">
          {interests.map((interest) => (
            <button
              key={interest}
              onClick={() => handleInterestClick(interest)}
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left text-sm font-semibold text-slate-700 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-900"
            >
              {interest}
            </button>
          ))}
        </div>
      )}

      {selectedInterest && (
        <button
          onClick={handleBack}
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:border-blue-200 hover:text-blue-900"
        >
          <ArrowLeft size={14} />
          Change category
        </button>
      )}

      {showSuggestions && (
        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="mb-3 text-sm font-semibold text-slate-900">
            Ask about {selectedInterest}
          </p>

          <div className="space-y-2">
            {currentFAQs.map((faq) => (
              <button
              key={faq.question}
              onClick={() => handleFAQClick(faq)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-left text-sm text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-900"
              >
                {faq.question}
              </button>
            ))}
          </div>
        </div>
      )}

      {selectedInterest && !leadSaved && messages.length <= 4 && (
        <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-sm font-semibold text-slate-900">
            Want a callback? Submit your details
          </p>

          <input
            type="text"
            placeholder="Enter your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-950 outline-none placeholder:text-slate-400 focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-50"
          />

          <input
            type="tel"
            placeholder="Enter your phone number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-950 outline-none placeholder:text-slate-400 focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-50"
          />

          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="y2k-btn-accent flex w-full items-center justify-center gap-2 px-4 py-3 text-sm disabled:opacity-60"
          >
            <Send size={16} />
            {isSubmitting ? "Submitting..." : "Submit Enquiry"}
          </button>
        </div>
      )}

      <div ref={messagesEndRef} />
    </div>

    {/* Bottom Input */}
    <div className="shrink-0 border-t border-slate-200 bg-white p-4">
      <div className="mb-3 flex gap-2">
        <input
          type="text"
          value={userQuestion}
          onChange={(e) => setUserQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleAskAI();
          }}
          placeholder={
            selectedInterest
              ? "Type your question..."
              : "Select a category first..."
          }
          disabled={!selectedInterest || isAiThinking}
          className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-950 outline-none placeholder:text-slate-400 focus:border-blue-300 focus:bg-white disabled:opacity-60"
        />

        <button
          onClick={handleAskAI}
          disabled={!selectedInterest || isAiThinking}
          className="flex h-[48px] w-[58px] shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[#111111] bg-[#7CFF00] text-[#111111] transition hover:bg-[#6BE800] disabled:opacity-60"
          aria-label="Send message"
        >
          {isAiThinking ? "..." : <Send size={18} />}
        </button>
      </div>

      <a
        href={whatsappLink}
        target="_blank"
        rel="noopener noreferrer"
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-600"
      >
        <Send size={16} />
        Continue on WhatsApp
      </a>
    </div>
  </motion.div>
)}
      </AnimatePresence>
    </>
  );
}
