"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { Quote, User } from "lucide-react";

const testimonials = [
  {
    profileImage: "/images/testinomial/studentt1.webp",
    name: "Bhoomika Batham",
    role: "B.Tech Student | Power BI",
    testimonial:
      "I completed my first Power BI dashboard with mentorship and structured guidance.",
  },
  {
    profileImage: "/images/testinomial/studentt2.webp",
    name: "Sakshi Ambule",
    role: "MCA Student | Data Analytics",
    testimonial:
      "I built real-world dashboards and understood how industry data projects work.",
  },
  {
    profileImage: "/images/testinomial/studentt3.webp",
    name: "Roshani Bhagat",
    role: "Engineering Student | Data Analyst",
    testimonial:
      "The training helped me confidently work with real datasets and business cases.",
  },
  {
    profileImage: "",
    name: "Anjali Verma",
    role: "MCA Student",
    testimonial:
      "Mentorship and datasets helped me build dashboards in a structured way.",
  },
  {
    profileImage: "",
    name: "Rahul Singh",
    role: "B.Tech Student",
    testimonial:
      "I can now build and explain dashboards like real industry professionals.",
  },
];

function Card({ item }: { item: (typeof testimonials)[number] }) {
  return (
    <div className="w-[320px] shrink-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">

      {/* top row */}
      <div className="flex items-center gap-3">

        {item.profileImage ? (
          <Image
            src={item.profileImage}
            alt={item.name}
            width={42}
            height={42}
            className="h-[42px] w-[42px] rounded-full object-cover"
          />
        ) : (
          <div className="flex h-[42px] w-[42px] items-center justify-center rounded-full bg-slate-100">
            <User className="h-4 w-4 text-slate-500" />
          </div>
        )}

        <div>
          <p className="text-sm font-semibold text-slate-900">
            {item.name}
          </p>
          <p className="text-xs text-slate-500">
            {item.role}
          </p>
        </div>
      </div>

      {/* quote */}
      <div className="mt-5">
        <Quote className="h-4 w-4 text-blue-900" />

        <p className="mt-3 text-sm leading-6 text-slate-600">
          “{item.testimonial}”
        </p>
      </div>

    </div>
  );
}

export default function TestimonialsSection() {
  const loop = [...testimonials, ...testimonials];

  return (
    <section className="bg-white px-6 py-24">
      <div className="mx-auto max-w-7xl">

        {/* HEADER */}
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-900">
            Testimonials
          </p>

          <h2 className="mt-3 text-3xl font-semibold text-slate-900 md:text-4xl">
            What learners say about our training
          </h2>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-slate-600">
            Real learning outcomes from structured mentorship and project-based training.
          </p>
        </div>

        {/* MARQUEE (CLEAN VERSION) */}
        <div className="mt-14 overflow-hidden">

          <motion.div
            initial={{ x: 0 }}
            animate={{ x: "-50%" }}
            transition={{
              duration: 35,
              repeat: Infinity,
              ease: "linear",
            }}
            className="flex min-w-max gap-6"
          >

            {loop.map((item, index) => (
              <Card key={index} item={item} />
            ))}

          </motion.div>

        </div>

      </div>
    </section>
  );
}