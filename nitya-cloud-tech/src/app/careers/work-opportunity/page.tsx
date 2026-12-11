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
        relative flex h-full flex-col p-10 transition-all duration-300 md:p-12
        ${isPremium ? "y2k-card-lavender" : "y2k-card"}
      `}
    >
      {isPremium && (
        <div className="font-y2k-mono absolute -top-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border-[1.5px] border-[#111111] bg-[#7CFF00] px-5 py-1.5 text-[10px] font-black uppercase tracking-widest text-[#111111]">
          <Star size={13} fill="currentColor" />
          Recommended Plan
        </div>
      )}

      {/* Icon & Title */}
      <div className="mb-8 flex items-center gap-5">
        <div className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[#111111] transition-colors duration-300
          ${isPremium ? "bg-[#7CFF00] text-[#111111]" : "bg-[#F3ECFF] text-[#111111]"}
        `}>
          {icon}
        </div>
        <div>
          <h3 className="font-jakarta text-2xl font-extrabold tracking-tight text-[#111111]">{title}</h3>
          <p className="font-y2k-mono text-[10px] font-bold uppercase tracking-widest text-[#6D28D9]">Recruitment Plan</p>
        </div>
      </div>

      <div className="mb-10 flex items-baseline gap-1">
        <span className="font-jakarta text-5xl font-black tracking-tighter text-[#111111]">{price}</span>
        {price !== "Free" && <span className="text-xs font-bold uppercase text-[#4A4A5A]">/one-time</span>}
      </div>

      {/* Features */}
      <div className="mb-12 flex-grow space-y-4">
        <p className="font-y2k-mono mb-6 text-[10px] font-bold uppercase tracking-widest text-[#4A4A5A]">What&apos;s included:</p>
        <ul className="space-y-4">
          {features.map((item, index) => (
            <li key={index} className="group flex items-start gap-4 font-medium">
              <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-[#6D28D9]" />
              <span className="text-[0.95rem] leading-snug text-[#111111]">{item}</span>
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
            flex w-full items-center justify-center gap-2 py-4 text-xs uppercase tracking-wider
            ${isPremium
              ? "y2k-btn-accent"
              : "y2k-btn-secondary"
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