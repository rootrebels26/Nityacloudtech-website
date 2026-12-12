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
    <div className="bg-[#FAF8FF] px-6 py-20 text-[#111111] y2k-artboard-grid lg:py-28">
      <div className="mx-auto max-w-3xl text-center">
        <p className="font-y2k-mono inline-block rounded-full border border-[#111111] bg-[#7CFF00] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[#111111]">
          Error 404
        </p>
        <h1 className="font-jakarta mt-4 text-4xl font-extrabold tracking-tight text-[#111111] sm:text-5xl">
          This page does not exist
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-[#4A4A5A]">
          The link may be outdated or mistyped. Nothing was lost — pick a destination below, or head
          back to the homepage.
        </p>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="y2k-btn-accent px-6 py-3 text-sm"
          >
            Back to homepage
          </Link>
          <Link
            href="/courses"
            className="y2k-btn-secondary px-6 py-3 text-sm"
          >
            Browse programs
          </Link>
        </div>

        <ul className="mx-auto mt-12 grid max-w-xl gap-3 text-left sm:grid-cols-2">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="y2k-card block p-4 transition hover:bg-[#F3ECFF]"
              >
                <span className="font-jakarta block text-sm font-bold text-[#111111]">
                  {link.label}
                </span>
                <span className="mt-0.5 block text-xs text-[#4A4A5A]">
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
