"use client";

import { Star } from "lucide-react";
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
    <section className="overflow-hidden border-t-[1.5px] border-[#111111] py-14 lg:py-16">
      <div className="mx-auto max-w-[1140px] px-5 sm:px-8">
        <CanvasSectionHeader
          eyebrow="Learner Feedback"
          title="what our learners say"
          tag="(reviews)"
          subtitle="Direct feedback from cohort participants."
          align="center"
        />
      </div>

      <div className="mt-10 overflow-hidden">
        <div className="marquee-track flex w-max gap-5 px-5">
          {repeated.map((item, idx) => (
            <article
              key={`${item.name}-${idx}`}
              className="y2k-card flex w-[320px] shrink-0 flex-col justify-between p-6"
            >
              <div>
                <div className="flex items-center gap-1">
                  {Array.from({ length: 5 }).map((_, starIdx) => (
                    <Star
                      key={starIdx}
                      className="h-3.5 w-3.5 fill-[#7CFF00] text-[#111111]"
                    />
                  ))}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-[#4A4A5A]">
                  &ldquo;{item.quote}&rdquo;
                </p>
              </div>

              <div className="mt-6 flex items-center gap-3 border-t border-[#111111]/15 pt-4">
                <img
                  src={item.avatar}
                  alt={item.name}
                  className="h-10 w-10 rounded-full border border-[#111111] object-cover"
                />
                <div>
                  <p className="font-jakarta text-sm font-extrabold text-[#111111]">
                    {item.name}
                  </p>
                  <p className="font-y2k-mono text-[10px] font-bold uppercase tracking-wider text-[#4A4A5A]">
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
