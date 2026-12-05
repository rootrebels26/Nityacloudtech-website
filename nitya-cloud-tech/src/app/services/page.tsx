"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect } from "react";
import {
  GraduationCap,
  Briefcase,
  Users,
  Code,
  Globe,
  ArrowRight,
} from "lucide-react";
import Image from "next/image";
import Footer from "@/Components/Footer";

// The custom NVIDIA-style Services Section data
const services = [
  {
    id: "training",
    category: "Education",
    headline: "Professional Training Programs & Masterclasses",
    description:
      "Equip your workforce with cutting-edge skills. Our immersive training programs in Software Development, Data Engineering, AI/ML, and Cloud Technologies are designed to build industry-level architects.",
    icon: GraduationCap,
    tabTitle: "Training Services",
    cta: "Explore Programs",
    visualGradient: "transparent",
   accentColor: "bg-blue-600",
   textColor: "text-blue-600",
    image: "/services_images/service1.webp",
  },
  {
    id: "consulting",
    category: "Consulting",
    headline: "Strategic IT Consulting for the Modern Enterprise",
    description:
      "Optimize your infrastructure, adopt modern cloud-native technologies, and seamlessly implement digital transformation strategies with our comprehensive consulting approach.",
    icon: Briefcase,
    tabTitle: "Strategic IT Consulting",
    cta: "Get Expert Advice",
    visualGradient: "from-emerald-500 via-teal-600 to-cyan-600",
    accentColor: "bg-teal-600",
    textColor: "text-teal-600",
    image: "/services_images/Service2.webp",
  },
  {
    id: "staffing",
    category: "Talent",
    headline: "Premium Staffing & Global Hiring Solutions",
    description:
      "Find the exact talent you need, exactly when you need it. Discover customized recruitment solutions for full-time engineers and contract IT professionals tailored to your stack.",
    icon: Users,
    tabTitle: "Staffing & Hiring",
    cta: "Hire Top Talent",
    visualGradient: "from-purple-600 via-fuchsia-600 to-pink-500",
    accentColor: "bg-pink-600",
    textColor: "text-pink-600",
    image: "/services_images/Service3.webp",
  },
  {
    id: "development",
    category: "Engineering",
    headline: "Custom Software & Full-Stack Development",
    description:
      "We build resilient software. From highly-scalable backend architectures and distributed databases to intuitive and engaging frontends, our engineering teams deliver excellence.",
    icon: Code,
    tabTitle: "Software Development",
    cta: "Build With Us",
    visualGradient: "from-orange-500 via-red-500 to-rose-600",
    accentColor: "bg-orange-600",
    textColor: "text-orange-600",
    image: "/services_images/Service4.webp",
  },
  {
    id: "outsourcing",
    category: "Operations",
    headline: "Highly Efficient Offshore Development Centers",
    description:
      "Scale your engineering effortlessly. Our cost-effective outsourcing services guarantee high-quality delivery, reliability, and continuous round-the-clock support.",
    icon: Globe,
    tabTitle: "Outsourcing Dev",
    cta: "Scale Your Team",
    visualGradient: "from-blue-500 via-cyan-500 to-teal-400",
    accentColor: "bg-cyan-600",
    textColor: "text-cyan-600",
    image: "/services_images/Service5.webp",
  },
];

const AUTOPLAY_INTERVAL = 5000;

