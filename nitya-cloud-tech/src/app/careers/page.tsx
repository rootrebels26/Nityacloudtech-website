"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles, Briefcase, GraduationCap, Users } from "lucide-react";
import Footer from "@/Components/Footer";

const careerOptions = [
  {
    title: "Internship Program",
    description:
      "Gain real-world experience by working on live industry projects with mentorship from experienced engineers.",
    icon: GraduationCap,
    link: "/careers/internship",
  },
  {
    title: "Placement Support",
    description:
      "Our placement assistance helps you prepare for interviews, build your portfolio, and connect with hiring companies.",
    icon: Users,
    link: "/careers/placement",
  },
  {
    title: "Work Opportunities",
    description:
      "Explore professional opportunities to collaborate with our team on innovative AI, Cloud and Data projects.",
    icon: Briefcase,
    link: "/careers/work-opportunity",
  },
];

export default function CareersPage() {
  return (
    <>
      <main className="bg-white min-h-screen relative overflow-hidden flex flex-col pt-5 pb-24">

        {/* Background Blur */}
        <div className="absolute top-[-10%] right-[-5%] w-[50%] h-[50%] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none opacity-40" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-500/5 rounded-full blur-[100px] pointer-events-none opacity-30" />

        <div className="max-w-7xl mx-auto px-6 w-full relative z-10">

          {/* Header */}
          <div className="text-center mb-20 pt-10">
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <div className="inline-flex items-center gap-2 px-6 py-2 rounded-full bg-blue-50 border border-blue-100 text-xs font-bold uppercase tracking-widest text-blue-600 mb-6 shadow-sm">
                <Sparkles size={16} />
                Career Opportunities
              </div>

              <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight mb-6">
                Build Your <span className="text-blue-600">Career</span> With Us
              </h1>

              <p className="text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed font-medium">
                Whether you&apos;re a student, graduate, or a professional,
                explore opportunities to learn, grow and work with Nitya
                CloudTech.
              </p>
            </motion.div>
          </div>

          {/* Career Cards */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {careerOptions.map((item, index) => {
              const Icon = item.icon;

              return (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                  whileHover={{ y: -8 }}
                  className="y2k-card group flex h-full flex-col p-8 transition-all duration-300"
                >
                  <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl border-[1.5px] border-[#111111] bg-[#F3ECFF] text-[#111111] transition-colors duration-300 group-hover:bg-[#7CFF00]">
                    <Icon className="text-[#111111]" size={24} strokeWidth={2.5} />
                  </div>

                  <h2 className="font-jakarta mb-4 text-2xl font-extrabold tracking-tight text-[#111111]">
                    {item.title}
                  </h2>

                  <p className="mb-8 flex-grow text-sm font-medium leading-relaxed text-[#4A4A5A]">
                    {item.description}
                  </p>

                  <Link
                    href={item.link}
                    className="y2k-btn-accent inline-flex items-center justify-center gap-2 px-6 py-3.5 text-xs uppercase tracking-wider"
                  >
                    Visit Page
                    <ArrowRight
                      size={18}
                      className="group-hover:translate-x-1 transition-transform"
                    />
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}