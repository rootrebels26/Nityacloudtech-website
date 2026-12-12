"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, Award } from "lucide-react";
import SkeletonImage from "@/Components/SkeletonImage";

export default function CertificateShowcaseSection() {
  return (
    <section className="border-t border-[#E5E7EB] bg-[#FDF9F0] px-4 py-14 sm:px-6 lg:py-20">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.4 }}
        className="mx-auto grid max-w-[1160px] items-center gap-10 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14"
      >
        {/* Left: Actual Nitya CloudTech Certificate */}
        <div className="mx-auto w-full max-w-[520px]">
          <SkeletonImage
            src="/images/nitya-certificate-sample.jpg"
            alt="Nitya CloudTech Certificate of Completion"
            wrapperClassName="relative overflow-hidden rounded-lg shadow-[0_18px_45px_rgba(32,38,88,0.12)]"
            skeletonClassName="min-h-[320px] rounded-lg"
            className="h-auto w-full rounded-lg object-contain"
          />
        </div>

        {/* Right: Certification Value & CTA */}
        <div>
          <span className="inline-flex items-center gap-2 rounded-lg bg-[#FDEBC8] px-3.5 py-1.5 text-xs font-semibold text-[#78350F]">
            <Award className="h-3.5 w-3.5 text-[#D97706]" />
            Project-Backed Completion Credentials
          </span>

          <h2 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-[#202658] sm:text-4xl">
            Earn Your Completion Certificate{" "}
            <span className="font-editorial block text-4xl font-normal italic text-[#202658] sm:text-[42px]">
              with Nitya CloudTech!
            </span>
          </h2>

          <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#4B5563] sm:text-base">
            Every learner who completes our structured training and hands-on
            capstone projects receives a verified Nitya CloudTech Certificate of
            Completion—backed by real engineering deliverables across Microsoft
            Fabric, Databricks, Snowflake, AWS, and AI.
          </p>

          <div className="mt-7">
            <Link
              href="/programs/live"
              className="y2k-btn-primary h-[48px] w-full justify-center px-7 text-sm sm:w-auto"
            >
              Get Certified
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
