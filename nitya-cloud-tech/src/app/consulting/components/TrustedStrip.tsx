"use client";

import Image from "next/image";
import {
  BarChart3,
  Bot,
  Cloud,
  FileText,
  GraduationCap,
  LayoutDashboard,
  PieChart,
} from "lucide-react";

const items = [
  { title: "Data Analytics", icon: BarChart3, color: "#0284c7" },
  { title: "Cloud Solutions", icon: Cloud, color: "#2563eb" },
  { title: "AI Automation", icon: Bot, color: "#7c3aed" },
  { title: "Dashboard Systems", icon: LayoutDashboard, color: "#059669" },
  { title: "Business Intelligence", icon: PieChart, color: "#d97706" },
  { title: "Corporate Training", icon: GraduationCap, color: "#dc2626" },
  { title: "Reporting Systems", icon: FileText, color: "#4f46e5" },
  { title: "Technology Consulting", icon: null, color: "#111111" },
];

export default function TrustedStrip() {
  const duplicated = [...items, ...items];

  return (
    <section className="relative overflow-hidden border-y-2 border-[#111111] bg-[#FAF8FF] py-4">
      <div className="y2k-marquee-track items-center gap-4 px-4">
        {duplicated.map((item, index) => {
          const Icon = item.icon;
          return (
            <div
              key={`${item.title}-${index}`}
              className="flex shrink-0 items-center gap-2.5 rounded-full border border-[#111111] bg-white px-4 py-2 shadow-[2px_2px_0_#C9B3FF]"
            >
              {Icon ? (
                <Icon size={16} style={{ color: item.color }} />
              ) : (
                <Image
                  src="/images/nityacloudtech.webp"
                  alt="Nitya CloudTech"
                  width={18}
                  height={18}
                  className="h-4 w-4 object-contain"
                />
              )}
              <span className="text-xs font-bold tracking-wide text-[#111111]">
                {item.title}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
