"use client";

import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import clsx from "clsx";

const students = [
  {
    image: "",
    name: "Faiys",
    role: "Fabric Data Engineer",
    company: "Top MNC, Australia",
    testimonial:
      "The course really made a big difference for me, especially the project part. It gave me a clear, practical understanding, and I was able to explain it end-to-end confidently in interviews.",
    featured: true,
  },
  {
    image: "/images/placed_students/placed1.webp",
    name: "Deepak Chauhan",
    role: "SQL Developer",
    company: "Nitya CloudTech",
    testimonial:
      "I secured my first job during challenging times. The structured mock interviews and constant mentorship helped me build confidence.",
  },
  {
    image: "/images/placed_students/placed2.webp",
    name: "Akash Mali",
    role: "Data Engineer",
    company: "Key Dynamics Solutions",
    testimonial:
      "Thanks to the strong technical foundation and interview preparation sessions, I was able to confidently crack my first interview.",
  },
  {
    image: "/images/placed_students/placed3.webp",
    name: "Subhradyuti Jana",
    role: "Data Analyst",
    company: "Nitya CloudTech",
    testimonial:
      "The hands-on projects and career guidance made a huge difference in my journey. The support system was incredible.",
  },
];

export default function StudentCard({
  student,
  active,
  onClick,
}: {
  student: (typeof students)[number];
  active: boolean;
  onClick: () => void;
}) {
  const [imgError, setImgError] = useState(!student.image);

  return (
    <button
      onClick={onClick}
      className={clsx(
        `
        relative overflow-hidden rounded-full
        transition-all duration-500
        border-4
        `,
        active
          ? "scale-125 border-blue-900 shrink-0"
          : "scale-100 border-transparent opacity-60 hover:opacity-100"
      )}
    >
      {!imgError ? (
        <Image
          src={student.image}
          alt={student.name}
          width={active ? 70 : 48}
          height={active ? 70 : 48}
          onError={() => setImgError(true)}
          className={clsx(
            "rounded-full object-cover transition-all duration-500",
            active ? "h-[70px] w-[70px]" : "h-12 w-12"
          )}
        />
      ) : (
        <div
          className={clsx(
            `
            flex items-center justify-center rounded-full
            bg-slate-200 text-slate-600 font-bold
            `,
            active ? "h-[70px] w-[70px]" : "h-12 w-12"
          )}
        >
          {student.name.charAt(0)}
        </div>
      )}
    </button>
  );
}

