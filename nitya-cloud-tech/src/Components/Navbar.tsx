"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronDown, ChevronUp, ExternalLink, Menu, X } from "lucide-react";

const AI_INTERVIEW_URL = "https://ai-interview-feature.vercel.app/";

const consultingLinks = [
  { label: "Consulting Overview", href: "/consulting" },
  { label: "Website Development", href: "/consulting/website-development" },
];

const mobileLinks = [
  { label: "Programs", href: "/programs" },
  { label: "Workshops", href: "/workshops" },
  { label: "Recorded Courses", href: "/recorded" },
  { label: "Consulting Overview", href: "/consulting" },
  { label: "Website Development", href: "/consulting/website-development" },
  { label: "Hire Talent", href: "/hire-talent" },
  { label: "Career Outcomes", href: "/proof" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export default function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [consultingOpen, setConsultingOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname?.startsWith(href) ?? false;
  };

  return (
    <header className="sticky top-0 z-40 bg-white shadow-[0_2px_6px_0_rgba(132,132,132,0.15)]">
      <nav className="mx-auto flex h-[70px] max-w-[1240px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand Lockup */}
        <Link
          href="/"
          onClick={() => setOpen(false)}
          className="flex shrink-0 items-center gap-2.5"
        >
          <img
            src="/images/nityacloudtech.webp"
            alt="Nitya CloudTech"
            className="h-9 w-9 rounded-lg object-contain"
          />
          <span className="whitespace-nowrap text-lg font-bold tracking-tight text-[#202658] sm:text-xl">
            Nitya CloudTech
          </span>
        </Link>

        {/* Desktop Single-Row Navigation */}
        <div className="hidden items-center gap-1 lg:flex">
          <Link
            href="/programs"
            className={`whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition ${
              isActive("/programs")
                ? "bg-[#EEF2FF] font-semibold text-[#4361EE]"
                : "text-[#1F2937] hover:bg-[#F8FAFC] hover:text-[#202658]"
            }`}
          >
            Programs
          </Link>

          {/* Consulting Dropdown */}
          <div
            className="relative"
            onMouseEnter={() => setConsultingOpen(true)}
            onMouseLeave={() => setConsultingOpen(false)}
          >
            <button
              type="button"
              onClick={(e) => {
                if (e.detail === 0) {
                  setConsultingOpen((prev) => !prev);
                } else {
                  setConsultingOpen(true);
                }
              }}
              aria-expanded={consultingOpen}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition ${
                isActive("/consulting")
                  ? "bg-[#EEF2FF] font-semibold text-[#4361EE]"
                  : "text-[#1F2937] hover:bg-[#F8FAFC] hover:text-[#202658]"
              }`}
            >
              Consulting
              {consultingOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            {consultingOpen && (
              <div className="absolute left-0 top-full z-50 w-56 pt-1.5">
                <div className="rounded-xl border border-[#E5E7EB] bg-white p-1.5 shadow-lg">
                  {consultingLinks.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setConsultingOpen(false)}
                      className={`block rounded-lg px-3 py-2 text-sm font-medium transition ${
                        pathname === item.href
                          ? "bg-[#EEF2FF] font-semibold text-[#4361EE]"
                          : "text-[#1F2937] hover:bg-[#F8FAFC]"
                      }`}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          <Link
            href="/hire-talent"
            className={`whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition ${
              isActive("/hire-talent")
                ? "bg-[#EEF2FF] font-semibold text-[#4361EE]"
                : "text-[#1F2937] hover:bg-[#F8FAFC] hover:text-[#202658]"
            }`}
          >
            Hire Talent
          </Link>

          <Link
            href="/proof"
            className={`whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition ${
              isActive("/proof")
                ? "bg-[#EEF2FF] font-semibold text-[#4361EE]"
                : "text-[#1F2937] hover:bg-[#F8FAFC] hover:text-[#202658]"
            }`}
          >
            Outcomes
          </Link>

          <Link
            href="/about"
            className={`whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition ${
              isActive("/about")
                ? "bg-[#EEF2FF] font-semibold text-[#4361EE]"
                : "text-[#1F2937] hover:bg-[#F8FAFC] hover:text-[#202658]"
            }`}
          >
            About
          </Link>

          <Link
            href="/contact"
            className={`whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition ${
              isActive("/contact")
                ? "bg-[#EEF2FF] font-semibold text-[#4361EE]"
                : "text-[#1F2937] hover:bg-[#F8FAFC] hover:text-[#202658]"
            }`}
          >
            Contact
          </Link>

          <a
            href={AI_INTERVIEW_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-[#1F2937] transition hover:bg-[#EEF2FF] hover:text-[#4361EE]"
          >
            AI Interview
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-2.5">
          <Link
            href="/contact?type=consulting"
            onClick={() => setOpen(false)}
            className="hidden whitespace-nowrap rounded-[6px] bg-[#EEF2FF] px-4 py-2 text-sm font-semibold text-[#4361EE] transition hover:bg-[#E0E7FF] sm:inline-flex"
          >
            Book Consultation
          </Link>

          <Link
            href="/login"
            onClick={() => setOpen(false)}
            className="hidden whitespace-nowrap rounded-[6px] border border-[#202658] px-4 py-2 text-sm font-semibold text-[#202658] transition hover:bg-[#202658] hover:text-white sm:inline-flex"
          >
            Log-in
          </Link>

          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#202658] transition hover:bg-[#F8FAFC] lg:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {open && (
        <div className="max-h-[calc(100vh-70px)] overflow-y-auto border-t border-[#E5E7EB] bg-white px-4 py-5 shadow-lg lg:hidden">
          <div className="mb-4 flex flex-col gap-2.5 border-b border-[#E5E7EB] pb-4">
            <Link
              href="/programs/live"
              onClick={() => setOpen(false)}
              className="y2k-btn-primary w-full justify-center"
            >
              Explore Live Programs
            </Link>
            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href="/contact?type=consulting"
                onClick={() => setOpen(false)}
                className="y2k-btn-accent justify-center text-xs"
              >
                Book Consultation
              </Link>
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="y2k-btn-secondary justify-center text-xs"
              >
                Log-in
              </Link>
            </div>
          </div>

          <ul className="space-y-1">
            {mobileLinks.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={`flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium transition ${
                    isActive(item.href)
                      ? "bg-[#EEF2FF] font-semibold text-[#4361EE]"
                      : "text-[#1F2937] hover:bg-[#F8FAFC]"
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <a
                href={AI_INTERVIEW_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className="flex min-h-[44px] items-center justify-between rounded-lg px-3 text-sm font-medium text-[#1F2937] hover:bg-[#EEF2FF]"
              >
                <span>AI Interview Coach</span>
                <ExternalLink className="h-4 w-4" />
              </a>
            </li>
          </ul>
        </div>
      )}
    </header>
  );
}
