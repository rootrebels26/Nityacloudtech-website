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
    <section className="border-t-[1.5px] border-[#111111] px-5 py-14 sm:px-8 lg:py-16">
      <div className="mx-auto max-w-[1140px]">
        <CanvasSectionHeader
          eyebrow="Organization"
          title="who we are"
          tag="(overview)"
          subtitle="Built by practicing cloud & data engineers."
          align="center"
        />

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {overviewCards.map((card, index) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: index * 0.06 }}
                className="y2k-card p-6"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border-[1.5px] border-[#111111] bg-[#8AB8FE]">
                    <Icon className="h-5 w-5 text-[#111111]" />
                  </div>
                  <h3 className="font-jakarta text-lg font-extrabold text-[#111111]">
                    {card.title}
                  </h3>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-[#4A4A5A]">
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
