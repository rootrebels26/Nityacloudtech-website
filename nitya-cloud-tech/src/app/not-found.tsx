import Link from "next/link";
import { ArrowRight, GraduationCap, Headphones, Home, Layers } from "lucide-react";

import Footer from "@/Components/Footer";
import SkeletonImage from "@/Components/SkeletonImage";

const links = [
  {
    label: "Home",
    href: "/",
    hint: "Start again from the homepage",
    icon: Home,
  },
  {
    label: "Training Programs",
    href: "/programs",
    hint: "Browse every published program",
    icon: GraduationCap,
  },
  {
    label: "Consulting",
    href: "/consulting",
    hint: "Data, cloud, AI and delivery",
    icon: Layers,
  },
  {
    label: "Contact",
    href: "/contact",
    hint: "Talk to the team",
    icon: Headphones,
  },
];

export default function NotFound() {
  return (
    <div>
      <section className="relative overflow-hidden bg-gradient-to-b from-white via-[#F9F7FF] to-[#F1ECFF] px-4 py-14 text-[#111827] sm:px-6 lg:py-20">
        {/* Decorative background waves */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-[#E9E2FF]/60 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 bottom-10 h-80 w-80 rounded-full bg-[#E0D7FF]/60 blur-3xl"
        />

        {/* Subtle dot grids */}
        <svg
          aria-hidden="true"
          viewBox="0 0 80 64"
          className="pointer-events-none absolute left-10 top-24 hidden h-14 w-16 text-[#CBD5E1] md:block"
          fill="currentColor"
        >
          {Array.from({ length: 4 }).map((_, row) =>
            Array.from({ length: 5 }).map((__, col) => (
              <circle
                key={`${row}-${col}`}
                cx={col * 16 + 6}
                cy={row * 16 + 6}
                r="2.2"
              />
            )),
          )}
        </svg>

        <svg
          aria-hidden="true"
          viewBox="0 0 80 64"
          className="pointer-events-none absolute bottom-24 right-12 hidden h-14 w-16 text-[#CBD5E1] md:block"
          fill="currentColor"
        >
          {Array.from({ length: 4 }).map((_, row) =>
            Array.from({ length: 5 }).map((__, col) => (
              <circle
                key={`${row}-${col}`}
                cx={col * 16 + 6}
                cy={row * 16 + 6}
                r="2.2"
              />
            )),
          )}
        </svg>

        {/* Paper airplane trail */}
        <svg
          aria-hidden="true"
          viewBox="0 0 180 90"
          fill="none"
          className="pointer-events-none absolute right-[12%] top-20 hidden h-20 w-40 text-[#94A3B8] lg:block"
        >
          <path
            d="M4 72C38 82 64 56 88 52C110 48 124 64 146 30"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
          <path
            d="M142 26L174 14L154 42L149 31L142 26Z"
            fill="#FFFFFF"
            stroke="#64748B"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>

        <div className="relative z-10 mx-auto max-w-3xl text-center">
          {/* 4 [Robot] 4 Centerpiece */}
          <div className="relative mx-auto flex max-w-[380px] items-end justify-center pt-2 sm:max-w-[440px]">
            <span
              aria-hidden="true"
              className="pointer-events-none select-none text-[110px] font-black leading-none tracking-tighter text-[#D5CBFF]/75 sm:text-[150px]"
            >
              4
            </span>

            <div className="relative z-10 -mx-4 flex flex-col items-center sm:-mx-6">
              <SkeletonImage
                src="/images/not-found-robot.jpg"
                alt="Confused robot illustration"
                wrapperClassName="relative h-44 w-44 overflow-hidden rounded-2xl sm:h-56 sm:w-56"
                className="h-full w-full select-none object-contain mix-blend-multiply"
              />
            </div>

            <span
              aria-hidden="true"
              className="pointer-events-none select-none text-[110px] font-black leading-none tracking-tighter text-[#D5CBFF]/75 sm:text-[150px]"
            >
              4
            </span>
          </div>

          <div className="mt-4">
            <span className="inline-block rounded-full border border-[#111827]/15 bg-[#7CFF00] px-4 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-[#111827] shadow-sm">
              ERROR 404
            </span>
          </div>

          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#111827] sm:text-5xl">
            This page does not exist
          </h1>

          <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[#4B5563] sm:text-base">
            The link may be outdated or mistyped. Nothing was lost — pick a
            destination below, or head back to the homepage.
          </p>

          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/"
              className="inline-flex h-[46px] w-full items-center justify-center rounded-xl bg-[#5B52F0] px-6 text-sm font-semibold text-white shadow-md transition hover:bg-[#4B42DF] sm:w-auto"
            >
              Back to homepage
            </Link>
            <Link
              href="/programs"
              className="inline-flex h-[46px] w-full items-center justify-center rounded-xl border border-[#E5E7EB] bg-white px-6 text-sm font-semibold text-[#111827] shadow-sm transition hover:border-[#CBD5E1] hover:bg-[#F8FAFC] sm:w-auto"
            >
              Browse programs
            </Link>
          </div>

          {/* 2x2 Quick Destination Cards */}
          <ul className="mx-auto mt-10 grid max-w-2xl gap-3.5 text-left sm:grid-cols-2">
            {links.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="group flex items-center justify-between gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-[0_4px_16px_rgba(15,23,42,0.04)] transition hover:-translate-y-0.5 hover:border-[#C7D2FE] hover:shadow-[0_10px_24px_rgba(91,82,240,0.08)]"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#5B52F0]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <span className="block text-sm font-bold text-[#111827]">
                          {item.label}
                        </span>
                        <span className="mt-0.5 block text-xs text-[#64748B]">
                          {item.hint}
                        </span>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[#64748B] transition group-hover:translate-x-0.5 group-hover:text-[#5B52F0]" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <Footer />
    </div>
  );
}
