"use client";

import { motion } from "framer-motion";
import {
  BarChart3,
  Cloud,
  Bot,
  LayoutDashboard,
  PieChart,
  GraduationCap,
  FileText,
  BriefcaseBusiness,
} from "lucide-react";

const items = [
  {
    title: "Data Analytics",
    icon: BarChart3,
  },
  {
    title: "Cloud Solutions",
    icon: Cloud,
  },
  {
    title: "AI Automation",
    icon: Bot,
  },
  {
    title: "Dashboard Systems",
    icon: LayoutDashboard,
  },
  {
    title: "Business Intelligence",
    icon: PieChart,
  },
  {
    title: "Corporate Training",
    icon: GraduationCap,
  },
  {
    title: "Reporting Systems",
    icon: FileText,
  },
  {
    title: "Technology Consulting",
    icon: BriefcaseBusiness,
  },
];

export default function TrustedStrip() {
  const duplicated = [...items, ...items];

  return (
    <section className="relative overflow-hidden border-y border-slate-200 bg-white py-5">
      {/* subtle glow */}
      

      <motion.div
        animate={{ x: ["0%", "-50%"] }}
        transition={{
          duration: 24,
          repeat: Infinity,
          ease: "linear",
        }}
        className="relative flex min-w-max items-center gap-6"
      >
        {duplicated.map((item, index) => {
          const Icon = item.icon;

          return (
            <div
              key={index}
              className="group flex items-center gap-3 px-5 py-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-blue-200"
            >
              {/* icon container */}
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-900 text-white shadow-sm">
                <Icon size={18} />
              </div>

              {/* text */}
              <span className="text-sm font-semibold tracking-wide text-slate-700 transition-colors duration-300 group-hover:text-blue-800">
                {item.title}
              </span>
            </div>
          );
        })}
      </motion.div>
    </section>
  );
}