"use client";

import Link from "next/link";
import Image from "next/image";
import { Mail, Phone, MapPin } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Workshops",
  description:
    "Explore hands-on workshops in Microsoft Fabric, Data Engineering, AI, Data Science, and analytics at Nitya CloudTech.",
  alternates: {
    canonical: "/workshops",
  },
  openGraph: {
    title: "Workshops | Nitya CloudTech",
    description:
      "Hands-on workshops in Data Engineering, AI, Microsoft Fabric, and analytics.",
    url: "https://www.nityacloudtech.com/workshops",
  },
};
export default function Footer() {
  return (
    <>
      {/* CTA SECTION ABOVE FOOTER */}

      {/* MAIN FOOTER */}
      <footer className="bg-[#020617] text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-6 py-28">
          {/* GRID */}
          <div className="grid lg:grid-cols-4 md:grid-cols-2 gap-16">
            {/* BRAND */}
            <div className="space-y-6">
              <h2 className="text-3xl font-bold tracking-tight text-white">
                NityaCloudTech
              </h2>

              <p className="text-slate-400 leading-relaxed text-sm max-w-xs">
                Empowering learners with industry-focused training in Data Engineering, AI, Cloud, and Analytics through hands-on projects, expert mentorship, and career-driven learning designed for real-world success.
              </p>

              {/* SOCIAL ICONS */}
              <div className="flex gap-4 pt-2">
                {/* Instagram */}
                <a
                  href="https://www.instagram.com/nityacloudtech/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center w-10 h-10 rounded-lg bg-white/5 hover:bg-blue-900 transition-all duration-300"
                >
                  <Image
                    src="/icons/instagram.svg"
                    alt="Instagram"
                    width={18}
                    height={18}
                    className="object-contain brightness-0 invert hover:text-sky-400"
                  />
                </a>

                {/* YouTube */}
                <a
                  href="https://www.youtube.com/@nityacloudtech"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center w-10 h-10 rounded-lg bg-white/5 hover:bg-sky-600 transition-all duration-300">
                  <Image
                    src="/icons/youtube.svg"
                    alt="YouTube"
                    width={18}
                    height={18}
                    className="object-contain brightness-0 invert"
                  />
                </a>

                {/* LinkedIn */}
                <a
                  href="https://www.linkedin.com/in/aditya-chandak-24692825/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center w-10 h-10 rounded-lg bg-white/5 hover:bg-sky-600 transition-all duration-300">
                  <Image
                    src="/icons/linkedin.svg"
                    alt="LinkedIn"
                    width={25}
                    height={18}
                    className="object-contain brightness-0 invert"
                  />
                </a>

                {/* WhatsApp */}
                <a
                  href="https://chat.whatsapp.com/KUtaLEliyb240g3UpdIS2U"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center w-10 h-10 rounded-lg bg-white/5 hover:bg-sky-600 transition-all duration-300">
                  <Image
                    src="/icons/whatsapp.svg"
                    alt="WhatsApp"
                    width={18}
                    height={18}
                    className="object-contain brightness-0 invert"
                  />
                </a>
              </div>
            </div>

            {/* PROGRAMS */}
            <div>
              <h3 className="text-white font-semibold mb-6">Our Programs</h3>

              <ul className="space-y-4 text-sm text-slate-400">
                <li>
                  <Link
                    href="/programs/live/ai-ml-course"
                    className="hover:text-white transition"
                  >
                    AI / ML
                  </Link>
                </li>

                <li>
                  <Link
                    href="/programs/live/data-analyst"
                    className="hover:text-white transition"
                  >
                    Data Analyst
                  </Link>
                </li>

                <li>
                  <Link
                    href="/programs/live/data-science"
                    className="hover:text-white transition"
                  >
                    Data Science
                  </Link>
                </li>

                <li>
                  <Link
                    href="/programs/live/microsoft-fabric-data-engineer"
                    className="hover:text-white transition"
                  >
                    Microsoft Fabric Data Engineer
                  </Link>
                </li>
              </ul>
            </div>

            {/* COMPANY */}
            <div>
              <Link href="/">
                <h3 className="text-white font-semibold mb-6">Company</h3>
              </Link>

              <ul className="space-y-4 text-sm text-slate-400">
                <li>
                  <Link
                    href="/about"
                    className="hover:text-white transition"
                  >
                    About
                  </Link>
                </li>

                <li>
                  <Link
                    href="/programs"
                    className="hover:text-white transition"
                  >
                    Trainings
                  </Link>
                </li>

                <li>
                  <Link
                    href="/hire-talent"
                    className="hover:text-white transition"
                  >
                    Hire Talent
                  </Link>
                </li>

                <li>
                  <Link href="/consulting" className="hover:text-white transition">
                    Consulting
                  </Link>
                </li>

                <li>
                  <Link href="/contact" className="hover:text-white transition">
                    Contact
                  </Link>
                </li>
              </ul>
            </div>

            {/* CONTACT */}
            <div>
              <h3 className="text-white font-semibold mb-6">Contact</h3>

              <div className="space-y-5 text-sm text-slate-400">
                <div className="flex items-start gap-3">
                  <MapPin size={18} className="text-blue-900 mt-1" />
                  <p>
                    Sector-46, Gurgaon <br />
                    Haryana, India
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <Phone size={18} className="text-blue-900" />
                  <p>+91 8879994576</p>
                </div>

                <div className="flex items-center gap-3">
                  <Mail size={18} className="text-blue-900" />
                  <p>info@nityacloudtech.com</p>
                </div>
              </div>
            </div>
          </div>

          {/* BOTTOM BAR */}
          <div className="border-t border-slate-800 mt-16 pt-8 flex flex-col md:flex-row justify-between items-center gap-4 text-sm text-slate-500">
            <p>
              © {new Date().getFullYear()} NityaCloudTech. All rights reserved.
            </p>

            <div className="flex gap-6">
             
              <Link
                href="/privacy-policy"
                className="hover:text-white transition"
              >
                Privacy Policy
              </Link>

              <Link href="/terms" className="hover:text-white transition">
                Terms
              </Link>

              <Link href="/rules" className="hover:text-white transition">
                Rules
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
