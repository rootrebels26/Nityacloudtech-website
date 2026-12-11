"use client";

import Link from "next/link";
import Image from "next/image";
import { Mail, Phone, MapPin } from "lucide-react";

export default function Footer() {
  return (
    <footer className="w-full border-t-[1.5px] border-[#111111] bg-[#FAF8FF] text-[#111111]">
      <div className="mx-auto max-w-7xl px-6 py-14 sm:px-8 sm:py-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <div className="leading-none">
              <span className="font-jakarta text-xl font-extrabold tracking-tight text-[#111111]">
                Nitya CloudTech
              </span>
            </div>

            <p className="max-w-xs text-xs leading-relaxed text-[#4A4A5A]">
              Technology training in Data Engineering, Cloud, BI, and AI alongside data platform consulting and technical talent evaluation.
            </p>

            <div className="flex gap-3 pt-1">
              <a
                href="https://www.instagram.com/nityacloudtech/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#111111] bg-white shadow-[2px_2px_0_#C9B3FF] transition hover:-translate-y-0.5 hover:bg-[#7CFF00]"
              >
                <Image src="/icons/instagram.svg" alt="Instagram" width={18} height={18} className="object-contain" />
              </a>

              <a
                href="https://www.youtube.com/@nityacloudtech"
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#111111] bg-white shadow-[2px_2px_0_#C9B3FF] transition hover:-translate-y-0.5 hover:bg-[#7CFF00]"
              >
                <Image src="/icons/youtube.svg" alt="YouTube" width={18} height={18} className="object-contain" />
              </a>

              <a
                href="https://www.linkedin.com/company/nityacloudtech/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#111111] bg-white shadow-[2px_2px_0_#C9B3FF] transition hover:-translate-y-0.5 hover:bg-[#7CFF00]"
              >
                <Image src="/icons/linkedin.svg" alt="LinkedIn" width={18} height={18} className="object-contain" />
              </a>
            </div>
          </div>

          <div>
            <span className="font-y2k-mono mb-4 inline-block rounded border border-[#111111] bg-[#8AB8FE] px-2 py-0.5 text-[11px] font-bold uppercase text-white shadow-[2px_2px_0_#111111]">
              Programs
            </span>
            <ul className="space-y-2.5 text-sm font-medium text-[#4A4A5A]">
              <li><Link href="/programs/live/microsoft-fabric-data-engineer" className="decoration-[#59FF00] decoration-2 underline-offset-4 hover:text-[#111111] hover:underline">Microsoft Fabric Data Engineer</Link></li>
              <li><Link href="/programs/live/databricks-architect" className="decoration-[#59FF00] decoration-2 underline-offset-4 hover:text-[#111111] hover:underline">Databricks Solution Architect</Link></li>
              <li><Link href="/programs/live/snowflake-data-engineer" className="decoration-[#59FF00] decoration-2 underline-offset-4 hover:text-[#111111] hover:underline">Snowflake Cloud Data Engineer</Link></li>
              <li><Link href="/programs/live/aws-data-engineer" className="decoration-[#59FF00] decoration-2 underline-offset-4 hover:text-[#111111] hover:underline">AWS Cloud Data Engineer</Link></li>
              <li><Link href="/programs/live/agentic-ai" className="decoration-[#59FF00] decoration-2 underline-offset-4 hover:text-[#111111] hover:underline">Agentic AI</Link></li>
            </ul>
          </div>

          <div>
            <span className="font-y2k-mono mb-4 inline-block rounded border border-[#111111] bg-[#C9B3FF] px-2 py-0.5 text-[11px] font-bold uppercase text-[#111111] shadow-[2px_2px_0_#111111]">
              Company &amp; Portals
            </span>
            <ul className="space-y-2.5 text-sm font-medium text-[#4A4A5A]">
              <li><Link href="/about" className="decoration-[#59FF00] decoration-2 underline-offset-4 hover:text-[#111111] hover:underline">About</Link></li>
              <li><Link href="/programs" className="decoration-[#59FF00] decoration-2 underline-offset-4 hover:text-[#111111] hover:underline">Training Programs</Link></li>
              <li><Link href="/workshops" className="decoration-[#59FF00] decoration-2 underline-offset-4 hover:text-[#111111] hover:underline">Workshops</Link></li>
              <li><Link href="/hire-talent" className="decoration-[#59FF00] decoration-2 underline-offset-4 hover:text-[#111111] hover:underline">Hire Talent</Link></li>
              <li><Link href="/consulting" className="decoration-[#59FF00] decoration-2 underline-offset-4 hover:text-[#111111] hover:underline">Consulting</Link></li>
              <li><Link href="/contact" className="decoration-[#59FF00] decoration-2 underline-offset-4 hover:text-[#111111] hover:underline">Contact</Link></li>
              <li><Link href="/login" className="decoration-[#59FF00] decoration-2 underline-offset-4 hover:text-[#111111] hover:underline">Sign In</Link></li>
              <li><Link href="/signup" className="decoration-[#59FF00] decoration-2 underline-offset-4 hover:text-[#111111] hover:underline">Register</Link></li>
            </ul>
          </div>

          <div>
            <span className="font-y2k-mono mb-4 inline-block rounded border border-[#111111] bg-[#7CFF00] px-2 py-0.5 text-[11px] font-bold uppercase text-[#111111] shadow-[2px_2px_0_#111111]">
              Contact
            </span>
            <div className="space-y-3 text-sm font-medium text-[#4A4A5A]">
              <div className="flex items-start gap-2.5">
                <MapPin size={17} className="mt-0.5 shrink-0 text-[#9B6BFF]" />
                <p>Sector-46, Gurgaon <br /> Haryana, India</p>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone size={17} className="shrink-0 text-[#9B6BFF]" />
                <p>+91 8879994576</p>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail size={17} className="shrink-0 text-[#9B6BFF]" />
                <p>info@nityacloudtech.com</p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-[#111111]/15 pt-6 text-xs font-medium text-[#4A4A5A] md:flex-row">
          <p>© {new Date().getFullYear()} Nitya CloudTech. All rights reserved.</p>
          <div className="flex gap-6">
            <Link href="/privacy-policy" className="decoration-[#59FF00] decoration-2 underline-offset-4 hover:text-[#111111] hover:underline">Privacy Policy</Link>
            <Link href="/terms" className="decoration-[#59FF00] decoration-2 underline-offset-4 hover:text-[#111111] hover:underline">Terms</Link>
            <Link href="/rules" className="decoration-[#59FF00] decoration-2 underline-offset-4 hover:text-[#111111] hover:underline">Rules</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
