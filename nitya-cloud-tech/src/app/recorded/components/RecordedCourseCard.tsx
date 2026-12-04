"use client";

import { motion } from "framer-motion";
import {
  PlayCircle,
  Clock,
  Star,
  Users,
  ArrowRight,
  Award,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";

type RecordedCourseCardProps = {
  slug: string;
  title: string;
  description: string;
  duration: string;
  level: string;
  image: string;
  price: number;
  discountedPrice: number;
  rating: number;
  students: number;
  index?: number;
};

export default function RecordedCourseCard({
  slug,
  title,
  description,
  duration,
  level,
  image,
  price,
  discountedPrice,
  rating,
  students,
  index = 0,
}: RecordedCourseCardProps) {
  const discountPercent =
    price > 0 ? Math.round(((price - discountedPrice) / price) * 100) : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.08 }}
      whileHover={{ y: -8 }}
      className="group"
    >
      <div className="h-full overflow-hidden rounded-3xl border border-slate-200/70 bg-white/80 backdrop-blur-xl shadow-[0_20px_80px_rgba(15,23,42,0.08)] hover:shadow-[0_24px_90px_rgba(37,99,235,0.16)] transition-all duration-300">
        <div className="relative h-56 overflow-hidden">
          <Image
            src={image}
            alt={title}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />

          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-900/20 to-transparent" />

          <div className="absolute top-4 left-4 flex flex-wrap gap-2">
            <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-slate-900 shadow-sm">
              {level}
            </span>

            <span className="rounded-full bg-blue-600/90 px-3 py-1 text-xs font-semibold text-white shadow-sm">
              Recorded
            </span>
          </div>

          <div className="absolute bottom-4 left-4 right-4">
            <div className="flex items-center gap-2 text-white/90 text-sm">
              <Clock size={15} />
              {duration}
            </div>
          </div>
        </div>

        <div className="p-6 flex flex-col h-[calc(100%-14rem)]">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-1 text-amber-500 text-sm">
              <Star size={15} fill="currentColor" />
              <span className="font-semibold">{rating}</span>
            </div>

            <div className="flex items-center gap-2 text-slate-500 text-sm">
              <Users size={15} />
              {students}
            </div>
          </div>

          <h3 className="text-xl font-bold text-slate-900 leading-snug mb-3">
            {title}
          </h3>

          <p className="text-slate-600 text-sm leading-relaxed mb-5">
            {description}
          </p>

          <div className="space-y-3 mb-6">
            <div className="flex items-center gap-2 text-slate-700 text-sm">
              <PlayCircle size={16} className="text-blue-600" />
              Self-paced recorded lectures
            </div>

            <div className="flex items-center gap-2 text-slate-700 text-sm">
              <Award size={16} className="text-emerald-600" />
              Certificate included
            </div>

            <div className="flex items-center gap-2 text-slate-700 text-sm">
              <Sparkles size={16} className="text-indigo-600" />
              Real-world structured learning
            </div>
          </div>

          <div className="mt-auto">
            <div className="flex items-end justify-between gap-4 mb-5">
              <div>
                <p className="text-2xl font-bold text-slate-900">
                  ₹{discountedPrice}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-sm text-slate-400 line-through">
                    ₹{price}
                  </span>
                  <span className="text-xs font-semibold text-green-600">
                    {discountPercent}% OFF
                  </span>
                </div>
              </div>
            </div>

            <Link href={`/recorded/${slug}`}>
              <button className="w-full rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-3.5 text-white font-semibold flex items-center justify-center gap-2 hover:opacity-95 transition">
                View Course <ArrowRight size={18} />
              </button>
            </Link>
          </div>
        </div>
      </div>
    </motion.div>
  );
}