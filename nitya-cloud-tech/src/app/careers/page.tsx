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
                  className="group bg-white rounded-3xl p-8 hover:bg-slate-50 transition-all duration-300 border border-slate-100 shadow-[0_15px_45px_rgba(0,0,0,0.03)] hover:shadow-[0_45px_80px_rgba(0,0,0,0.06)] flex flex-col h-full hover:border-blue-100"
                >
                  <div className="w-12 h-12 rounded-xl bg-slate-900 flex items-center justify-center mb-6 group-hover:bg-blue-600 transition-colors duration-300 shadow-lg">
                    <Icon className="text-white" size={24} strokeWidth={2.5} />
                  </div>

                  <h2 className="text-2xl font-bold text-slate-900 mb-4 tracking-tight">
                    {item.title}
                  </h2>

                  <p className="text-slate-500 text-sm mb-8 leading-relaxed flex-grow font-medium">
                    {item.description}
                  </p>

                  <Link
                    href={item.link}
                    className="inline-flex items-center justify-center gap-2 px-6 py-4 rounded-2xl font-bold text-white bg-slate-900 group-hover:bg-blue-600 transition-colors shadow-lg shadow-slate-900/10 uppercase tracking-widest text-xs"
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