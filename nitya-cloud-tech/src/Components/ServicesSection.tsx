"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowRight, CirclePlus } from "lucide-react";
import { motion } from "framer-motion";

const services = [
  {
    title: "IT Training Programs",
    image: "/services_images/IT-training.webp",
    desc: "Industry-focused learning in Data Engineering, Power BI, AI, Cloud, and Microsoft Fabric with real-world projects.",
  },
  {
    title: "Technology Consulting",
    image: "/services_images/Technology-consulting.webp",
    desc: "We design scalable systems, dashboards, automation workflows, and enterprise-grade cloud solutions.",
  },
  {
    title: "Talent Enablement",
    image: "/services_images/Talent-enablement.webp",
    desc: "We prepare job-ready professionals through practical projects and real industry exposure.",
  },
  {
    title: "Corporate Training",
    image: "/services_images/Corporate-training.webp",
    desc: "Customized training programs designed for teams, colleges, and organizations.",
  },
  {
    title: "Software Development",
    image: "/services_images/Software-development.webp",
    desc: "High-performance web apps, dashboards, and enterprise systems built for scale.",
  },
];

export default function ServicesSection() {
  const [active, setActive] = useState(0);
  const current = services[active];

  return (
    <section className="bg-white px-6 py-20">
      <div className="mx-auto max-w-6xl">

        {/* Header */}
        <div className="mb-12 max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-900">
            What We Deliver
          </p>

          <h2 className="mt-4 text-3xl font-extrabold tracking-[-0.04em] text-[#0b1220] md:text-4xl">
            End-to-end capabilities for training, consulting, and enterprise solutions.
          </h2>

          <p className="mt-4 text-sm leading-7 text-[#5b6475]">
            We combine learning, engineering, and consulting to help individuals
            grow and businesses scale with modern technology systems.
          </p>
        </div>

        <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr]">

          {/* LEFT — Clean Capability List (no tab feel) */}
          <div className="space-y-3">
            {services.map((item, index) => (
              <motion.div
                key={item.title}
                onMouseEnter={() => setActive(index)}
                className={`group flex cursor-pointer items-center justify-between rounded-2xl border p-5 transition ${
                  active === index
                    ? "border-blue-200 bg-blue-50"
                    : "border-neutral-200 bg-white hover:bg-[#f8fbff]"
                }`}
              >
                <div>
                  <h3 className="text-sm font-semibold text-[#0b1220]">
                    {item.title}
                  </h3>

                  {active === index && (
                    <p className="mt-2 text-xs leading-6 text-[#5b6475]">
                      {item.desc}
                    </p>
                  )}
                </div>

                <CirclePlus className="h-4 w-4 text-blue-900 opacity-70" />
              </motion.div>
            ))}
          </div>

          {/* RIGHT — Featured Insight Panel */}
          <motion.div
            key={current.title}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="relative overflow-hidden rounded-[28px] border border-blue-100 bg-[#f8fbff] p-6 shadow-sm"
          >

            {/* soft background glow */}
            <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-blue-200/40 blur-3xl" />

            {/* Image */}
            <div className="relative mb-6 h-[360px] overflow-hidden rounded-2xl bg-white">
              <Image
                src={current.image}
                alt={current.title}
                fill
                className="object-cover"
              />
            </div>

            {/* Content */}
            <h3 className="text-xl font-bold text-[#0b1220]">
              {current.title}
            </h3>

            <p className="mt-3 text-sm leading-7 text-[#5b6475]">
              {current.desc}
            </p>

            <button className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-blue-900">
              Explore Capability
              <ArrowRight className="h-4 w-4" />
            </button>
          </motion.div>

        </div>
      </div>
    </section>
  );
}