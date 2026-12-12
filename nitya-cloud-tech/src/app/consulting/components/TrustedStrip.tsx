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
  { title: "AI Automation", icon: Bot, color: "#4f46e5" },
  { title: "Dashboard Systems", icon: LayoutDashboard, color: "#059669" },
  { title: "Business Intelligence", icon: PieChart, color: "#d97706" },
  { title: "Corporate Training", icon: GraduationCap, color: "#dc2626" },
  { title: "Reporting Systems", icon: FileText, color: "#4361ee" },
  { title: "Technology Consulting", icon: null, color: "#202658" },
];

export default function TrustedStrip() {
  const duplicated = [...items, ...items];

  return (
    <section className="relative overflow-hidden border-y border-[#E5E7EB] bg-[#F8FAFC] py-4">
      <div className="marquee-track items-center gap-4 px-4">
        {duplicated.map((item, index) => {
          const Icon = item.icon;
          return (
            <div
              key={`${item.title}-${index}`}
              className="flex shrink-0 items-center gap-2.5 rounded-full border border-[#E5E7EB] bg-white px-4 py-2 shadow-sm"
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
              <span className="text-xs font-semibold tracking-wide text-[#202658]">
                {item.title}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
