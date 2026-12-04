"use client";

import { motion } from "framer-motion";
import { recordedCourses } from "../data/recordedData";
import RecordedCourseCard from "./RecordedCourseCard";

export default function RecordedCoursesGrid() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2 }}
      className="relative"
    >
      {/* Glow Background */}
      <div className="absolute inset-0 bg-gradient-to-r from-blue-500/5 via-indigo-500/5 to-purple-500/5 blur-3xl rounded-3xl" />

      {/* Grid */}
      <div className="relative grid md:grid-cols-2 xl:grid-cols-3 gap-8">
        {recordedCourses.map((course, index) => (
          <RecordedCourseCard
            key={course.slug}
            slug={course.slug}
            title={course.title}
            description={course.description}
            duration={course.duration}
            level={course.level}
            image={course.image}
            price={course.price}
            discountedPrice={course.discountedPrice}
            rating={course.rating}
            students={course.students}
            index={index}
          />
        ))}
      </div>
    </motion.div>
  );
}