"use client";

import { useParams } from "next/navigation";
import { workshops } from "../data/workshopData";
import Image from "next/image";
import {
  Clock,
  BookOpen,
  BarChart3,
  IndianRupee,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import Link from "next/link";

export default function WorkshopDetailPage() {
  const { slug } = useParams();
  const workshop = workshops.find((w) => w.slug === slug);

  if (!workshop)
    return <div className="py-16 text-center font-jakarta text-lg font-bold text-[#111111]">Workshop not found</div>;

  return (
    <div className="min-h-screen bg-[#FAF8FF] px-6 py-16 text-[#111111] y2k-artboard-grid md:px-16">

      {/* HEADER */}
      <div className="mx-auto max-w-6xl">

        {/* Title */}
        <h1 className="font-jakarta text-4xl font-extrabold leading-tight text-[#111111] md:text-5xl">
          {workshop.title}
        </h1>

        <p className="mt-3 max-w-2xl text-[#4A4A5A]">
          Upgrade your skills with industry-focused training designed for real-world applications.
        </p>

        {/* GRID */}
        <div className="mt-10 grid gap-12 md:grid-cols-2">

          {/* LEFT: IMAGE */}
          <div className="relative">
            <Image
              src={workshop.image}
              alt={workshop.title}
              width={900}
              height={500}
              className="rounded-2xl border-2 border-[#111111] object-cover shadow-[6px_6px_0_#C9B3FF]"
            />
          </div>

          {/* RIGHT: DETAILS CARD */}
          <div className="y2k-card p-8">

            {/* Info */}
            <div className="space-y-4 font-medium text-[#111111]">

              <div className="flex items-center gap-3">
                <BookOpen className="text-[#6D28D9]" size={18} />
                <span>{workshop.category}</span>
              </div>

              <div className="flex items-center gap-3">
                <Clock className="text-[#6D28D9]" size={18} />
                <span>{workshop.duration}</span>
              </div>

              <div className="flex items-center gap-3">
                <BarChart3 className="text-[#6D28D9]" size={18} />
                <span>{workshop.level}</span>
              </div>

              <div className="flex items-center gap-3 font-jakarta text-lg font-extrabold text-[#111111]">
  <IndianRupee size={18} />
  {workshop.fees === 0 ? "Free" : `${workshop.fees}/-`}
</div>

            </div>

            {/* Divider */}
            <div className="my-6 border-t border-[#111111]/15" />

            {/* Features */}
           {workshop.features && workshop.features.length > 0 && (
  <div>
    <h3 className="font-jakarta mb-4 font-bold text-[#111111]">What you will get</h3>

    <div className="space-y-3 text-sm text-[#4A4A5A]">
      {workshop.features.map((feature, index) => (
        <div key={index} className="flex items-start gap-3">
          <Sparkles className="mt-0.5 text-[#6D28D9]" size={16} />
          <span>{feature}</span>
        </div>
      ))}
    </div>
  </div>
)}

            {/* CTA */}
            <Link href={`/workshops/${workshop.slug}/register`}>
              <button className="y2k-btn-accent mt-8 flex w-full items-center justify-center gap-2 py-3 text-sm">
                Register Now <ArrowRight size={18} />
              </button>
            </Link>

          </div>
        </div>

        {/* DESCRIPTION */}
        <div className="mt-16 max-w-3xl">
          <h2 className="font-jakarta mb-3 text-2xl font-extrabold text-[#111111]">About this workshop</h2>
          <p className="leading-relaxed text-[#4A4A5A]">
            {workshop.description}
          </p>
        </div>

      </div>
    </div>
  );
}