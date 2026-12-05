"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Menu, X } from "lucide-react";

import { ThemeToggle } from "@/Components/theme/theme-toggle";

const primary = [
  { label: "Home", href: "/" },
  { label: "Training Programs", href: "/courses" },
];

const secondary = [
  { label: "Hire Talent", href: "/hire-talent" },
  { label: "Success Stories", href: "/proof" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

/* Only routes the company actually delivers. */
const consultingLinks = [
  { label: "Consulting Overview", href: "/consulting" },
  { label: "IT & Cloud Consulting", href: "/services" },
  { label: "Website Development", href: "/consulting/website-development" },
];

const linkBase = "rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors";
const linkIdle =
  "text-slate-600 hover:bg-slate-100 hover:text-blue-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white";
const linkActive = "text-blue-700 dark:text-blue-300";

export default function Navbar() {
  const pathname = usePathname();
  const [mobileOpenPath, setMobileOpenPath] = useState<string | null>(null);
  const [consultingOpenPath, setConsultingOpenPath] = useState<string | null>(null);
  const mobileOpen = mobileOpenPath === pathname;
  const consultingOpen = consultingOpenPath === pathname;
  const setMobileOpen = (next: boolean | ((v: boolean) => boolean)) => {
    const val = typeof next === "function" ? next(mobileOpen) : next;
    setMobileOpenPath(val ? pathname : null);
  };
  const setConsultingOpen = (next: boolean | ((v: boolean) => boolean)) => {
    const val = typeof next === "function" ? next(consultingOpen) : next;
    setConsultingOpenPath(val ? pathname : null);
  };
  const consultingRef = useRef<HTMLDivElement | null>(null);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  useEffect(() => {
    if (!consultingOpen) return;
    const onClick = (event: MouseEvent) => {
      if (consultingRef.current && !consultingRef.current.contains(event.target as Node)) {
        setConsultingOpenPath(null);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setConsultingOpenPath(null);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [consultingOpen]);

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-[#f5f9ff]/95 backdrop-blur dark:border-slate-800 dark:bg-[#0b1220]/95">
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5" onClick={() => setMobileOpen(false)}>
          <span className="relative h-9 w-9 overflow-hidden rounded-lg">
            <Image
              src="/images/nityacloudtech.webp"
              alt="Nitya CloudTech"
              fill
              sizes="36px"
              className="object-contain"
              priority
            />
          </span>
          <span className="leading-tight">
            <span className="block text-[15px] font-bold tracking-[-0.01em] text-slate-900 dark:text-white">
              Nitya CloudTech
            </span>
            <span className="hidden text-[11px] font-medium text-slate-500 dark:text-slate-400 sm:block">
              Dream • Achieve • Succeed
            </span>
          </span>
        </Link>

        {/* Home · Training Programs · Consulting ▼ · Hire Talent · … */}
        <div className="ml-4 hidden items-center gap-0.5 xl:flex">
          {primary.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(link.href) ? "page" : undefined}
              className={`${linkBase} ${isActive(link.href) ? linkActive : linkIdle}`}
            >
              {link.label}
            </Link>
          ))}

          <div ref={consultingRef} className="relative">
            <button
              type="button"
              onClick={() => setConsultingOpen((value) => !value)}
              aria-expanded={consultingOpen}
              aria-haspopup="menu"
              className={`${linkBase} flex items-center gap-1 ${
                isActive("/consulting") || isActive("/services") ? linkActive : linkIdle
              }`}
            >
              Consulting
              <ChevronDown
                size={14}
                aria-hidden="true"
                className={`transition-transform ${consultingOpen ? "rotate-180" : ""}`}
              />
            </button>

            {consultingOpen ? (
              <div
                role="menu"
                aria-label="Consulting"
                className="ui-rise absolute left-0 top-full mt-2 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900"
              >
                {consultingLinks.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    role="menuitem"
                    className={`block rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                      isActive(item.href)
                        ? "bg-blue-50 text-blue-700 dark:bg-slate-800 dark:text-blue-300"
                        : "text-slate-700 hover:bg-slate-100 hover:text-blue-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                    }`}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>

          {secondary.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(link.href) ? "page" : undefined}
              className={`${linkBase} ${isActive(link.href) ? linkActive : linkIdle}`}
            >
              {link.label}
            </Link>
          ))}
        </div>

        {/* Account actions */}
        <div className="ml-auto flex items-center gap-1.5">
          <ThemeToggle className="h-9 w-9" />
          <Link
            href="/login"
            className="hidden rounded-lg px-3 py-2 text-[13px] font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-blue-700 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white sm:block"
          >
            Login
          </Link>
          <Link
            href="/signup"
            className="hidden rounded-lg bg-blue-700 px-4 py-2 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-blue-600 sm:block"
          >
            Register
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((value) => !value)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 xl:hidden"
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </nav>

      {/* Mobile / tablet drawer */}
      {mobileOpen ? (
        <div className="border-t border-slate-200 bg-white px-4 pb-4 pt-3 dark:border-slate-800 dark:bg-[#0b1220] xl:hidden">
          <div className="mx-auto max-w-7xl space-y-1">
            {[...primary, ...secondary].slice(0, 2).map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`block rounded-lg px-3 py-2.5 text-sm font-medium ${
                  isActive(link.href)
                    ? "bg-blue-50 text-blue-700 dark:bg-slate-800 dark:text-blue-300"
                    : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                }`}
              >
                {link.label}
              </Link>
            ))}

            <details className="rounded-lg">
              <summary className="cursor-pointer list-none rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 marker:hidden hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800">
                Consulting
              </summary>
              <div className="mt-1 space-y-1 border-l border-slate-200 pl-3 dark:border-slate-700">
                {consultingLinks.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="block rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </details>

            {secondary.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`block rounded-lg px-3 py-2.5 text-sm font-medium ${
                  isActive(link.href)
                    ? "bg-blue-50 text-blue-700 dark:bg-slate-800 dark:text-blue-300"
                    : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                }`}
              >
                {link.label}
              </Link>
            ))}

            <div className="grid grid-cols-2 gap-2 pt-2">
              <Link
                href="/login"
                className="rounded-lg border border-slate-200 px-4 py-2.5 text-center text-sm font-semibold text-slate-800 dark:border-slate-700 dark:text-slate-100"
              >
                Login
              </Link>
              <Link
                href="/signup"
                className="rounded-lg bg-blue-700 px-4 py-2.5 text-center text-sm font-semibold text-white"
              >
                Register
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}

