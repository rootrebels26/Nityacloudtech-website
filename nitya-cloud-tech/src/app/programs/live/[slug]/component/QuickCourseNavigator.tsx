"use client";

import { BookOpen, Briefcase, CreditCard, HelpCircle, Layers3 } from "lucide-react";

const navItems = [
  {
    label: "Overview",
    id: "overview",
    icon: BookOpen,
  },
  {
    label: "Curriculum",
    id: "curriculum",
    icon: Layers3,
  },
  {
    label: "Career",
    id: "career",
    icon: Briefcase,
  },
  {
    label: "Pricing",
    id: "pricing",
    icon: CreditCard,
  },
  {
    label: "FAQs",
    id: "faqs",
    icon: HelpCircle,
  },
];

export default function QuickCourseNavigator() {
  const scrollToSection = (id: string) => {
    const section = document.getElementById(id);
    section?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  return (
  <section className="sticky top-0 z-[80] border-y border-slate-200 bg-white/85 px-4 py-3 shadow-sm backdrop-blur-xl sm:px-6 lg:px-10">
    <div className="mx-auto grid max-w-7xl grid-cols-3 gap-2 sm:flex sm:gap-3 sm:overflow-x-auto">
      {navItems.map((item) => {
        const Icon = item.icon;

        return (
          <button
            key={item.id}
            onClick={() => scrollToSection(item.id)}
            className="flex items-center justify-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 sm:shrink-0 sm:gap-2 sm:px-4 sm:text-sm"
          >
            <Icon size={14} className="sm:h-4 sm:w-4" />
            {item.label}
          </button>
        );
      })}
    </div>
  </section>
);
}