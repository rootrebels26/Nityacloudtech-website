"use client";

import { Building2, GraduationCap } from "lucide-react";
import { CanvasSectionHeader } from "@/Components/y2k/Y2KPrimitives";

const academicLogos = [
  { name: "Partner College 01", src: "/images/colleges/colleges1.webp" },
  { name: "Partner College 02", src: "/images/colleges/colleges2.webp" },
  { name: "Partner College 03", src: "/images/colleges/college3.webp" },
  { name: "Partner College 04", src: "/images/colleges/colleges4.webp" },
];

const industryLogos = [
  { name: "Deosi", src: "/images/partners/deosi.webp" },
  { name: "Key Dynamics Solutions", src: "/images/partners/kds.svg" },
  { name: "Unionsys Technologies", src: "/images/partners/unionsys-technologies.webp" },
];

export default function TrustedPartnersStrip() {
  return (
    <section className="border-t-[1.5px] border-[#111111] px-5 py-14 sm:px-8 lg:py-16">
      <div className="mx-auto max-w-[1140px]">
        <CanvasSectionHeader
          eyebrow="Ecosystem Network"
          title="academic & industry partners"
          tag="(verified)"
          subtitle="Institutions and technology organizations we collaborate with."
          align="center"
        />

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {/* Academic Tie-ups */}
          <div className="y2k-card p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border-[1.5px] border-[#111111] bg-[#7CFF00]">
                <GraduationCap className="h-5 w-5 text-[#111111]" />
              </div>
              <div>
                <h3 className="font-jakarta text-lg font-extrabold text-[#111111]">
                  Academic Tie-ups
                </h3>
                <p className="text-xs text-[#4A4A5A]">
                  Campus workshops, technical bootcamps &amp; curriculum alignment
                </p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {academicLogos.map((logo) => (
                <div
                  key={logo.src}
                  className="flex h-20 items-center justify-center rounded-xl border border-[#111111] bg-[#FAF8FF] p-3 transition hover:-translate-y-0.5 hover:shadow-[3px_3px_0_#59FF00]"
                >
                  <img
                    src={logo.src}
                    alt={logo.name}
                    className="max-h-12 w-auto object-contain"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Industry Partners */}
          <div className="y2k-card p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border-[1.5px] border-[#111111] bg-[#8AB8FE]">
                <Building2 className="h-5 w-5 text-[#111111]" />
              </div>
              <div>
                <h3 className="font-jakarta text-lg font-extrabold text-[#111111]">
                  Industry Partners
                </h3>
                <p className="text-xs text-[#4A4A5A]">
                  Project delivery, hiring pipelines &amp; engineering collaboration
                </p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-3 gap-3">
              {industryLogos.map((logo) => (
                <div
                  key={logo.src}
                  className="flex h-20 items-center justify-center rounded-xl border border-[#111111] bg-[#FAF8FF] p-3 transition hover:-translate-y-0.5 hover:shadow-[3px_3px_0_#59FF00]"
                >
                  <img
                    src={logo.src}
                    alt={logo.name}
                    className="max-h-12 w-auto object-contain"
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
