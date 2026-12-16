"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ChevronUp, LayoutDashboard, LogOut, Menu, X } from "lucide-react";

type SessionUser = {
  email: string;
  role: string;
};

function dashboardRouteForRole(role: string): string {
  if (role === "SUPER_ADMIN" || role === "ADMIN") return "/admin/dashboard";
  if (role === "INSTRUCTOR") return "/instructor/dashboard";
  return "/dashboard";
}

const programCourseLinks = [
  { label: "All Courses", desc: "Browse all live, recorded & workshop programs", href: "/courses" },
];

const programProductLinks = [
  { label: "AI Interview Kit", desc: "AI Interview, Resume & Combo plans", href: "/ai-interview-kit" },
];

const consultingLinks = [
  { label: "Consulting Overview", href: "/consulting" },
  { label: "Website Development", href: "/consulting/website-development" },
];

const mobileLinks = [
  { label: "All Courses", href: "/courses" },
  { label: "AI Interview Kit", href: "/ai-interview-kit" },
  { label: "Consulting Overview", href: "/consulting" },
  { label: "Website Development", href: "/consulting/website-development" },
  { label: "Hire Talent", href: "/hire-talent" },
  { label: "Career Outcomes", href: "/proof" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [programsOpen, setProgramsOpen] = useState(false);
  const [consultingOpen, setConsultingOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/session", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { success?: boolean; user?: SessionUser } | null) => {
        if (!active) return;
        setSessionUser(json?.success && json.user ? json.user : null);
      })
      .catch(() => {
        if (active) setSessionUser(null);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  const handleSignOut = async () => {
    setUserMenuOpen(false);
    setOpen(false);
    await fetch("/api/session", { method: "DELETE" }).catch(() => {});
    setSessionUser(null);
    router.push("/");
    router.refresh();
  };

  const dashboardHref = sessionUser ? dashboardRouteForRole(sessionUser.role) : "/dashboard";
  const userName = sessionUser ? sessionUser.email.split("@")[0] : "";
  const userInitial = userName ? userName[0].toUpperCase() : "U";

  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        setScrolled(window.scrollY > 8);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname?.startsWith(href) ?? false;
  };

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-[background-color,box-shadow,border-color] duration-300 ${
        scrolled
          ? "border-[#E5E7EB] bg-white shadow-[0_10px_30px_-18px_rgba(32,38,88,0.35)]"
          : "border-transparent bg-white/85 backdrop-blur-md"
      }`}
    >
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
          {/* Programs 2-Section Dropdown */}
          <div
            className="relative"
            onMouseEnter={() => setProgramsOpen(true)}
            onMouseLeave={() => setProgramsOpen(false)}
          >
            <button
              type="button"
              onClick={(e) => {
                if (e.detail === 0) {
                  setProgramsOpen((prev) => !prev);
                } else {
                  setProgramsOpen((prev) => !prev);
                }
              }}
              aria-expanded={programsOpen}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition ${
                isActive("/programs") || isActive("/courses") || isActive("/ai-interview-kit")
                  ? "bg-[#EEF2FF] font-semibold text-[#4361EE]"
                  : "text-[#1F2937] hover:bg-[#F8FAFC] hover:text-[#202658]"
              }`}
            >
              Programs
              {programsOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            <AnimatePresence>
              {programsOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute left-0 top-full z-50 w-[520px] pt-1.5"
                >
                  <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-3 shadow-xl">
                    <div>
                      <p className="px-2.5 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                        Our Courses
                      </p>
                      <div className="space-y-1">
                        {programCourseLinks.map((item) => (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setProgramsOpen(false)}
                            className={`block rounded-xl px-2.5 py-2 transition ${
                              pathname === item.href
                                ? "bg-[#EEF2FF] text-[#4361EE]"
                                : "text-[#1F2937] hover:bg-[#F8FAFC]"
                            }`}
                          >
                            <div className="text-sm font-semibold leading-tight">{item.label}</div>
                            <div className="mt-0.5 text-[11px] text-[#64748B]">{item.desc}</div>
                          </Link>
                        ))}
                      </div>
                    </div>

                    <div className="border-l border-[#F1F5F9] pl-3">
                      <p className="px-2.5 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                        AI Interview Kit
                      </p>
                      <div className="space-y-1">
                        {programProductLinks.map((item) => (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setProgramsOpen(false)}
                            className={`block rounded-xl px-2.5 py-2 transition ${
                              pathname === item.href
                                ? "bg-[#EEF2FF] text-[#4361EE]"
                                : "text-[#1F2937] hover:bg-[#F8FAFC]"
                            }`}
                          >
                            <div className="text-sm font-semibold leading-tight">{item.label}</div>
                            <div className="mt-0.5 text-[11px] text-[#64748B]">{item.desc}</div>
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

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

            <AnimatePresence>
            {consultingOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.98 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="absolute left-0 top-full z-50 w-56 pt-1.5"
              >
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
              </motion.div>
            )}
            </AnimatePresence>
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
        </div>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/contact?type=consulting"
            onClick={() => setOpen(false)}
            className="hidden whitespace-nowrap rounded-[6px] bg-[#EEF2FF] px-3.5 py-2 text-sm font-semibold text-[#4361EE] transition hover:bg-[#E0E7FF] sm:inline-flex"
          >
            Book Consultation
          </Link>

          {sessionUser ? (
            <>
              <Link
                href={dashboardHref}
                onClick={() => setOpen(false)}
                className="hidden whitespace-nowrap items-center gap-1.5 rounded-[6px] bg-[#202658] px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-[#161B42] sm:inline-flex"
              >
                <LayoutDashboard className="h-4 w-4" />
                My Dashboard
              </Link>

              <div className="relative hidden sm:block">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                  aria-expanded={userMenuOpen}
                  aria-label="Account menu"
                  className="flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white py-1 pl-1 pr-2.5 text-xs font-semibold text-[#202658] transition hover:border-[#4361EE]"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#4361EE] text-xs font-bold text-white">
                    {userInitial}
                  </span>
                  <span className="max-w-[110px] truncate">{userName}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
                </button>

                {userMenuOpen ? (
                  <div className="absolute right-0 top-11 z-50 w-56 rounded-xl border border-[#E5E7EB] bg-white p-1.5 shadow-lg">
                    <div className="border-b border-[#F1F5F9] px-3 py-2">
                      <p className="truncate text-xs font-semibold text-[#111827]">
                        {sessionUser.email}
                      </p>
                      <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#4361EE]">
                        {sessionUser.role}
                      </p>
                    </div>
                    <Link
                      href={dashboardHref}
                      onClick={() => setUserMenuOpen(false)}
                      className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#111827] hover:bg-[#EEF2FF] hover:text-[#4361EE]"
                    >
                      <LayoutDashboard className="h-3.5 w-3.5" />
                      My Dashboard
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign out
                    </button>
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <>
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="hidden whitespace-nowrap rounded-[6px] border border-[#202658] px-3.5 py-2 text-sm font-semibold text-[#202658] transition hover:bg-[#202658] hover:text-white sm:inline-flex"
              >
                Sign In
              </Link>

              <Link
                href="/signup"
                onClick={() => setOpen(false)}
                className="hidden whitespace-nowrap rounded-[6px] bg-[#202658] px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-[#161B42] sm:inline-flex"
              >
                Register
              </Link>
            </>
          )}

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
      <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="max-h-[calc(100vh-70px)] overflow-y-auto border-t border-[#E5E7EB] bg-white px-4 py-5 shadow-lg lg:hidden"
        >
          <div className="mb-4 flex flex-col gap-2.5 border-b border-[#E5E7EB] pb-4">
            <Link
              href="/programs/live"
              onClick={() => setOpen(false)}
              className="y2k-btn-primary w-full justify-center"
            >
              Explore Live Programs
            </Link>
            {sessionUser ? (
              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  href={dashboardHref}
                  onClick={() => setOpen(false)}
                  className="y2k-btn-primary justify-center text-xs"
                >
                  My Dashboard
                </Link>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="y2k-btn-secondary justify-center text-xs"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="y2k-btn-secondary justify-center text-xs"
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setOpen(false)}
                  className="y2k-btn-primary justify-center text-xs"
                >
                  Register
                </Link>
              </div>
            )}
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
          </ul>
        </motion.div>
      )}
      </AnimatePresence>
    </header>
  );
}
