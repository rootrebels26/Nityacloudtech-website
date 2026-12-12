"use client";

import { motion } from "framer-motion";
import { PlayCircle, Clock, Award, Sparkles, ArrowRight } from "lucide-react";
import Link from "next/link";

type RecordedPricingCardProps = {
  slug: string;
  price: number;
  discountedPrice: number;
};

export default function RecordedPricingCard({
  slug,
  price,
  discountedPrice,
}: RecordedPricingCardProps) {
  const discountPercent = price > 0 ? Math.round(((price - discountedPrice) / price) * 100) : 0;

  return (
    <motion.div
      initial={{ opacity: 0, x: 30 }}
      animate={{ opacity: 1, x: 0 }}
      className="sticky top-24 h-fit"
    >
      <div className="y2k-card space-y-6 p-6">
        <div className="space-y-2">
          <h3 className="font-jakarta text-3xl font-extrabold text-[#111111]">₹{discountedPrice}</h3>

          <div className="flex items-center gap-3">
            <span className="text-[#6B6B7A] line-through">₹{price}</span>

            <span className="rounded-full border border-[#111111] bg-[#7CFF00] px-2.5 py-0.5 text-xs font-bold text-[#111111]">
              {discountPercent}% OFF
            </span>
          </div>
        </div>

        <Link href={`/recorded/${slug}/checkout`}>
          <button className="y2k-btn-accent flex w-full items-center justify-center gap-2 py-3 text-sm">
            Enroll Now <ArrowRight size={18} />
          </button>
        </Link>

        <div className="space-y-3 border-t border-[#111111]/15 pt-4 text-sm font-medium text-[#4A4A5A]">
          <div className="flex items-center gap-2">
            <PlayCircle size={16} />
            Recorded Lectures
          </div>

          <div className="flex items-center gap-2">
            <Clock size={16} />
            Learn Anytime
          </div>

          <div className="flex items-center gap-2">
            <Award size={16} />
            Certificate Included
          </div>

          <div className="flex items-center gap-2">
            <Sparkles size={16} />
            Lifetime Access
          </div>
        </div>
      </div>
    </motion.div>
  );
}