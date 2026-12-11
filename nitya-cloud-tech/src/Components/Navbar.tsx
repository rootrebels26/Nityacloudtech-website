"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronDown, ChevronUp, Menu, X } from "lucide-react";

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
    <header className="sticky top-0 z-40 w-full border-b-[1.5px] border-[#111111] bg-[#FAF8FF]/95 backdrop-blur-md">
      <nav className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Top-Left Editorial Brand Lockup */}
        <Link
          href="/"
          onClick={() => setOpen(false)}
          className="flex shrink-0 items-center gap-2.5"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border-[1.5px] border-[#111111] bg-white shadow-[2px_2px_0_#9B6BFF]">
            <img
              src="/images/nityacloudtech.webp"
              alt="Nitya CloudTech"
              className="h-7 w-7 object-contain"
            />
          </div>
          <span className="whitespace-nowrap font-jakarta text-base font-extrabold tracking-tight text-[#111111] xl:text-lg">
            Nitya CloudTech
          </span>
        </Link>

        {/* Desktop Navigation */}
        <div className="hidden items-center gap-0.5 lg:flex xl:gap-1">
          <Link
            href="/programs"
            className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider transition xl:px-3 xl:text-xs ${
              isActive("/programs")
                ? "border border-[#111111] bg-[#7CFF00] text-[#111111]"
                : "text-[#111111]/85 hover:bg-[#8AB8FE]/30 hover:text-[#111111]"
            }`}
          >
            Training
          </Link>

          {/* Consulting Dropdown (Hover + Click) */}
          <div
            className="relative shrink-0"
            onMouseEnter={() => setConsultingOpen(true)}
            onMouseLeave={() => setConsultingOpen(false)}
          >
            <button
              type="button"
              onClick={() => setConsultingOpen((prev) => !prev)}
              aria-expanded={consultingOpen}
              className={`inline-flex whitespace-nowrap items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider transition xl:px-3 xl:text-xs ${
                isActive("/consulting")
                  ? "border border-[#111111] bg-[#7CFF00] text-[#111111]"
                  : "text-[#111111]/85 hover:bg-[#8AB8FE]/30 hover:text-[#111111]"
              }`}
            >
              Consulting
              {consultingOpen ? (
                <ChevronUp className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 shrink-0" />
              )}
            </button>

            {consultingOpen && (
              <div className="absolute left-0 top-full z-50 w-60 pt-1.5">
                <div className="rounded-xl border-[1.5px] border-[#111111] bg-[#FAF8FF] p-1.5 shadow-[4px_4px_0_#59FF00]">
                  {consultingLinks.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setConsultingOpen(false)}
                      className={`block rounded-lg px-3 py-2 text-xs font-bold uppercase tracking-wider transition ${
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
            className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider transition xl:px-3 xl:text-xs ${
              isActive("/hire-talent")
                ? "border border-[#111111] bg-[#7CFF00] text-[#111111]"
                : "text-[#111111]/85 hover:bg-[#8AB8FE]/30 hover:text-[#111111]"
            }`}
          >
            Hire Talent
          </Link>

          <Link
            href="/proof"
            className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider transition xl:px-3 xl:text-xs ${
              isActive("/proof")
                ? "border border-[#111111] bg-[#7CFF00] text-[#111111]"
                : "text-[#111111]/85 hover:bg-[#8AB8FE]/30 hover:text-[#111111]"
            }`}
          >
            Success Stories
          </Link>

          <Link
            href="/about"
            className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider transition xl:px-3 xl:text-xs ${
              isActive("/about")
                ? "border border-[#111111] bg-[#7CFF00] text-[#111111]"
                : "text-[#111111]/85 hover:bg-[#8AB8FE]/30 hover:text-[#111111]"
            }`}
          >
            About
          </Link>

          <Link
            href="/contact"
            className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider transition xl:px-3 xl:text-xs ${
              isActive("/contact")
                ? "border border-[#111111] bg-[#7CFF00] text-[#111111]"
                : "text-[#111111]/85 hover:bg-[#8AB8FE]/30 hover:text-[#111111]"
            }`}
          >
            Contact
          </Link>
        </div>

        {/* Right Controls: Sign In (secondary), Register (compact lime), Book Consultation CTA + Mobile Menu */}
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/login"
            onClick={() => setOpen(false)}
            className="hidden whitespace-nowrap rounded-lg border-[1.5px] border-[#111111] bg-white px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#111111] transition hover:bg-[#F3ECFF] md:inline-flex xl:text-xs"
          >
            Sign In
          </Link>
          <Link
            href="/signup"
            onClick={() => setOpen(false)}
            className="hidden whitespace-nowrap rounded-lg border-[1.5px] border-[#111111] bg-[#7CFF00] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#111111] shadow-[2px_2px_0_#111111] transition hover:-translate-y-0.5 md:inline-flex xl:text-xs"
          >
            Register
          </Link>
          <Link
            href="/contact?type=consulting"
            onClick={() => setOpen(false)}
            className="hidden whitespace-nowrap rounded-lg border-[1.5px] border-[#111111] bg-[#111111] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#FAF8FF] shadow-[3px_3px_0_#9B6BFF] transition hover:-translate-y-0.5 hover:bg-[#9B6BFF] hover:text-white sm:inline-flex xl:text-xs"
          >
            Book Consultation
          </Link>

          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#111111] bg-[#111111] text-white transition hover:scale-105 hover:bg-[#9B6BFF] lg:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {/* Collage Menu Drawer (Mobile & Desktop) */}
      {open && (
        <div className="max-h-[calc(100vh-76px)] overflow-y-auto border-t-[1.5px] border-[#111111] bg-[#FAF8FF] px-4 py-5 shadow-[0_16px_40px_rgba(17,17,17,0.18)] sm:px-8">
          {/* Mobile-Only Quick Auth & Conversion Bar */}
          <div className="mb-5 flex flex-col gap-2.5 border-b border-dashed border-[#111111]/30 pb-4 md:hidden">
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="flex min-h-[44px] items-center justify-center border-[1.5px] border-[#111111] bg-white px-3 py-2 text-xs font-bold uppercase tracking-wider text-[#111111]"
              >
                Sign In
              </Link>
              <Link
                href="/signup"
                onClick={() => setOpen(false)}
                className="flex min-h-[44px] items-center justify-center border-[1.5px] border-[#111111] bg-[#7CFF00] px-3 py-2 text-xs font-bold uppercase tracking-wider text-[#111111] shadow-[2px_2px_0_#111111]"
              >
                Register
              </Link>
            </div>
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
              className="y2k-btn-secondary w-full justify-center px-4 py-2.5 text-xs uppercase tracking-wider"
            >
              Book Consultation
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
                {"// CONSULTING & PORTALS"}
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
                  <Link
                    href="/login"
                    onClick={() => setOpen(false)}
                    className="flex min-h-[44px] items-center px-3 text-sm font-bold text-[#111111] transition hover:bg-[#8AB8FE]/25"
                  >
                    Sign In (Student / Teacher / Admin)
                  </Link>
                </li>
                <li>
                  <Link
                    href="/signup"
                    onClick={() => setOpen(false)}
                    className="flex min-h-[44px] items-center px-3 text-sm font-bold text-[#111111] transition hover:bg-[#7CFF00]/40"
                  >
                    Register Student Account
                  </Link>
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
