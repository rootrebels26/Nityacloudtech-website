"use client";

import { useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { Star, X, BookOpen, User, Briefcase, MessageSquare } from "lucide-react";
import { programs, Program } from "../../data/programData";

interface Review {
  name: string;
  role: string;
  message: string;
  rating: number;
}

export default function ReviewFormPage() {
  const { slug } = useParams();
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);

  const slugStr = Array.isArray(slug) ? slug[0] : slug;
  const program: Program | undefined = slugStr ? programs[slugStr] : undefined;

  const [review, setReview] = useState<Review>({
    name: "",
    role: "",
    message: "",
    rating: 5,
  });

  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/save_reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...review, slug: slugStr }),
      });
      const data = await res.json();
      if (data.success) {
        setSubmitted(true);
        setReview({ name: "", role: "", message: "", rating: 5 });
        setTimeout(() => setSubmitted(false), 2500);
      } else {
        alert("Failed: " + data.message);
      }
    } catch (err) {
      console.error(err);
      alert("Something went wrong while submitting the review.");
    }
  };

  const preventScroll = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    e.preventDefault();

  const handleClose = () => router.back();

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-gray-50 px-4 overflow-auto">
      <div
        ref={containerRef}
        className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6 sm:p-8 relative transition-all duration-300"
      >
        {/* Close button */}
        <button
          onClick={handleClose}
          className="absolute top-3 right-3 text-gray-400 hover:text-gray-600"
        >
          <X size={24} />
        </button>

        {/* Heading */}
        <div className="text-center mb-4">
          <div className="flex flex-wrap items-center justify-center gap-2 mb-1">
            <BookOpen className="text-blue-600" size={24} />
            <span className="text-blue-600 text-lg font-semibold">
              Share Your Experience in
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
            {program?.title || "this Program"}
          </h1>
        </div>

        <p className="text-gray-500 text-center text-sm mb-4">
          Help other learners by sharing your feedback about this program.
        </p>

        {/* Success message */}
        {submitted ? (
          <div className="flex flex-col items-center justify-center py-6 space-y-2 animate-fadeIn">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center shadow-lg transform scale-0 animate-pop">
              <svg
                className="w-10 h-10 text-green-600"
                fill="none"
                stroke="currentColor"
                strokeWidth={3}
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div className="bg-white p-4 rounded-2xl shadow w-full max-w-sm text-center">
              <h3 className="text-xl font-bold text-gray-900 mb-1">
                Review Submitted!
              </h3>
              <p className="text-gray-500 text-sm">
                Thank you! Your feedback helps other learners make better choices.
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            {/* Name */}
            <div className="relative">
              <User className="absolute top-3 left-3 text-gray-400" />
              <input
                type="text"
                placeholder="Your Name"
                value={review.name}
                onChange={(e) => setReview({ ...review, name: e.target.value })}
                onFocus={preventScroll}
                className="w-full p-3 pl-10 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-700 placeholder-gray-400 shadow-sm text-sm"
                required
              />
            </div>

            {/* Role */}
            <div className="relative">
              <Briefcase className="absolute top-3 left-3 text-gray-400" />
              <input
                type="text"
                placeholder="Your Role / Profession"
                value={review.role}
                onChange={(e) => setReview({ ...review, role: e.target.value })}
                onFocus={preventScroll}
                className="w-full p-3 pl-10 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-700 placeholder-gray-400 shadow-sm text-sm"
                required
              />
            </div>

            {/* Message */}
            <div className="relative">
              <MessageSquare className="absolute top-3 left-3 text-gray-400" />
              <textarea
                placeholder="Your Message"
                value={review.message}
                onChange={(e) => setReview({ ...review, message: e.target.value })}
                onFocus={preventScroll}
                className="w-full p-3 pl-10 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-700 placeholder-gray-400 shadow-sm min-h-[100px] text-sm"
                required
              />
            </div>

            {/* Rating */}
            <div className="flex items-center gap-2">
              <span className="text-gray-700 font-medium text-sm">Rating:</span>
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  size={22}
                  className={`cursor-pointer transition-colors ${
                    review.rating >= star ? "text-yellow-400" : "text-gray-300"
                  } hover:text-yellow-400`}
                  onClick={() => setReview({ ...review, rating: star })}
                />
              ))}
            </div>

            {/* Submit */}
            <button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-semibold shadow transition-all text-sm"
            >
              Submit Review
            </button>
          </form>
        )}
      </div>
    </div>
  );
}