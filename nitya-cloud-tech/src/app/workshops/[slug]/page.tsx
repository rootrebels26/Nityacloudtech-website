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
    return <div className="text-white text-center mt-10">Workshop not found</div>;

  return (
    <div className="min-h-screen bg-slate-950 text-white px-6 md:px-16 py-16">

      {/* HEADER */}
      <div className="max-w-6xl mx-auto">

        {/* Title */}
        <h1 className="text-4xl md:text-5xl font-bold leading-tight">
          {workshop.title}
        </h1>

        <p className="text-slate-400 mt-3 max-w-2xl">
          Upgrade your skills with industry-focused training designed for real-world applications.
        </p>

        {/* GRID */}
        <div className="grid md:grid-cols-2 gap-12 mt-10">

          {/* LEFT: IMAGE */}
          <div className="relative">
            <Image
              src={workshop.image}
              alt={workshop.title}
              width={900}
              height={500}
              className="rounded-2xl object-cover shadow-[0_30px_80px_-10px_rgba(0,0,0,0.8)]"
            />

            {/* Glow Effect */}
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-tr from-cyan-500/10 to-blue-500/10 blur-2xl -z-10" />
          </div>

          {/* RIGHT: DETAILS CARD */}
          <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-8 shadow-[0_20px_60px_-10px_rgba(0,0,0,0.7)]">

            {/* Info */}
            <div className="space-y-4 text-slate-300">

              <div className="flex items-center gap-3">
                <BookOpen className="text-cyan-400" size={18} />
                <span>{workshop.category}</span>
              </div>

              <div className="flex items-center gap-3">
                <Clock className="text-cyan-400" size={18} />
                <span>{workshop.duration}</span>
              </div>

              <div className="flex items-center gap-3">
                <BarChart3 className="text-cyan-400" size={18} />
                <span>{workshop.level}</span>
              </div>

              <div className="flex items-center gap-3 text-cyan-400 font-semibold text-lg">
  <IndianRupee size={18} />
  {workshop.fees === 0 ? "Free" : `${workshop.fees}/-`}
</div>

            </div>

            {/* Divider */}
            <div className="my-6 border-t border-white/10" />

            {/* Features */}
           {workshop.features && workshop.features.length > 0 && (
  <div>
    <h3 className="text-white font-semibold mb-4">What you will get</h3>

    <div className="space-y-3 text-slate-300 text-sm">
      {workshop.features.map((feature, index) => (
        <div key={index} className="flex items-start gap-3">
          <Sparkles className="text-cyan-400 mt-0.5" size={16} />
          <span>{feature}</span>
        </div>
      ))}
    </div>
  </div>
)}

            {/* CTA */}
            <Link href={`/workshops/${workshop.slug}/register`}>
              <button className="w-full mt-8 py-3 rounded-xl font-semibold bg-gradient-to-r from-cyan-500 to-blue-500 hover:opacity-90 transition flex items-center justify-center gap-2">
                Register Now <ArrowRight size={18} />
              </button>
            </Link>

          </div>
        </div>

        {/* DESCRIPTION */}
        <div className="mt-16 max-w-3xl">
          <h2 className="text-2xl font-semibold mb-3">About this workshop</h2>
          <p className="text-slate-300 leading-relaxed">
            {workshop.description}
          </p>
        </div>

      </div>
    </div>
  );
}