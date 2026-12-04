"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { Wallet, BadgeCheck, Sparkles, ArrowRight, ShieldCheck, Zap, Globe, CreditCard } from "lucide-react";
import { programs } from "../../data/programData";

interface Props {
  slug: string;
}

export default function PayStructure({ slug }: Props) {
  // Get program data dynamically based on slug
  const program = programs[slug];

  if (!program) {
    return (
      <section className="py-24 text-center">
        <p className="text-red-500 font-bold">Program not found!</p>
      </section>
    );
  }

  const originalPrice = program.fee.original;
  const discountedPrice = program.fee.discounted;

  return (
    <section className="py-24 bg-slate-50 relative overflow-hidden border-t border-slate-200">
      {/* Decorative blurred background elements */}
      <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none opacity-40" />
      <div className="absolute bottom-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-500/5 rounded-full blur-[120px] pointer-events-none opacity-30" />

      <div className="max-w-6xl mx-auto px-6 relative z-10">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Left side: Value Prop */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
          >
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-600/10 border border-blue-600/20 text-[10px] font-black uppercase tracking-widest text-blue-600 mb-6 font-bold shadow-sm">
              <Sparkles size={14} />
              Transparent Investment
            </div>
            <h2 className="text-4xl md:text-5xl font-bold text-slate-900 mb-8 tracking-tight">
              Invest in Your <span className="text-blue-600">Future Success</span>
            </h2>
            <p className="text-lg text-slate-500 mb-10 leading-relaxed font-medium">
              Our programs are designed to provide the highest ROI by combining elite curriculum with dedicated placement support. Secure your spot today and launch your career in top tech companies.
            </p>

            <div className="grid sm:grid-cols-2 gap-6">
              <div className="flex gap-4 items-start">
                <div className="w-10 h-10 rounded-lg bg-white border border-slate-100 flex items-center justify-center shadow-sm shrink-0">
                  <ShieldCheck className="text-blue-600" size={20} />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Placement Support</h4>
                  <p className="text-xs text-slate-500 font-medium">100% dedicated assistance</p>
                </div>
              </div>
              <div className="flex gap-4 items-start">
                <div className="w-10 h-10 rounded-lg bg-white border border-slate-100 flex items-center justify-center shadow-sm shrink-0">
                  <Zap className="text-blue-600" size={20} />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Fast-Track Learning</h4>
                  <p className="text-xs text-slate-500 font-medium">Industry-aligned Roadmap</p>
                </div>
              </div>
              <div className="flex gap-4 items-start">
                <div className="w-10 h-10 rounded-lg bg-white border border-slate-100 flex items-center justify-center shadow-sm shrink-0">
                  <Globe className="text-blue-600" size={20} />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Live Projects</h4>
                  <p className="text-xs text-slate-500 font-medium">Real business scenarios</p>
                </div>
              </div>
              <div className="flex gap-4 items-start">
                <div className="w-10 h-10 rounded-lg bg-white border border-slate-100 flex items-center justify-center shadow-sm shrink-0">
                  <CreditCard className="text-blue-600" size={20} />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Certification</h4>
                  <p className="text-xs text-slate-500 font-medium">Professional validation</p>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Right side: Price Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="relative"
          >
            <div className="absolute inset-0 bg-blue-600/10 blur-[60px] rounded-full scale-75" />
            <div className="relative p-10 md:p-14 rounded-[3rem] bg-slate-900 border border-slate-800 shadow-[0_50px_100px_rgba(0,0,0,0.5)] overflow-hidden">
              <motion.div
                animate={{ x: ["-100%", "200%"] }}
                transition={{ repeat: Infinity, duration: 4, ease: "linear" }}
                className="absolute inset-0 w-1/2 h-full bg-gradient-to-r from-transparent via-white/5 to-transparent blur-3xl -skew-x-12 translate-x-full"
              />

              <div className="relative z-10 text-center">
                <p className="text-slate-400 text-xs font-black uppercase tracking-widest mb-6">Course Investment</p>

                {/* Original Price */}
                <div className="flex items-center justify-center gap-3 mb-4 opacity-50">
                  <Wallet size={20} className="text-slate-400" />
                  <span className="text-slate-300 line-through text-2xl font-medium">
                    {originalPrice}
                  </span>
                </div>

                {/* Discount Price */}
                <div className="relative inline-block mb-10">
                  <p className="text-6xl md:text-7xl font-black text-white tracking-tighter">
                    {discountedPrice}
                  </p>
                  <motion.div
                    animate={{ rotate: [0, 10, -10, 0] }}
                    transition={{ repeat: Infinity, duration: 2 }}
                    className="absolute -top-6 -right-12 bg-blue-600 text-[10px] font-black text-white px-3 py-1.5 rounded-lg shadow-lg shadow-blue-600/30 uppercase tracking-tighter"
                  >
                    Limited Deal
                  </motion.div>
                </div>

                {/* Limited Seat Badge */}
                <div className="flex justify-center mb-12">
                  <div className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-white/5 border border-white/10 text-xs font-bold text-blue-400 shadow-inner">
                    <BadgeCheck size={18} />
                    Batch Starting Soon • Limited Intake
                  </div>
                </div>

                {/* CTA */}
                <Link href={`/programs/live/${slug}/apply`} className="block group">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="w-full py-6 rounded-2xl font-black text-white bg-blue-600 hover:bg-blue-500 transition-all shadow-xl shadow-blue-600/20 flex items-center justify-center gap-3 uppercase tracking-widest text-sm"
                  >
                    Get Started Now
                    <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
                  </motion.button>
                </Link>

                <p className="mt-8 text-slate-500 text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2">
                  <ShieldCheck size={14} className="text-blue-500" />
                  Industry-Standard Certification Included
                </p>
              </div>
            </div>

            {/* Secure Payment Icon */}
            <div className="absolute -bottom-6 -right-6 w-24 h-24 bg-white rounded-3xl border border-slate-100 shadow-xl flex items-center justify-center transform rotate-6 hover:rotate-0 transition-transform hidden md:flex">
              <CreditCard size={32} className="text-slate-300" />
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}