"use client";

import Image from "next/image";
import { Building2, GraduationCap } from "lucide-react";

const companies = [
  "/images/partners/deosi.webp",
  "/images/partners/kds.svg",
  "/images/partners/unionsys-technologies.webp",
];

const colleges = [
  "/images/colleges/colleges1.webp",
  "/images/colleges/colleges2.webp",
  "/images/colleges/college3.webp",
  "/images/colleges/colleges4.webp",
];

export default function TrustedPartnersStrip() {
  return (
    <section className="relative bg-white py-16">
      <div className="mx-auto max-w-7xl px-6">
        <div className="mb-10 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <span className="text-sm font-semibold uppercase tracking-[0.25em] text-blue-800">
              Trusted Network
            </span>

            <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 md:text-4xl">
              Our Academic Tie-ups & Industry Partners
            </h2>

            <p className="mt-4 text-slate-600">
              A growing collaboration network helping learners move from
              classroom knowledge to real industry-ready skills.
            </p>
          </div>

          <div className="rounded-2xl border border-blue-100 bg-blue-50 px-5 py-3 text-sm font-semibold text-blue-900">
            Training • Projects • Career Growth
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Colleges */}
          <div className="rounded-[28px] border border-slate-200 bg-slate-50 p-6">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-blue-800 shadow-sm">
                <GraduationCap size={21} />
              </div>
              <div>
                <h3 className="font-bold text-slate-950">Academic Tie-ups</h3>
                <p className="text-sm text-slate-500">Colleges & institutions</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {colleges.map((logo, index) => (
                <div
                  key={index}
                  className="flex h-26 items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
                >
                  <Image
                    src={logo}
                    alt="Academic Tie-up"
                    width={130}
                    height={95}
                    className="max-h-18 w-auto object-contain"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Companies */}
          <div className="rounded-[28px] border border-blue-100 bg-blue-50/60 p-6">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-blue-800 shadow-sm">
                <Building2 size={21} />
              </div>
              <div>
                <h3 className="font-bold text-slate-950">Industry Partners</h3>
                <p className="text-sm text-slate-500">Companies & collaborators</p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {companies.map((logo, index) => (
                <div
                  key={index}
                  className="flex h-24 items-center justify-center rounded-2xl border border-blue-100 bg-white px-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
                >
                  <Image
                    src={logo}
                    alt="Industry Partner"
                    width={135}
                    height={95}
                    className="max-h-16 w-auto object-contain"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}