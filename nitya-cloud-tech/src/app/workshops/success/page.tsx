"use client";

import Link from "next/link";
import { CheckCircle, MessageCircle } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { workshops } from "../data/workshopData";
import { useMemo } from "react";

export default function SuccessPage() {
  const searchParams = useSearchParams();

  const workshop = useMemo(() => {
    const slug = searchParams.get("slug");
    if (!slug) return null;

    return workshops.find((w) => w.slug === slug) || null;
  }, [searchParams]);

  return (
    <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center px-6">
      <div className="max-w-md w-full bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-8 text-center shadow-[0_20px_60px_-10px_rgba(0,0,0,0.7)]">

        <CheckCircle className="text-green-400 mx-auto mb-4" size={60} />

        <h1 className="text-2xl font-bold">
          🎉 Registration Successful
        </h1>

        <p className="text-slate-300 mt-3">
          You have successfully registered for the workshop.
        </p>

        {workshop?.title && (
          <p className="text-cyan-400 mt-2 text-sm font-medium">
            Workshop: {workshop.title}
          </p>
        )}

        <p className="text-slate-400 mt-4 text-sm">
          You will receive further details via email shortly.
        </p>

        {/* WhatsApp Notice */}
        <div className="mt-6 text-green-300 text-sm bg-green-500/5 border border-green-500/20 rounded-xl px-4 py-3">
          👉 Join WhatsApp group for updates & meeting links
        </div>

        {/* WhatsApp Button */}
        {workshop?.whatsappLink ? (
          <a
            href={workshop.whatsappLink}
            target="_blank"
            rel="noopener noreferrer"
            className="block mt-4"
          >
            <button className="w-full flex items-center justify-center gap-2 py-3 rounded-lg bg-green-600 hover:bg-green-500 text-white font-medium transition">
              <MessageCircle size={18} />
              Join WhatsApp Group
            </button>
          </a>
        ) : (
          <p className="text-yellow-400 text-sm mt-4">
            WhatsApp group link will be shared shortly.
          </p>
        )}

        <Link
          href="/workshops"
          className="inline-block mt-6 px-6 py-3 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-500 hover:opacity-90 transition"
        >
          Explore More Workshops
        </Link>
      </div>
    </div>
  );
}