"use client";

import { motion } from "framer-motion";
import {
  CheckCircle2,
  Rocket,
  Clock,
  ShieldCheck,
  Handshake,
} from "lucide-react";

const whyChooseData = [
  {
    icon: Rocket,
    title: "Comprehensive Training Programs",
    description:
      "Hands-on training in Azure, AWS, Data Engineering, and AI aligned with industry standards.",
  },
  {
    icon: Clock,
    title: "Industry-Relevant Curriculum",
    description:
      "Designed with real-world use cases and practical projects to prepare students for job roles.",
  },
  {
    icon: ShieldCheck,
    title: "Expert Instructors",
    description:
      "Learn from experienced professionals with real industry exposure.",
  },
  {
    icon: CheckCircle2,
    title: "Job Placement Assistance",
    description:
      "Career guidance, interview preparation, and hiring support to help students secure jobs.",
  },
  {
    icon: Handshake,
    title: "Flexible Learning Options",
    description:
      "Online and hybrid learning modes designed for convenience and accessibility.",
  },
];

export default function WhyChooseSection() {
  return (
    <section id="aboutus" className="relative py-24 text-white scroll-mt-20">
      
      {/* Background */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(59,130,246,0.15),transparent_25%),radial-gradient(circle_at_bottom_right,rgba(34,211,238,0.08),transparent_25%)]" />
      <div className="absolute top-[-10%] left-[-5%] w-[35%] h-[35%] bg-blue-500/10 blur-3xl rounded-full" />
      <div className="absolute bottom-[-10%] right-[-5%] w-[35%] h-[35%] bg-blue-400/10 blur-3xl rounded-full" />

      <div className="relative max-w-7xl mx-auto px-6">
        <div className="grid lg:grid-cols-12 gap-16 lg:gap-12">

          {/* LEFT */}
          <div className="lg:col-span-5 flex flex-col justify-start lg:pt-8">
            
            {/* 🔥 Heading FIX */}
           <h2 className="text-3xl md:text-5xl font-extrabold text-slate-300 leading-tight">
            Why Choose{" "}
            <span className="text-blue-400">Nitya CloudTech?</span>
          </h2>
            <p className="section-description leading-relaxed mb-6 text-white">
              We combine practical learning, expert mentorship, and industry alignment to ensure students are career-ready.
            </p>

            <p className="section-description leading-relaxed mb-6 text-white">
              Delivering scalable computing training that automates workflows, boosts technical efficiency, and accelerates your career growth.
            </p>

            <div className="grid grid-cols-2 gap-4">
              
              {/* Stat 1 */}
              <div className="bg-white/[0.04] border border-white/10 rounded-xl py-8 px-4 backdrop-blur-xl flex flex-col items-center justify-center text-center transition hover:border-blue-400/30 hover:shadow-[0_10px_30px_rgba(34,211,238,0.1)]">
                <span className="text-3xl lg:text-4xl font-extrabold text-white mb-2">
                  100%
                </span>
                <span className="text-sm text-white font-medium">
                  Placement Support
                </span>
              </div>

              {/* Stat 2 */}
              <div className="bg-white/[0.04] border border-white/10 rounded-xl py-8 px-4 backdrop-blur-xl flex flex-col items-center justify-center text-center transition hover:border-blue-400/30 hover:shadow-[0_10px_30px_rgba(34,211,238,0.1)]">
                <span className="text-3xl lg:text-4xl font-extrabold text-white mb-2">
                  2+
                </span>
                <span className="text-sm text-white font-medium">
                  Hands-on Projects
                </span>
              </div>

            </div>
          </div>

          {/* RIGHT */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            {whyChooseData.map((item, index) => {
              const Icon = item.icon;

              return (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: 20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, margin: "-50px" }}
                  transition={{
                    delay: index * 0.1,
                    duration: 0.5,
                    ease: "easeOut",
                  }}
                  className="bg-white/[0.04] border border-white/10 rounded-[0.5rem] p-5 flex items-start sm:items-center gap-5 backdrop-blur-xl transition-all duration-300 hover:border-blue-400/30 hover:shadow-[0_10px_30px_rgba(34,211,238,0.1)]"
                >
                  <div className="flex-shrink-0 w-[42px] h-[42px] bg-white/[0.05] rounded-full flex items-center justify-center text-blue-400 mt-1 sm:mt-0">
                    <Icon size={18} strokeWidth={2.5} />
                  </div>

                  <div>
                    <h3 className="text-[1.05rem] font-bold text-white mb-1">
                      {item.title}
                    </h3>
                    <p className="text-[0.9rem] text-white leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>

        </div>
      </div>
    </section>
  );
}