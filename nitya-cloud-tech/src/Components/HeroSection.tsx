"use client";

import Link from "next/link";
import { motion } from "framer-motion";

export default function HeroSection() {
  return (
    <section className="relative flex items-center overflow-hidden text-white py-16 md:py-20 xl:py-24">
      
      {/* Subtle Grid */}
      <div
        className="absolute inset-0 -z-40 bg-[linear-gradient(to_right,rgba(255,255,255,0.03)_1px,transparent_1px), linear-gradient(to_bottom,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[length:70px_70px]"
      />

      {/* Animated Gradient Mesh */}
      <div
        className="absolute inset-0 -z-30 animate-gradient bg-[radial-gradient(circle_at_20%_30%,rgba(37,99,235,0.3),transparent_40%), radial-gradient(circle_at_80%_70%,rgba(14,165,233,0.25),transparent_40%), radial-gradient(circle_at_50%_50%,rgba(99,102,241,0.2),transparent_60%)]"
      />

      {/* Particle Layer */}
      <div className="pointer-events-none absolute inset-0 -z-20">
        <div className="particles"></div>
      </div>

      <div className="mx-auto grid w-full max-w-[1500px] items-center gap-12 px-6 py-20 sm:px-8 md:px-10 lg:grid-cols-2 lg:gap-16 xl:gap-24 2xl:max-w-[1680px] 2xl:px-16">
        {/* LEFT CONTENT */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="max-w-[760px]"
        >
          <div className="inline-flex rounded-full border border-white/10 bg-white/5 px-4 py-2 text-[10px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300 backdrop-blur-md">
            Data • AI • Microsoft Fabric
          </div>

          <h1 className="mt-5 text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl md:text-6xl xl:text-7xl 2xl:text-[84px]">
            Master <span className="gradient-text">Data Engineering</span>,
            <br className="hidden sm:block" />
            <span className="sm:hidden"> </span>
            AI & Microsoft Fabric
          </h1>

          <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base md:text-lg md:leading-8 xl:text-[19px]">
            Learn Microsoft Fabric, Data Analytics, Power BI, Python, Data
            Science, and AI/ML through industry-focused programs, real-world
            projects, and practical mentorship designed to make you job-ready.
          </p>

          <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
            <Link
              href="/programs"
              className="relative inline-flex items-center justify-center overflow-hidden rounded-xl px-6 py-3.5 sm:px-8 sm:py-4 font-semibold text-white transition duration-300 hover:scale-105 gradient-primary glow-primary group"
            >
              <span className="relative z-10">Explore Programs</span>
              <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full" />
            </Link>

            <Link
              href="/workshops"
              className="inline-flex items-center justify-center rounded-xl border border-slate-700 px-6 py-3.5 sm:px-8 sm:py-4 font-semibold transition hover:scale-105 hover:bg-slate-800/60"
            >
              Join Workshop
            </Link>
          </div>
        </motion.div>

        {/* RIGHT PANEL */}
        <motion.div
          initial={{ opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1 }}
          className="relative hidden items-center justify-center lg:flex"
        >
          {/* Outer Ambient Aura */}
          <motion.div
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ repeat: Infinity, duration: 6, ease: "easeInOut" }}
            className="absolute h-[520px] w-[520px] xl:h-[650px] xl:w-[650px] 2xl:h-[760px] 2xl:w-[760px] rounded-full bg-gradient-to-tr from-blue-600 via-indigo-500 to-cyan-400 opacity-30 blur-[140px] xl:blur-[180px]"
          />

          {/* Main Enterprise Panel */}
          <motion.div
            whileHover={{ scale: 1.02 }}
            transition={{ type: "spring", stiffness: 80 }}
            className="glass-panel relative flex h-[360px] w-[400px] xl:h-[480px] xl:w-[520px] 2xl:h-[560px] 2xl:w-[620px] items-center justify-center overflow-hidden rounded-2xl shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9)] xl:shadow-[0_60px_160px_-30px_rgba(0,0,0,0.9)]"
          >
            {/* Subtle Moving Light Sweep */}
            <motion.div
              animate={{ x: ["-100%", "100%"] }}
              transition={{ repeat: Infinity, duration: 8, ease: "linear" }}
              className="absolute left-0 top-0 h-full w-1/2 bg-gradient-to-r from-transparent via-white/5 to-transparent blur-2xl"
            />

            {/* Architecture SVG */}
            <motion.img
              src="/images/cloudimage.svg"
              alt="Microsoft Fabric, Data Engineering and AI training"
              className="relative w-[300px] xl:w-[460px] 2xl:w-[540px] object-contain drop-shadow-[0_40px_80px_rgba(0,0,0,0.85)]"
              animate={{ y: [0, -8, 0] }}
              transition={{ repeat: Infinity, duration: 14, ease: "easeInOut" }}
            />
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}