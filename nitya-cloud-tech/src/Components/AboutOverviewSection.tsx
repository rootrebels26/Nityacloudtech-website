"use client";

import { motion } from "framer-motion";
import { Compass, Eye, HelpCircle, Info } from "lucide-react";
import { CanvasSectionHeader } from "@/Components/y2k/Y2KPrimitives";

const overviewCards = [
  {
    title: "About Nitya CloudTech",
    icon: Info,
    description:
      "A technology training and cloud engineering organization focused on practical data platforms, analytics, and applied AI.",
  },
  {
    title: "How We Help",
    icon: HelpCircle,
    description:
      "We train engineers through live cohorts, advise businesses on cloud data architecture, and connect teams with pre-vetted talent.",
  },
  {
    title: "Our Vision",
    icon: Eye,
    description:
      "Make production-grade cloud and AI engineering education accessible, structured, and directly aligned with enterprise delivery.",
  },
  {
    title: "Our Mission",
    icon: Compass,
    description:
      "Close the gap between academic theory and real cloud engineering through mentored builds, certifications, and career tools.",
  },
];

export default function AboutOverviewSection() {
  return (
    <section className="bg-white px-4 py-14 sm:px-6 lg:py-20">
      <div className="mx-auto max-w-[1200px]">
        <CanvasSectionHeader
          eyebrow="Organization"
          title="Who We Are"
          subtitle="Built by practicing cloud & data engineers."
          align="center"
        />

        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          {overviewCards.map((card, index) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.title}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: index * 0.05 }}
                className="y2k-card p-6"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4361EE]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-bold text-[#202658]">
                    {card.title}
                  </h3>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-[#4B5563]">
                  {card.description}
                </p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
