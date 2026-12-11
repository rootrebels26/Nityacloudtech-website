"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronDown, ChevronUp, ExternalLink, Menu, X } from "lucide-react";

const AI_INTERVIEW_URL = "https://ai-interview-feature.vercel.app/";

const coreNavLinks = [
  { label: "Training", href: "/programs" },
  { label: "Hire Talent", href: "/hire-talent" },
  { label: "Success Stories", href: "/proof" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

const learningServiceLinks = [
  { label: "Live & Recorded Programs", href: "/programs" },
  { label: "Workshops", href: "/workshops" },
  { label: "Recorded Courses", href: "/recorded" },
  { label: "Services", href: "/services" },
  { label: "Careers & Internships", href: "/careers" },
];

const consultingLinks = [
  { label: "Consulting Overview", href: "/consulting" },
  { label: "Website Development", href: "/consulting/website-development" },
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
    <header className="sticky top-0 z-40 border-b-[1.5px] border-[#111111] bg-[#FAF8FF]/90 backdrop-blur-md">
      <nav className="flex items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        {/* Top-Left Editorial Brand Lockup */}
        <Link
          href="/"
          onClick={() => setOpen(false)}
          className="flex items-center gap-3"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden border-[1.5px] border-[#111111] bg-white shadow-[2px_2px_0_#9B6BFF]">
            <img
              src="/images/nityacloudtech.webp"
              alt="Nitya CloudTech"
              className="h-7 w-7 object-contain"
            />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-jakarta text-lg font-extrabold tracking-tight text-[#111111] sm:text-xl">
              Nitya CloudTech
            </span>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <div className="hidden items-center gap-1 lg:flex">
          <Link
            href="/programs"
            className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition ${
              isActive("/programs")
                ? "border border-[#111111] bg-[#7CFF00] text-[#111111]"
                : "text-[#111111]/80 hover:bg-[#8AB8FE]/30 hover:text-[#111111]"
            }`}
          >
            Training
          </Link>

          {/* Consulting Dropdown (Hover + Click) */}
          <div
            className="relative"
            onMouseEnter={() => setConsultingOpen(true)}
            onMouseLeave={() => setConsultingOpen(false)}
          >
            <button
              type="button"
              onClick={() => setConsultingOpen((prev) => !prev)}
              aria-expanded={consultingOpen}
              className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition ${
                isActive("/consulting")
                  ? "border border-[#111111] bg-[#7CFF00] text-[#111111]"
                  : "text-[#111111]/80 hover:bg-[#8AB8FE]/30 hover:text-[#111111]"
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
              <div className="absolute left-0 top-full z-50 w-60 pt-1.5">
                <div className="border-[1.5px] border-[#111111] bg-[#FAF8FF] p-1.5 shadow-[4px_4px_0_#59FF00]">
                  {consultingLinks.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setConsultingOpen(false)}
                      className={`block px-3 py-2 text-xs font-bold uppercase tracking-wider transition ${
                        pathname === item.href
                          ? "border border-[#111111] bg-[#7CFF00] text-[#111111]"
                          : "text-[#111111] hover:bg-[#8AB8FE]/30"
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
            className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition ${
              isActive("/hire-talent")
                ? "border border-[#111111] bg-[#7CFF00] text-[#111111]"
                : "text-[#111111]/80 hover:bg-[#8AB8FE]/30 hover:text-[#111111]"
            }`}
          >
            Hire Talent
          </Link>

          <Link
            href="/proof"
            className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition ${
              isActive("/proof")
                ? "border border-[#111111] bg-[#7CFF00] text-[#111111]"
                : "text-[#111111]/80 hover:bg-[#8AB8FE]/30 hover:text-[#111111]"
            }`}
          >
            Success Stories
          </Link>

          <Link
            href="/about"
            className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition ${
              isActive("/about")
                ? "border border-[#111111] bg-[#7CFF00] text-[#111111]"
                : "text-[#111111]/80 hover:bg-[#8AB8FE]/30 hover:text-[#111111]"
            }`}
          >
            About
          </Link>

          <Link
            href="/contact"
            className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition ${
              isActive("/contact")
                ? "border border-[#111111] bg-[#7CFF00] text-[#111111]"
                : "text-[#111111]/80 hover:bg-[#8AB8FE]/30 hover:text-[#111111]"
            }`}
          >
            Contact
          </Link>

          <a
            href={AI_INTERVIEW_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-[#111111]/80 transition hover:bg-[#C9B3FF]/40 hover:text-[#111111]"
          >
            AI Interview
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        {/* Right Controls: Book Consultation CTA + 44px Circle Menu Button */}
        <div className="flex items-center gap-3">
          <Link
            href="/contact?type=consulting"
            onClick={() => setOpen(false)}
            className="hidden border-[1.5px] border-[#111111] bg-[#7CFF00] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#111111] shadow-[3px_3px_0_#111111] transition hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[4px_4px_0_#111111] sm:inline-flex"
          >
            Book Consultation
          </Link>

          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            className="flex h-[44px] w-[44px] items-center justify-center rounded-full bg-[#111111] text-white transition hover:scale-105 hover:bg-[#9B6BFF]"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {/* Collage Menu Drawer (Mobile & Desktop) */}
      {open && (
        <div className="max-h-[calc(100vh-76px)] overflow-y-auto border-t-[1.5px] border-[#111111] bg-[#FAF8FF] px-4 py-5 shadow-[0_16px_40px_rgba(17,17,17,0.18)] sm:px-8">
          {/* Mobile-Only Quick Conversion Bar */}
          <div className="mb-5 flex flex-col gap-2.5 border-b border-dashed border-[#111111]/30 pb-4 sm:hidden">
            <Link
              href="/programs/live"
              onClick={() => setOpen(false)}
              className="y2k-btn-primary w-full justify-center px-4 py-2.5 text-xs uppercase tracking-wider"
            >
              Explore Live Programs
            </Link>
            <Link
              href="/contact?type=consulting"
              onClick={() => setOpen(false)}
              className="y2k-btn-accent w-full justify-center px-4 py-2.5 text-xs uppercase tracking-wider"
            >
              Book Free Consultation
            </Link>
          </div>

          {/* 3-Column Directory */}
          <div className="grid gap-6 md:grid-cols-3">
            {/* Column 1 */}
            <div>
              <p className="font-y2k-mono mb-3 inline-block border border-[#111111] bg-[#7CFF00] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                {"// CORE NAVIGATION"}
              </p>
              <ul className="space-y-1.5">
                {coreNavLinks.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={`flex min-h-[44px] items-center px-3 text-sm font-bold transition ${
                        isActive(item.href)
                          ? "border border-[#111111] bg-[#7CFF00] text-[#111111]"
                          : "text-[#111111] hover:bg-[#8AB8FE]/25"
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Column 2 */}
            <div>
              <p className="font-y2k-mono mb-3 inline-block border border-[#111111] bg-[#8AB8FE] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                {"// LEARNING & SERVICES"}
              </p>
              <ul className="space-y-1.5">
                {learningServiceLinks.map((item) => (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={`flex min-h-[44px] items-center px-3 text-sm font-bold transition ${
                        isActive(item.href)
                          ? "border border-[#111111] bg-[#7CFF00] text-[#111111]"
                          : "text-[#111111] hover:bg-[#8AB8FE]/25"
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Column 3 */}
            <div>
              <p className="font-y2k-mono mb-3 inline-block border border-[#111111] bg-[#C9B3FF] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                {"// CONSULTING & TOOLS"}
              </p>
              <ul className="space-y-1.5">
                {consultingLinks.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={`flex min-h-[44px] items-center px-3 text-sm font-bold transition ${
                        pathname === item.href
                          ? "border border-[#111111] bg-[#7CFF00] text-[#111111]"
                          : "text-[#111111] hover:bg-[#8AB8FE]/25"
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
                    className="flex min-h-[44px] items-center justify-between px-3 text-sm font-bold text-[#111111] transition hover:bg-[#C9B3FF]/40"
                  >
                    <span>AI Interview Coach</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </li>
              </ul>

              <Link
                href="/contact?type=consulting"
                onClick={() => setOpen(false)}
                className="y2k-btn-primary mt-4 hidden w-full justify-center px-4 py-2.5 text-xs uppercase tracking-wider sm:flex"
              >
                Book Consultation
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