export default function ServicesSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [progress, setProgress] = useState(0);

  // Auto-slide and progress bar logic
  useEffect(() => {
    let animationFrame: number;
    let startTime = performance.now();

    const updateProgress = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const newProgress = Math.min((elapsed / AUTOPLAY_INTERVAL) * 100, 100);
      setProgress(newProgress);

      if (elapsed >= AUTOPLAY_INTERVAL) {
        setActiveIndex((prev) => (prev + 1) % services.length);
        startTime = currentTime; // Reset for next slide
      }
      animationFrame = requestAnimationFrame(updateProgress);
    };

    animationFrame = requestAnimationFrame(updateProgress);

    return () => cancelAnimationFrame(animationFrame);
  }, [activeIndex]);

  const handleTabClick = (index: number) => {
    setActiveIndex(index);
    setProgress(0); // This will trigger the useEffect to restart the timer seamlessly
  };

  const activeService = services[activeIndex];
  const ActiveIcon = activeService.icon;

  return (
    <>
    <section id="services" className="bg-white text-slate-900 py-16 lg:py-24 relative overflow-hidden">
      {/* Decorative background grid (subtle) */}
      <div
        className="absolute inset-0 z-0 opacity-10"
        style={{
          backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 0, 0, 0.05) 1px, transparent 1px)`,
          backgroundSize: "30px 30px",
        }}
      />

      <div className="max-w-7xl mx-auto px-6 relative z-10 flex flex-col min-h-[550px] lg:min-h-[600px]">
        {/* TOP SECTION: Carousel Main Content */}
        <div className="flex-1 flex flex-col lg:flex-row gap-12 lg:gap-8 mb-16 relative items-center">

          {/* LEFT: Text Content */}
          <div className="flex-1 flex flex-col justify-center lg:pr-8">
            <h2 className="section-title">
              Our Services
            </h2>

            <AnimatePresence mode="wait">
              <motion.div
                key={activeIndex}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
                className="flex flex-col gap-6 max-w-3xl"
              >
                <div className={`font-bold tracking-widest uppercase text-sm ${activeService.accentColor.replace('bg-', 'text-')}`}>
                  {activeService.category}
                </div>

               <h3 className="section-headline max-w-2xl">
                  {activeService.headline}
                </h3>

               <p className="text-slate-500 max-w-lg mt-2">
                  {activeService.description}
                </p>

                <div className="mt-8">
                  <button className={`inline-flex items-center gap-3 px-8 py-4 font-bold text-white ${activeService.accentColor} hover:brightness-110 transition-all rounded-sm group shadow-lg shadow-${activeService.accentColor.replace('bg-', '')}/30`}>
                    {activeService.cta}
                    <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* RIGHT: Visual Content */}
          <div className="flex-[1.3] relative w-full min-h-[350px] lg:min-h-[450px] rounded-2xl overflow-hidden shadow-2xl border border-slate-100 bg-slate-50">
            <AnimatePresence mode="wait">
              {activeService.image ? (
                <motion.div
                  key={`img-${activeIndex}`}
                  initial={{ opacity: 0, scale: 1.05 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.7, ease: "easeInOut" }}
                  className="absolute inset-0 p-4 lg:p-12 flex items-center justify-center"
                >
                  <div className="relative w-full h-full">
                    <Image
                      src={activeService.image}
                      alt={activeService.headline}
                      fill
                      className="object-contain"
                      sizes="(max-width: 1024px) 100vw, 50vw"
                      priority={activeIndex === 0}
                    />
                    {/* Subtle overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/5 to-transparent mix-blend-multiply pointer-events-none" />
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key={`grad-${activeIndex}`}
                  initial={{ opacity: 0, scale: 1.05 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.7, ease: "easeInOut" }}
                  className={`absolute inset-0 bg-gradient-to-br ${activeService.visualGradient} flex items-center justify-center`}
                >
                  {/* Visual Abstraction inside the right panel */}
                  <div className="absolute inset-0 bg-black/10" />

                  {/* We use the large Lucide Icon as a dynamic visual representing the service */}
                  <motion.div
                    initial={{ rotate: -10, scale: 0.8 }}
                    animate={{ rotate: 0, scale: 1 }}
                    transition={{ type: "spring", stiffness: 50, delay: 0.2 }}
                    className="relative z-10 text-white drop-shadow-[0_20px_50px_rgba(0,0,0,0.3)] bg-white/20 p-12 lg:p-20 rounded-3xl backdrop-blur-md border border-white/30"
                  >
                    <ActiveIcon size={120} strokeWidth={1} />
                  </motion.div>

                  {/* Animated abstract circles */}
                  <motion.div
                    animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.5, 0.3] }}
                    transition={{ repeat: Infinity, duration: 8, ease: "easeInOut" }}
                    className={`absolute top-[-20%] right-[-10%] w-[80%] h-[80%] rounded-full blur-[120px] ${activeService.accentColor}`}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* BOTTOM SECTION: Progress Tabs */}
        <div className="w-full flex justify-between gap-4 overflow-x-auto snap-x scrollbar-hide pb-4 lg:pb-0">
          {services.map((service, index) => {
            const isActive = index === activeIndex;
            return (
              <button
                key={service.id}
                onClick={() => handleTabClick(index)}
                className="relative flex-1 min-w-[160px] flex flex-col items-start gap-4 cursor-pointer group snap-start"
              >
                {/* Progress Bar Track */}
                <div className="w-full h-1 bg-slate-200 rounded-full overflow-hidden shrink-0">
                  {/* Active Progress Fill */}
                  <div
                    className={`h-full ${isActive ? service.accentColor : 'bg-transparent'} transition-colors duration-300`}
                    style={{
                      width: isActive ? `${progress}%` : "0%",
                    }}
                  />
                  {/* Hover Progress Fill indicator */}
                  <div
                    className={`absolute top-0 left-0 h-1 bg-slate-300 transition-all duration-300 ${!isActive ? 'w-0 group-hover:w-full' : 'w-0'}`}
                  />
                </div>

                {/* Tab Label */}
                <div className="text-left w-full h-full">
                  <div className={`text-xs font-bold uppercase tracking-wider mb-2 transition-colors ${isActive ? 'text-slate-900' : 'text-slate-400 group-hover:text-slate-600'}`}>
                    {service.category}
                  </div>
                  <div className={`text-sm lg:text-base font-medium line-clamp-2 transition-colors ${isActive ? 'text-slate-800' : 'text-slate-500 group-hover:text-slate-900'}`}>
                    {service.headline.split(" ").slice(0, 6).join(" ") + (service.headline.split(" ").length > 6 ? "..." : "")}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

      </div>
    </section>
      <Footer/>
      </>
    
  );
}
