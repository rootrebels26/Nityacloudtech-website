"use client";

import { motion } from "framer-motion";
import {
  Crown,
  Sparkles,
  Users,
  CheckCircle2,
  Star,
  ArrowRight
} from "lucide-react";
import Link from "next/link";
import Footer from "@/Components/Footer";

interface PricingFeatureProps {
  title: string;
  price: string;
  features: string[];
  icon: React.ReactNode;
  isPremium?: boolean;
}

export default function WorkOpportunities() {
  return (
    <>
      <main className="bg-white min-h-screen relative overflow-hidden flex flex-col pt-20 pb-24">

        {/* Decorative blurred background element */}
        <div className="absolute top-[-10%] right-[-5%] w-[50%] h-[50%] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none opacity-40" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-500/5 rounded-full blur-[100px] pointer-events-none opacity-30" />

        <div className="max-w-6xl mx-auto px-6 relative z-10 w-full">
          {/* Header */}
          <div className="text-center mb-20 pt-10">
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <div className="inline-flex items-center gap-2 px-6 py-2 rounded-full bg-blue-50 border border-blue-100 text-xs font-bold uppercase tracking-widest text-blue-600 mb-6 shadow-sm">
                <Sparkles size={16} />
                Premium Recruitment Portal
              </div>

              <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight mb-6">
                Register at <br />
                <span className="text-blue-600">Nitya CloudTech</span>
              </h1>

              <p className="text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed font-medium">
                Premium candidates get priority recruitment visibility for roles in Data Engineering, BI Consulting, and Cloud Infrastructure.
              </p>
            </motion.div>
          </div>

          {/* Pricing Cards */}
          <div className="flex justify-center max-w-5xl mx-auto">
            <div className="grid md:grid-cols-2 gap-8 lg:gap-12 w-full">
              <PricingCard
                title="Standard"
                price="Free"
                features={[
                  "Basic profile registration",
                  "Limited opportunity access",
                  "Community notifications",
                  "Standard job alerts",
                ]}
                icon={<Users size={28} />}
              />

              <PricingCard
                title="Premium"
                price="₹499"
                features={[
                  "Priority recruitment matching",
                  "AI job recommendation engine",
                  "Recruiter visibility boost",
                  "Exclusive premium opportunities",
                  "Profile certification badge",
                  "Direct mentorship access",
                ]}
                icon={<Crown size={28} />}
                isPremium
              />
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

/* CARD COMPONENT */

function PricingCard({
  title,
  price,
  features,
  icon,
  isPremium = false,
}: PricingFeatureProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5 }}
      whileHover={{ y: -10 }}
      className={`
        relative p-10 md:p-12 rounded-[2.5rem] border transition-all duration-300 flex flex-col h-full
        ${isPremium
          ? "bg-slate-900 border-slate-800 shadow-[0_45px_100px_rgba(0,0,0,0.3)] shadow-blue-600/5 ring-4 ring-blue-500/10"
          : "bg-white border-slate-100 shadow-[0_15px_45px_rgba(0,0,0,0.02)] hover:shadow-[0_35px_80px_rgba(0,0,0,0.06)]"
        }
      `}
    >
      {isPremium && (
        <div className="absolute -top-5 left-1/2 -translate-x-1/2 bg-blue-600 text-white text-[10px] font-black px-6 py-2 rounded-full flex items-center gap-2 uppercase tracking-widest shadow-lg shadow-blue-600/30">
          <Star size={14} fill="currentColor" />
          Recommended Plan
        </div>
      )}

      {/* Icon & Title */}
      <div className="flex items-center gap-5 mb-8">
        <div className={`w-16 h-16 rounded-2xl flex items-center justify-center shrink-0 border transition-colors duration-300
          ${isPremium ? "bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-600/20" : "bg-slate-900 text-white border-slate-800 shadow-md"}
        `}>
          {icon}
        </div>
        <div>
          <h3 className={`text-2xl font-bold tracking-tight ${isPremium ? "text-white" : "text-slate-900"}`}>{title}</h3>
          <p className="text-slate-500 font-black text-[10px] uppercase tracking-widest">Recruitment Plan</p>
        </div>
      </div>

      <div className="mb-10 flex items-baseline gap-1">
        <span className={`text-5xl font-black tracking-tighter ${isPremium ? "text-white" : "text-slate-900"}`}>{price}</span>
        {price !== "Free" && <span className="text-slate-500 font-black uppercase text-xs">/one-time</span>}
      </div>

      {/* Features */}
      <div className="space-y-4 mb-12 flex-grow">
        <p className={`font-black text-[10px] uppercase tracking-widest mb-6 ${isPremium ? "text-slate-400" : "text-slate-500"}`}>What&apos;s included:</p>
        <ul className="space-y-4">
          {features.map((item, index) => (
            <li key={index} className="flex items-start gap-4 text-slate-400 font-medium group">
              <CheckCircle2 size={20} className={`shrink-0 mt-0.5 ${isPremium ? "text-blue-400" : "text-blue-600"}`} />
              <span className={`text-[0.95rem] leading-snug transition-colors ${isPremium ? "text-slate-300 group-hover:text-white" : "text-slate-600 group-hover:text-slate-900"}`}>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* CTA */}
       
      <Link href={isPremium ? "/careers/register-premium" : "/careers/register-free"}>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className={`
            w-full py-5 rounded-2xl font-bold flex items-center justify-center gap-2 uppercase text-xs
            ${isPremium
              ? "bg-blue-600 text-white hover:bg-blue-500"
              : "bg-slate-900 text-white hover:bg-blue-600"
            }
          `}
        >
          Get Started Now
          <ArrowRight size={18} />
        </motion.button>
      </Link>
    </motion.div>
  );
}