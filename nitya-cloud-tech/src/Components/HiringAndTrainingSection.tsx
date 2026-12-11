"use client";

import Image from "next/image";
import { motion } from "framer-motion";

export default function HiringAndTrainingSection() {
  const partners = [
    { src: "/images/partners/kds.svg", width: 280 },
    { src: "/images/partners/deosi.webp", width: 300 },
  ];

  const colleges = [
    { src: "/images/colleges/colleges1.webp", width: 180 },
    { src: "/images/colleges/colleges2.webp", width: 180 },
    { src: "/images/colleges/college3.webp", width: 180 },
  ];

  return (
    <section className="relative overflow-hidden py-24 text-white">
      {/* Background Decor */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(59,130,246,0.14),transparent_25%),radial-gradient(circle_at_bottom_right,rgba(34,211,238,0.08),transparent_25%)]" />
      <div className="absolute top-0 right-0 h-[500px] w-[500px] rounded-full bg-blue-600/10 blur-[120px] opacity-30" />
      <div className="absolute bottom-0 left-0 h-[400px] w-[400px] rounded-full bg-indigo-500/10 blur-[100px] opacity-20" />

      <div className="relative z-10 mx-auto max-w-7xl space-y-28 px-6">
        {/* Hiring Partners Block */}
        <div className="grid items-center gap-16 lg:grid-cols-2">
          {/* Left Logo Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="relative overflow-hidden rounded-[2.5rem] border border-white/10 bg-white/[0.04] p-8 shadow-[0_10px_40px_rgba(0,0,0,0.35)] backdrop-blur-xl md:p-12"
          >
            {/* Glow */}
            <div className="absolute -top-10 -right-10 h-32 w-32 rounded-full bg-blue-500/10 blur-3xl" />

            {/* Fade Edges */}
            <div className="pointer-events-none absolute left-0 top-0 z-10 h-full w-24 bg-gradient-to-r from-[#07111f] to-transparent" />
            <div className="pointer-events-none absolute right-0 top-0 z-10 h-full w-24 bg-gradient-to-l from-[#07111f] to-transparent" />

            <div className="flex items-center overflow-hidden">
              <motion.div
                animate={{ x: ["0%", "-50%"] }}
                transition={{
                  duration: 15,
                  repeat: Infinity,
                  ease: "linear",
                }}
                className="flex items-center gap-10 py-4"
              >
                {[1, 2, 3, 4, 5, 6].map((set) => (
                  <div key={set} className="flex shrink-0 gap-10">
                    {partners.map((partner, idx) => (
                      <Image
                        key={`${set}-${idx}`}
                        src={partner.src}
                        alt={`Partner ${idx + 1}`}
                        width={partner.width}
                        height={90}
                        className="h-16 object-contain transition-opacity duration-300"
                      />
                    ))}
                  </div>
                ))}
              </motion.div>
            </div>
          </motion.div>

          {/* Right Content */}
          <div className="flex items-start gap-8">
            <div className="gradient-primary min-h-[140px] w-2 shrink-0 rounded-full" />
            <div>
              <h2 className="mb-6 text-4xl font-bold tracking-tight text-white md:text-5xl">
                Hiring <span className="text-blue-400">Partners</span>
              </h2>
              <p className="max-w-lg text-lg font-medium leading-relaxed text-slate-300">
                Our students were hired by leading companies across industries.
                We trained and prepared them through structured programs before
                referring them for interviews.
              </p>
            </div>
          </div>
        </div>

        {/* College Training Block */}
        <div className="grid items-center gap-16 lg:grid-cols-2">
          {/* Left Content */}
          <div className="order-2 flex items-start gap-8 lg:order-1">
            <div className="gradient-primary min-h-[140px] w-2 shrink-0 rounded-full" />
            <div>
              <h2 className="mb-6 text-4xl font-bold tracking-tight text-white md:text-5xl">
                College Training{" "}
                <span className="text-blue-400">
                  Programs
                </span>
              </h2>
              <p className="max-w-lg text-lg font-medium leading-relaxed text-slate-300">
                We have trained college students from various parts of the
                country and helped them build confidence through structured
                interview preparation programs.
              </p>
            </div>
          </div>

          {/* Right Logo Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="order-1 relative overflow-hidden rounded-[2.5rem] border border-white/10 bg-white/[0.04] p-8 shadow-[0_10px_40px_rgba(0,0,0,0.35)] backdrop-blur-xl md:p-12 lg:order-2"
          >
            {/* Glow */}
            <div className="absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-cyan-400/10 blur-3xl" />

            {/* Fade Edges */}
            <div className="pointer-events-none absolute left-0 top-0 z-10 h-full w-24 bg-gradient-to-r from-[#07111f] to-transparent" />
            <div className="pointer-events-none absolute right-0 top-0 z-10 h-full w-24 bg-gradient-to-l from-[#07111f] to-transparent" />

            <div className="flex items-center overflow-hidden">
              <motion.div
                animate={{ x: ["0%", "-50%"] }}
                transition={{
                  duration: 15,
                  repeat: Infinity,
                  ease: "linear",
                }}
                className="flex items-center gap-10 py-4"
              >
                {[1, 2, 3, 4, 5, 6].map((set) => (
                  <div key={set} className="flex shrink-0 gap-10">
                    {colleges.map((college, idx) => (
                      <Image
                        key={`${set}-${idx}`}
                        src={college.src}
                        alt={`College ${idx + 1}`}
                        width={college.width}
                        height={90}
                        className="h-16 object-contain transition-opacity duration-300"
                      />
                    ))}
                  </div>
                ))}
              </motion.div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}