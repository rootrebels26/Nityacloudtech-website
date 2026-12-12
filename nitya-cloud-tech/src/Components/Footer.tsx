"use client";

import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";

export default function Footer() {
  return (
    <footer className="bg-[#14183B] text-slate-200">
      <div className="mx-auto max-w-[1200px] px-6 py-14 sm:py-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand Column */}
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <img
                src="/images/nityacloudtech.webp"
                alt="Nitya CloudTech"
                className="h-9 w-9 rounded-lg bg-white p-1 object-contain"
              />
              <span className="text-xl font-bold tracking-tight text-white">
                Nitya CloudTech
              </span>
            </div>

            <p className="max-w-xs text-sm leading-relaxed text-slate-300">
              Structured engineering training in Data Engineering, Cloud, BI,
              and AI alongside enterprise data consulting and technical hiring
              support.
            </p>

            <div className="flex gap-3 pt-1">
              <a
                href="https://www.instagram.com/nityacloudtech/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-xs font-semibold text-white transition hover:bg-[#4361EE]"
              >
                IG
              </a>
              <a
                href="https://www.youtube.com/@nityacloudtech"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-xs font-semibold text-white transition hover:bg-[#4361EE]"
              >
                YT
              </a>
              <a
                href="https://www.linkedin.com/company/nityacloudtech/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-xs font-semibold text-white transition hover:bg-[#4361EE]"
              >
                IN
              </a>
            </div>
          </div>

          {/* Programs Column */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Programs
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
              <li>
                <Link
                  href="/programs/live/microsoft-fabric-data-engineer"
                  className="transition hover:text-white"
                >
                  Microsoft Fabric Data Engineer
                </Link>
              </li>
              <li>
                <Link
                  href="/programs/live/databricks-architect"
                  className="transition hover:text-white"
                >
                  Databricks Solutions Architect
                </Link>
              </li>
              <li>
                <Link
                  href="/programs/live/snowflake-data-engineer"
                  className="transition hover:text-white"
                >
                  Snowflake Cloud Data Engineer
                </Link>
              </li>
              <li>
                <Link
                  href="/programs/live/aws-data-engineer"
                  className="transition hover:text-white"
                >
                  AWS Data Engineer
                </Link>
              </li>
              <li>
                <Link
                  href="/programs/live/agentic-ai"
                  className="transition hover:text-white"
                >
                  Agentic AI Engineering
                </Link>
              </li>
            </ul>
          </div>

          {/* Company Column */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Who We Are
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
              <li>
                <Link href="/about" className="transition hover:text-white">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/consulting" className="transition hover:text-white">
                  Cloud &amp; Data Consulting
                </Link>
              </li>
              <li>
                <Link href="/hire-talent" className="transition hover:text-white">
                  Hire Pre-Trained Talent
                </Link>
              </li>
              <li>
                <Link href="/proof" className="transition hover:text-white">
                  Career Outcomes
                </Link>
              </li>
              <li>
                <Link href="/contact" className="transition hover:text-white">
                  Contact Us
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Column */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Contact Us
            </h3>
            <div className="mt-4 space-y-3 text-sm text-slate-300">
              <div className="flex items-start gap-2.5">
                <MapPin size={17} className="mt-0.5 shrink-0 text-[#8AB8FE]" />
                <p>Pune, Maharashtra, India</p>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone size={17} className="shrink-0 text-[#8AB8FE]" />
                <p>+91 8879994576</p>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail size={17} className="shrink-0 text-[#8AB8FE]" />
                <p>info@nityacloudtech.com</p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-400 md:flex-row">
          <p>© {new Date().getFullYear()} Nitya CloudTech. All rights reserved.</p>
          <div className="flex gap-6">
            <Link href="/privacy-policy" className="transition hover:text-white">
              Privacy Policy
            </Link>
            <Link href="/terms" className="transition hover:text-white">
              Terms
            </Link>
            <Link href="/rules" className="transition hover:text-white">
              Rules
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
