"use client";

import { motion } from "framer-motion";
import { Briefcase, Rocket, CheckCircle2 } from "lucide-react";

interface Props {
  internship: string[];
  careerSupport: string[];
}

export default function CareerSection({ internship, careerSupport }: Props) {
  return (
    <section className="py-24 bg-slate-50 relative overflow-hidden">
      {/* Decorative blurred background element */}
      <div className="absolute top-[-10%] right-[-5%] w-[50%] h-[50%] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none opacity-40" />
      <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-500/5 rounded-full blur-[100px] pointer-events-none opacity-30" />

      <div className="max-w-6xl mx-auto px-6 relative z-10">
        {/* Heading */}
        <motion.h2
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
          className="text-4xl md:text-5xl font-bold text-center text-slate-900 mb-20 tracking-tight"
        >
          Internship & Career Support
        </motion.h2>

        <div className="grid md:grid-cols-2 gap-12 lg:gap-16">
          {/* Internship Section */}
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="p-10 md:p-12 rounded-3xl bg-white border border-slate-200 shadow-[0_15px_50px_rgba(0,0,0,0.03)] hover:shadow-[0_30px_70px_rgba(0,0,0,0.05)] transition-all duration-500 hover:border-blue-100"
          >
            <div className="flex items-center gap-4 mb-10">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border-[1.5px] border-[#111111] bg-[#7CFF00] text-[#111111]">
                <Rocket className="text-[#111111]" size={24} />
              </div>
              <h3 className="font-jakarta text-3xl font-extrabold tracking-tight text-[#111111]">
                Internship
              </h3>
            </div>

            <ul className="space-y-6">
              {internship.map((item, i) => {
                return (
                  <motion.li
                    key={i}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.1 }}
                    className="flex gap-4 items-start group"
                  >
                    <div className="mt-1">
                      <CheckCircle2 className="text-blue-600" size={20} />
                    </div>
                    <span className="text-slate-600 font-medium leading-relaxed group-hover:text-slate-900 transition-colors">
                      {item}
                    </span>
                  </motion.li>
                );
              })}
            </ul>
          </motion.div>

          {/* Career Support Section */}
          <motion.div
            initial={{ opacity: 0, x: 50 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="y2k-card-lavender p-10 md:p-12"
          >
            <div className="flex items-center gap-4 mb-10">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border-[1.5px] border-[#111111] bg-[#7CFF00] text-[#111111]">
                <Briefcase className="text-[#111111]" size={24} />
              </div>
              <h3 className="font-jakarta text-3xl font-extrabold tracking-tight text-[#111111]">
                Career Support
              </h3>
            </div>

            <ul className="space-y-6">
              {careerSupport.map((item, i) => {
                return (
                  <motion.li
                    key={i}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.1 }}
                    className="flex gap-4 items-start group"
                  >
                    <div className="mt-1">
                      <CheckCircle2 className="text-[#6D28D9]" size={20} />
                    </div>
                    <span className="font-medium leading-relaxed text-[#111111]">
                      {item}
                    </span>
                  </motion.li>
                );
              })}
            </ul>
          </motion.div>
        </div>
      </div>
    </section>
  );
}