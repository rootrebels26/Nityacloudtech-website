"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  Award,
  FileText,
  BookOpen,
  Briefcase,
  Users,
  Target,
  FolderKanban,
  Sparkles,
  ArrowRight
} from "lucide-react";
import Footer from "@/Components/Footer";

const benefits = [
  {
    icon: Award,
    title: "Internship Certification",
    desc: "Receive an industry-recognized certificate after successful completion of the internship.",
  },
  {
    icon: FileText,
    title: "Experience Letter",
    desc: "Official experience letter validating your practical industry exposure.",
  },
  {
    icon: BookOpen,
    title: "Comprehensive Skill Development",
    desc: "Develop practical knowledge through real-world tasks and guided learning.",
  },
  {
    icon: Briefcase,
    title: "Resume Enhancement",
    desc: "Build strong resume credibility with verified internship experience.",
  },
  {
    icon: Users,
    title: "GD & HR Mock Interview Sessions",
    desc: "Prepare for job interviews through mock group discussions and HR rounds.",
  },
  {
    icon: Target,
    title: "100% Placement Assistance",
    desc: "Dedicated support to help you connect with companies and job opportunities.",
  },
  {
    icon: FolderKanban,
    title: "Major & Minor Projects",
    desc: "Work on practical projects to strengthen your portfolio and skills.",
  },
];

export default function InternshipBenefits() {
  return (
    <>
      <main className="bg-white min-h-screen relative overflow-hidden flex flex-col pt-20 pb-24">

        {/* Decorative blurred background element */}
        <div className="absolute top-[-10%] right-[-5%] w-[50%] h-[50%] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none opacity-40" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-500/5 rounded-full blur-[100px] pointer-events-none opacity-30" />

        <div className="max-w-7xl mx-auto px-6 w-full relative z-10">
          {/* Heading */}
          <div className="text-center mb-20 pt-10">
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <div className="inline-flex items-center gap-2 px-6 py-2 rounded-full bg-blue-50 border border-blue-100 text-xs font-bold uppercase tracking-widest text-blue-600 mb-6 shadow-sm">
                <Sparkles size={16} />
                Career Starter
              </div>
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight mb-6">
                Internship <span className="text-blue-600">Benefits</span> & Roadmap
              </h1>
              <p className="text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed font-medium">
                Our internship program is designed to provide hands-on exposure, career preparation, and industry-ready skills that help you launch your professional journey.
              </p>
            </motion.div>
          </div>

          {/* Benefits Grid */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {benefits.map((benefit, index) => {
              const Icon = benefit.icon;

              return (
                <motion.div
                  key={benefit.title}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                  whileHover={{ y: -5 }}
                  className="group bg-white rounded-3xl p-8 hover:bg-slate-50 transition-all duration-300 border border-slate-100 shadow-[0_15px_45px_rgba(0,0,0,0.03)] hover:shadow-[0_45px_80px_rgba(0,0,0,0.06)] flex flex-col hover:border-blue-100"
                >
                  <div className="w-12 h-12 rounded-xl bg-slate-900 flex items-center justify-center mb-6 group-hover:bg-blue-600 transition-colors duration-300 shadow-md">
                    <Icon className="text-white transition-colors duration-300" size={24} />
                  </div>

                  <h3 className="text-xl font-bold text-slate-900 mb-4 tracking-tight">
                    {benefit.title}
                  </h3>

                  <p className="text-slate-500 text-sm leading-relaxed font-medium">
                    {benefit.desc}
                  </p>
                </motion.div>
              );
            })}
          </div>

          {/* CTA Button */}
          <div className="flex justify-center mt-20">
            <Link href="/careers/internship/internshipform">
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="inline-flex items-center justify-center gap-3 px-10 py-5 rounded-2xl font-bold text-white bg-slate-900 shadow-lg shadow-slate-900/10 transition-all uppercase tracking-widest text-sm hover:bg-blue-600"
              >
                Apply For Internship
                <ArrowRight size={20} />
              </motion.button>
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}