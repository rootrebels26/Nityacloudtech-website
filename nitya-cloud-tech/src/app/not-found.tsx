import Link from "next/link";

import Footer from "@/Components/Footer";

const links = [
  { label: "Home", href: "/", hint: "Start again from the homepage" },
  { label: "Training Programs", href: "/courses", hint: "Browse every published program" },
  { label: "Consulting", href: "/consulting", hint: "Data, cloud, AI and delivery" },
  { label: "Contact", href: "/contact", hint: "Talk to the team" },
];

export default function NotFound() {
  return (
    <div className="marketing-surface bg-[#f5f9ff] px-6 py-20 dark:bg-[#0b1220] lg:py-28">
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-blue-700 dark:text-blue-300">
          Error 404
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 sm:text-5xl">
          This page does not exist
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-slate-600 dark:text-slate-300">
          The link may be outdated or mistyped. Nothing was lost — pick a destination below, or head
          back to the homepage.
        </p>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="rounded-xl bg-blue-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-800"
          >
            Back to homepage
          </Link>
          <Link
            href="/courses"
            className="rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-900 transition hover:border-blue-300 hover:text-blue-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            Browse programs
          </Link>
        </div>

        <ul className="mx-auto mt-12 grid max-w-xl gap-2 text-left sm:grid-cols-2">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="block rounded-xl border border-slate-200 bg-white p-4 transition hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500"
              >
                <span className="block text-sm font-semibold text-slate-900 dark:text-slate-50">
                  {link.label}
                </span>
                <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                  {link.hint}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <Footer />
    </div>
  );
}
