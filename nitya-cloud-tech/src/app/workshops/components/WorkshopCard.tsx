"use client";

import Link from "next/link";
import Image from "next/image";
import { BookOpen, Clock, BarChart3, ArrowRight } from "lucide-react";

interface Props {
  workshop: {
    image?: string;
    title: string;
    category: string;
    level: string;
    duration: string;
    description: string;
    slug: string;
  };
}

export default function WorkshopCard({ workshop }: Props) {
  return (
    <div
      className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] shadow-lg transition-transform duration-300 will-change-transform hover:-translate-y-1"
    >
      {/* Image Section */}
      <div className="relative h-52 overflow-hidden">
        <Image
          src={workshop.image || "/workshop_images/ms-dataengineer.webp"}
          alt={workshop.title}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

        <div
          className="absolute left-3 top-3 flex items-center gap-1 rounded-full border border-white/15 bg-black/30 px-3 py-1 text-xs text-white"
        >
          <BookOpen size={14} />
          {workshop.category}
        </div>

        <div
          className="absolute right-3 top-3 flex items-center gap-1 rounded-full border border-cyan-400/30 bg-cyan-500/15 px-3 py-1 text-xs text-cyan-300"
        >
          <BarChart3 size={14} />
          {workshop.level}
        </div>
      </div>

      {/* Content */}
      <div className="p-5">
        <h3 className="text-lg font-semibold text-white transition-colors duration-300 group-hover:text-cyan-300">
          {workshop.title}
        </h3>

        <div className="mt-2 flex items-center gap-2 text-xs text-slate-400">
          <Clock size={14} />
          {workshop.duration}
        </div>

        <p className="mt-3 line-clamp-3 text-sm text-slate-300">
          {workshop.description}
        </p>

        <Link
          href={`/workshops/${workshop.slug}`}
          className="mt-5 inline-flex items-center gap-2 font-medium text-cyan-400 transition-all duration-300 group-hover:gap-3"
        >
          View Details <ArrowRight size={16} />
        </Link>
      </div>

      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-cyan-400/40 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />
    </div>
  );
}