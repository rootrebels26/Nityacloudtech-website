"use client";

import { Star } from "lucide-react";
import SkeletonImage from "@/Components/SkeletonImage";
import { CanvasSectionHeader } from "@/Components/y2k/Y2KPrimitives";

const testimonials = [
  {
    name: "Bhoomika Batham",
    track: "Data Analytics & BI",
    avatar: "/images/testinomial/studentt1.webp",
    quote:
      "Every module focused on practical queries and dashboard modeling instead of passive slides. The mentor reviews helped me polish my portfolio.",
  },
  {
    name: "Sakshi Ambule",
    track: "Cloud Data Engineering",
    avatar: "/images/testinomial/studentt2.webp",
    quote:
      "Building lakehouse pipelines step by step made complex cloud concepts clear. Mock interviews gave me real clarity on what hiring teams expect.",
  },
  {
    name: "Roshani Bhagat",
    track: "Microsoft Fabric & SQL",
    avatar: "/images/testinomial/studentt3.webp",
    quote:
      "The instructors debugged our notebooks live and walked through architecture trade-offs. It felt like working inside an engineering team.",
  },
];

export default function TestimonialsSection() {
  const repeated = [...testimonials, ...testimonials];

  return (
    <section className="overflow-hidden border-t border-[#E5E7EB] bg-[#F8FAFC] py-14 lg:py-20">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <CanvasSectionHeader
          eyebrow="Trusted By Learners"
          title="What Our Learners Say"
          subtitle="Direct feedback from cohort participants."
          align="center"
        />
      </div>

      {/* Mobile Swipeable Cards (no mid-word clipping) */}
      <div className="mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 scrollbar-hide md:hidden">
        {testimonials.map((item) => (
          <article
            key={item.name}
            className="y2k-card flex w-[calc(100vw-2.5rem)] max-w-[340px] shrink-0 snap-center flex-col justify-between p-5"
          >
            <div>
              <div className="flex items-center gap-1">
                {Array.from({ length: 5 }).map((_, starIdx) => (
                  <Star
                    key={starIdx}
                    className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]"
                  />
                ))}
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#4B5563]">
                &ldquo;{item.quote}&rdquo;
              </p>
            </div>

            <div className="mt-5 flex items-center gap-3 border-t border-[#E5E7EB] pt-4">
              <SkeletonImage
                src={item.avatar}
                alt={item.name}
                wrapperClassName="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border border-[#E5E7EB]"
                className="h-10 w-10 object-cover"
              />
              <div>
                <p className="text-sm font-bold text-[#202658]">{item.name}</p>
                <p className="text-xs font-medium text-[#64748B]">
                  {item.track}
                </p>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Desktop Marquee */}
      <div className="mt-10 hidden overflow-hidden md:block">
        <div className="marquee-track flex w-max gap-5 px-5">
          {repeated.map((item, idx) => (
            <article
              key={`${item.name}-${idx}`}
              className="y2k-card flex w-[340px] shrink-0 flex-col justify-between p-6"
            >
              <div>
                <div className="flex items-center gap-1">
                  {Array.from({ length: 5 }).map((_, starIdx) => (
                    <Star
                      key={starIdx}
                      className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]"
                    />
                  ))}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-[#4B5563]">
                  &ldquo;{item.quote}&rdquo;
                </p>
              </div>

              <div className="mt-6 flex items-center gap-3 border-t border-[#E5E7EB] pt-4">
                <SkeletonImage
                  src={item.avatar}
                  alt={item.name}
                  wrapperClassName="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border border-[#E5E7EB]"
                  className="h-10 w-10 object-cover"
                />
                <div>
                  <p className="text-sm font-bold text-[#202658]">{item.name}</p>
                  <p className="text-xs font-medium text-[#64748B]">
                    {item.track}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
