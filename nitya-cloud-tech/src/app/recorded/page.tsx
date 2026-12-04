"use client";

import Footer from "@/Components/Footer";
import RecordedPageHeader from "./components/RecordedPageHeader";
import RecordedCoursesGrid from "./components/RecordedCourseGrid";

export default function RecordedPage() {
  return (
    <>
      <main
        className="min-h-screen pt-20 pb-24 relative overflow-hidden bg-gradient-to-br from-slate-50 via-white to-blue-50"
      >
        <div className="absolute top-[-10%] right-[-5%] w-[40%] h-[40%] bg-blue-400/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-400/10 rounded-full blur-[120px]" />

        <div className="max-w-7xl mx-auto px-6 relative z-10">
          <RecordedPageHeader />

 <RecordedCoursesGrid />
        </div>
      </main>

      <Footer />
    </>
  );
}