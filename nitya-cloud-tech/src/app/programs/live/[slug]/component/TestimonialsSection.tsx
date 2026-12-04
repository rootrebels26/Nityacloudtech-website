"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Star, User, Quote } from "lucide-react";
import { testimonialsData } from "../../data/testimonialsData";
import { useRouter } from "next/navigation";

interface Props {
  slug: string;
}

interface Review {
  name: string;
  role: string;
  message: string;
  rating: number;
}

export default function TestimonialsSection({ slug }: Props) {
  const router = useRouter();

  const [testimonials] = useState<Review[]>(testimonialsData[slug] || []);

  const scrollItems = useMemo(
    () => [...testimonials, ...testimonials],
    [testimonials]
  );

  if (testimonials.length === 0) return null;

  return (
    <section className="relative overflow-hidden border-t border-gray-200 bg-gray-50 py-16 sm:py-20 lg:py-24">
      {/* Background */}
      <div className="pointer-events-none absolute left-[-20%] top-[-10%] h-[220px] w-[220px] rounded-full bg-blue-600/5 blur-[80px] opacity-40 sm:h-[300px] sm:w-[300px] lg:left-[-10%] lg:top-[-15%] lg:h-[60%] lg:w-[60%] lg:blur-[120px]" />
      <div className="pointer-events-none absolute bottom-[-10%] right-[-20%] h-[220px] w-[220px] rounded-full bg-indigo-600/5 blur-[80px] opacity-30 sm:h-[300px] sm:w-[300px] lg:bottom-[-15%] lg:right-[-10%] lg:h-[60%] lg:w-[60%] lg:blur-[120px]" />

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
        {/* Heading */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          viewport={{ once: true, amount: 0.2 }}
          className="mx-auto mb-10 max-w-2xl text-center sm:mb-12 lg:mb-16"
        >
          <h2 className="text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl lg:text-5xl">
            What Our <span className="text-blue-600">Learners</span> Say
          </h2>
          <p className="mt-3 text-sm text-gray-500 sm:mt-4 sm:text-base lg:text-lg">
            Real feedback from students who transformed their careers with
            Nitya CloudTech
          </p>
        </motion.div>

        {/* Mobile / small screens */}
        <div className="md:hidden">
          <div className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory scrollbar-hide">
            {testimonials.map((t, i) => (
              <div
                key={i}
                className="snap-start min-w-[85%] rounded-[1.25rem] border border-gray-200 bg-gradient-to-br from-white to-gray-50 p-5 shadow-md"
              >
                <div className="mb-4 flex items-center gap-1">
                  {Array.from({ length: t.rating }).map((_, idx) => (
                    <Star key={idx} size={16} className="text-yellow-400" />
                  ))}
                  {Array.from({ length: 5 - t.rating }).map((_, idx) => (
                    <Star key={idx} size={16} className="text-gray-300" />
                  ))}
                </div>

                <p className="flex items-start gap-2 text-sm italic leading-relaxed text-gray-700">
                  <Quote className="mt-1 h-4 w-4 flex-shrink-0 text-blue-600" />
                  {t.message}
                </p>

                <div className="mt-5 flex items-center gap-3 border-t border-gray-100 pt-4">
                  <User className="h-5 w-5 flex-shrink-0 text-blue-600" />
                  <div className="flex flex-col">
                    <h3 className="text-base font-semibold text-gray-900">
                      {t.name}
                    </h3>
                    <p className="text-xs uppercase tracking-wide text-blue-600">
                      {t.role}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Desktop / tablet marquee */}
        <div className="relative hidden overflow-hidden md:block group">
          <div className="pointer-events-none absolute left-0 top-0 z-10 h-full w-10 bg-gradient-to-r from-gray-50 to-transparent lg:w-20" />
          <div className="pointer-events-none absolute right-0 top-0 z-10 h-full w-10 bg-gradient-to-l from-gray-50 to-transparent lg:w-20" />

          <motion.div
            className="flex gap-5 lg:gap-6"
            animate={{ x: ["0%", "-50%"] }}
            transition={{
              repeat: Infinity,
              duration: 22,
              ease: "linear",
            }}
          >
            {scrollItems.map((t, i) => (
              <div
                key={i}
                className="flex min-w-[280px] lg:min-w-[320px] flex-col justify-between rounded-[1.5rem] border border-gray-200 bg-gradient-to-br from-white to-gray-50 p-6 shadow-md transition-transform duration-300 hover:-translate-y-1 hover:shadow-xl"
              >
                <div className="mb-4 flex items-center gap-1">
                  {Array.from({ length: t.rating }).map((_, idx) => (
                    <Star key={idx} size={16} className="text-yellow-400" />
                  ))}
                  {Array.from({ length: 5 - t.rating }).map((_, idx) => (
                    <Star key={idx} size={16} className="text-gray-300" />
                  ))}
                </div>

                <p className="flex flex-grow items-start gap-2 text-sm italic leading-relaxed text-gray-700 lg:text-[15px]">
                  <Quote className="mt-1 h-4 w-4 flex-shrink-0 text-blue-600" />
                  {t.message}
                </p>

                <div className="mt-6 flex items-center gap-3 border-t border-gray-100 pt-4">
                  <User className="h-5 w-5 flex-shrink-0 text-blue-600 lg:h-6 lg:w-6" />
                  <div className="flex flex-col">
                    <h3 className="text-base font-semibold text-gray-900 lg:text-lg">
                      {t.name}
                    </h3>
                    <p className="text-xs uppercase tracking-wide text-blue-600 lg:text-sm">
                      {t.role}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </motion.div>
        </div>

        {/* Button */}
        <div className="mt-8 text-center sm:mt-10 lg:mt-12">
          <button
            onClick={() => router.push(`/programs/live/${slug}/reviews`)}
            className="mx-auto inline-flex items-center gap-2 rounded-full bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition-all hover:bg-blue-700 sm:px-6 sm:py-3 sm:text-base"
          >
            <Star className="h-4 w-4 text-yellow-400 sm:h-5 sm:w-5" />
            Share Your Experience
          </button>
        </div>
      </div>
    </section>
  );
}