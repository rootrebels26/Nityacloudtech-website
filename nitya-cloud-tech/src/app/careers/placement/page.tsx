"use client";

import { motion } from "framer-motion";
import {
  GraduationCap,
  Users,
  Brain,
  Award,
  Briefcase,
  Target,
  BookOpen,
  
  Sparkles,
  Rocket,
  
} from "lucide-react";
import Footer from "@/Components/Footer";
import PlacementForm from "./placementform/page";

export default function PlacementPortal() {
  return (
    <>
      <main className="bg-white min-h-screen relative overflow-hidden flex flex-col pt-20 pb-24">

        {/* Decorative blurred background element */}
        <div className="absolute top-[-10%] right-[-5%] w-[50%] h-[50%] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none opacity-40" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-500/5 rounded-full blur-[100px] pointer-events-none opacity-30" />

        <div className="max-w-7xl mx-auto px-6 relative z-10 w-full">
          {/* HERO */}
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="text-center mb-20 pt-10"
          >
            <div className="inline-flex items-center gap-2 px-6 py-2 rounded-full bg-blue-50 border border-blue-100 text-xs font-bold uppercase tracking-widest text-blue-600 mb-6 shadow-sm">
              <Sparkles size={16} />
              Placement Success Program
            </div>

            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight mb-6">
              Build Your Career With <br />
              <span className="text-blue-600">Nitya CloudTech</span>
            </h1>

            <p className="text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed font-medium">
              Live projects • Expert mentorship • Interview preparation • 100% placement support designed for the next generation of software engineers.
            </p>

            {/* Stats */}
            <div className="grid md:grid-cols-3 gap-8 mt-16 max-w-4xl mx-auto">
              <StatCard icon={<Users size={24} />} title="1000+" desc="Active Learners" />
              <StatCard icon={<Target size={24} />} title="100%" desc="Placement Assistance" />
              <StatCard icon={<GraduationCap size={24} />} title="Live Classes" desc="Expert Instruction" />
            </div>
          </motion.div>

          {/* CONTENT GRID */}
          <div>
      
      <PlacementForm />
  

            {/* Features */}
            <div className="lg:col-span-12 grid md:grid-cols-2 lg:grid-cols-3 gap-6 pt-10">
              <FeatureCard
                icon={<Brain />}
                title="1:1 Expert Sessions"
                text="Personalized mentorship with industry experts from top tech companies."
              />

              <FeatureCard
                icon={<Award />}
                title="Expert Faculty"
                text="Learn from 8+ years industry experienced trainers and software architects."
              />

              <FeatureCard
                icon={<Briefcase />}
                title="Career Coaching"
                text="Comprehensive resume reviews, LinkedIn optimization, and mock interview prep."
              />

              <FeatureCard
                icon={<BookOpen />}
                title="Live Industry Projects"
                text="Build a strong portfolio by working on real-world industry business problems."
              />

              <FeatureCard
                icon={<Rocket />}
                title="Rapid Career Growth"
                text="Transition from student to professional with our industry-ready training."
              />
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

/* COMPONENTS */

function StatCard({
  icon,
  title,
  desc,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <motion.div
      whileHover={{ y: -8 }}
      className="p-8 rounded-3xl bg-white border border-slate-100 shadow-[0_15px_40px_rgba(0,0,0,0.03)] group transition-all duration-300 hover:shadow-[0_30px_70px_rgba(0,0,0,0.06)] hover:border-blue-100"
    >
      <div className="flex justify-center mb-4 text-blue-600 group-hover:scale-110 transition-transform">{icon}</div>
      <h3 className="text-3xl font-black text-slate-900 mb-1 tracking-tight">{title}</h3>
      <p className="text-slate-500 font-bold text-xs tracking-wide uppercase">{desc}</p>
    </motion.div>
  );
}

function FeatureCard({
  icon,
  title,
  text,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  return (
    <motion.div
      whileHover={{ y: -5 }}
      className="p-6 rounded-2xl bg-white border border-slate-100 shadow-[0_12px_35px_rgba(0,0,0,0.02)] hover:shadow-[0_25px_60px_rgba(0,0,0,0.05)] transition-all duration-300 group hover:border-blue-100"
    >
      <div className="flex items-center gap-4 mb-4">
        <div className="w-12 h-12 rounded-xl bg-slate-900 flex items-center justify-center text-white group-hover:bg-blue-600 transition-all duration-300 shadow-md">
          {icon}
        </div>
        <h3 className="text-xl font-bold text-slate-900 tracking-tight">{title}</h3>
      </div>
      <p className="text-slate-500 font-medium leading-relaxed text-sm">{text}</p>
    </motion.div>
  );
}