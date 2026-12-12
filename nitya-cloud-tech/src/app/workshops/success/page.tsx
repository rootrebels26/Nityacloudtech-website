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
    <div className="flex min-h-screen items-center justify-center bg-[#FAF8FF] px-6 text-[#111111] y2k-artboard-grid">
      <div className="y2k-card w-full max-w-md p-8 text-center">

        <CheckCircle className="mx-auto mb-4 text-[#16A34A]" size={60} />

        <h1 className="font-jakarta text-2xl font-extrabold text-[#111111]">
          Registration Successful
        </h1>

        <p className="mt-3 text-[#4A4A5A]">
          You have successfully registered for the workshop.
        </p>

        {workshop?.title && (
          <p className="mt-2 text-sm font-bold text-[#6D28D9]">
            Workshop: {workshop.title}
          </p>
        )}

        <p className="mt-4 text-sm text-[#4A4A5A]">
          You will receive further details via email shortly.
        </p>

        {/* WhatsApp Notice */}
        <div className="mt-6 rounded-xl border border-[#111111] bg-[#7CFF00]/25 px-4 py-3 text-sm font-semibold text-[#111111]">
          Join WhatsApp group for updates &amp; meeting links
        </div>

        {/* WhatsApp Button */}
        {workshop?.whatsappLink ? (
          <a
            href={workshop.whatsappLink}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 block"
          >
            <button className="y2k-btn-accent flex w-full items-center justify-center gap-2 py-3 text-sm">
              <MessageCircle size={18} />
              Join WhatsApp Group
            </button>
          </a>
        ) : (
          <p className="mt-4 text-sm font-medium text-[#B45309]">
            WhatsApp group link will be shared shortly.
          </p>
        )}

        <Link
          href="/workshops"
          className="y2k-btn-secondary mt-6 inline-block px-6 py-3 text-sm"
        >
          Explore More Workshops
        </Link>
      </div>
    </div>
  );
}