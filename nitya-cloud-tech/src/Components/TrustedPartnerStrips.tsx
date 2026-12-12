"use client";

import { Building2, GraduationCap } from "lucide-react";
import SkeletonImage from "@/Components/SkeletonImage";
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
    <section className="bg-white px-4 py-14 sm:px-6 lg:py-20">
      <div className="mx-auto max-w-[1200px]">
        <CanvasSectionHeader
          eyebrow="Ecosystem Network"
          title="Academic & Industry Partners"
          subtitle="Institutions and technology organizations we collaborate with."
          align="center"
        />

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <div className="y2k-card p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4361EE]">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#202658]">
                  Academic Tie-Ups
                </h3>
                <p className="text-xs text-[#64748B]">
                  Campus workshops, technical bootcamps &amp; curriculum alignment
                </p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {academicLogos.map((logo) => (
                <div
                  key={logo.src}
                  className="flex h-20 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3 transition hover:border-[#CBD5E1] hover:bg-white"
                >
                  <SkeletonImage
                    src={logo.src}
                    alt={logo.name}
                    wrapperClassName="relative flex h-12 w-full items-center justify-center overflow-hidden"
                    className="max-h-12 w-auto object-contain"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="y2k-card p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4361EE]">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#202658]">
                  Industry Partners
                </h3>
                <p className="text-xs text-[#64748B]">
                  Project delivery, hiring pipelines &amp; engineering collaboration
                </p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-3 gap-3">
              {industryLogos.map((logo) => (
                <div
                  key={logo.src}
                  className="flex h-20 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3 transition hover:border-[#CBD5E1] hover:bg-white"
                >
                  <SkeletonImage
                    src={logo.src}
                    alt={logo.name}
                    wrapperClassName="relative flex h-12 w-full items-center justify-center overflow-hidden"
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
