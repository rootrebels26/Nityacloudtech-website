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
      className="y2k-card group relative overflow-hidden transition-transform duration-300 will-change-transform hover:-translate-y-1"
    >
      {/* Image Section */}
      <div className="relative h-52 overflow-hidden border-b-2 border-[#111111]">
        <Image
          src={workshop.image || "/workshop_images/ms-dataengineer.webp"}
          alt={workshop.title}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />

        <div
          className="absolute left-3 top-3 flex items-center gap-1 rounded-full border border-[#111111] bg-white px-3 py-1 text-xs font-bold text-[#111111]"
        >
          <BookOpen size={13} />
          {workshop.category}
        </div>

        <div
          className="absolute right-3 top-3 flex items-center gap-1 rounded-full border border-[#111111] bg-[#7CFF00] px-3 py-1 text-xs font-bold text-[#111111]"
        >
          <BarChart3 size={13} />
          {workshop.level}
        </div>
      </div>

      {/* Content */}
      <div className="p-5">
        <h3 className="font-jakarta text-lg font-extrabold text-[#111111] transition-colors duration-300 group-hover:text-[#6D28D9]">
          {workshop.title}
        </h3>

        <div className="mt-2 flex items-center gap-2 font-y2k-mono text-xs font-semibold text-[#4A4A5A]">
          <Clock size={14} />
          {workshop.duration}
        </div>

        <p className="mt-3 line-clamp-3 text-sm text-[#4A4A5A]">
          {workshop.description}
        </p>

        <Link
          href={`/workshops/${workshop.slug}`}
          className="y2k-btn-accent mt-5 inline-flex items-center gap-2 px-4 py-2 text-xs transition-all duration-300 group-hover:gap-3"
        >
          View Details <ArrowRight size={15} />
        </Link>
      </div>
    </div>
  );
}