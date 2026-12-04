"use client";

import { Layers3, BookOpen, FileText } from "lucide-react";

type ActiveTab = "overview" | "curriculum" | "resources";

type RecordedCourseTabsProps = {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  overview: string;
  curriculum: string[];
};

export default function RecordedCourseTabs({
  activeTab,
  onTabChange,
  overview,
  curriculum,
}: RecordedCourseTabsProps) {
  return (
    <div className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl p-6">
      <div className="flex flex-wrap gap-3 mb-6">
        <button
          onClick={() => onTabChange("overview")}
          className={`px-4 py-2 rounded-xl text-sm font-medium transition ${
            activeTab === "overview"
              ? "bg-blue-500 text-white"
              : "bg-white/5 text-slate-300 border border-white/10 hover:bg-white/10"
          }`}
        >
          Overview
        </button>

        <button
          onClick={() => onTabChange("curriculum")}
          className={`px-4 py-2 rounded-xl text-sm font-medium transition ${
            activeTab === "curriculum"
              ? "bg-blue-500 text-white"
              : "bg-white/5 text-slate-300 border border-white/10 hover:bg-white/10"
          }`}
        >
          Curriculum
        </button>

        <button
          onClick={() => onTabChange("resources")}
          className={`px-4 py-2 rounded-xl text-sm font-medium transition ${
            activeTab === "resources"
              ? "bg-blue-500 text-white"
              : "bg-white/5 text-slate-300 border border-white/10 hover:bg-white/10"
          }`}
        >
          Resources
        </button>
      </div>

      {activeTab === "overview" && (
        <div>
          <div className="flex items-center gap-2 mb-4">
            <Layers3 size={18} className="text-blue-300" />
            <h3 className="text-xl font-semibold text-white">
              Course Overview
            </h3>
          </div>

          <p className="text-slate-300 leading-relaxed">{overview}</p>
        </div>
      )}

      {activeTab === "curriculum" && (
        <div>
          <div className="flex items-center gap-2 mb-4">
            <BookOpen size={18} className="text-blue-300" />
            <h3 className="text-xl font-semibold text-white">
              Curriculum
            </h3>
          </div>

          <div className="space-y-3">
            {curriculum.map((item, index) => (
              <div
                key={index}
                className="rounded-xl border border-white/10 bg-white/5 p-4 text-slate-200"
              >
                {index + 1}. {item}
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "resources" && (
        <div>
          <div className="flex items-center gap-2 mb-4">
            <FileText size={18} className="text-blue-300" />
            <h3 className="text-xl font-semibold text-white">
              Resources
            </h3>
          </div>

          <p className="text-slate-400 leading-relaxed">
            Resources, notes, assignments, PDFs, and bonus files can be shown here later.
          </p>
        </div>
      )}
    </div>
  );
}