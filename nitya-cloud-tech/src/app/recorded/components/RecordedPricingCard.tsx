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
      <div className="bg-white/10 backdrop-blur-xl border border-white/10 rounded-2xl p-6 shadow-[0_0_50px_rgba(99,102,241,0.2)] space-y-6">
        <div className="space-y-2">
          <h3 className="text-3xl font-bold text-white">₹{discountedPrice}</h3>

          <div className="flex items-center gap-3">
            <span className="text-slate-400 line-through">₹{price}</span>

            <span className="text-green-400 text-sm font-medium">
              {discountPercent}% OFF
            </span>
          </div>
        </div>

        <Link href={`/recorded/${slug}/checkout`}>
          <button className="w-full py-3 rounded-xl font-semibold bg-gradient-to-r from-blue-500 to-indigo-500 hover:opacity-90 transition flex items-center justify-center gap-2 shadow-lg">
            Enroll Now <ArrowRight size={18} />
          </button>
        </Link>

        <div className="text-sm text-slate-300 space-y-3 pt-4 border-t border-white/10">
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