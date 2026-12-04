"use client";

import { motion } from "framer-motion";
import { PlayCircle } from "lucide-react";

type RecordedVideo = {
  title: string;
  vdoCipherVideoId: string;
};

type RecordedLectureSidebarProps = {
  videos?: RecordedVideo[];
  selectedVideoIndex: number;
  onSelectVideo: (index: number) => void;
};

export default function RecordedLectureSidebar({
  videos,
  selectedVideoIndex,
  onSelectVideo,
}: RecordedLectureSidebarProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl p-5 sticky top-24"
    >
      <div className="flex items-center justify-between mb-5 gap-3">
        <h3 className="text-xl font-bold text-white">Course Content</h3>
        <span className="text-xs px-3 py-1 rounded-full bg-blue-500/10 text-blue-300 border border-blue-400/20 whitespace-nowrap">
          {videos?.length || 0} Lectures
        </span>
      </div>

      <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
        {videos && videos.length > 0 ? (
          videos.map((video, index) => {
            const isActive = index === selectedVideoIndex;

            return (
              <button
                key={`${video.vdoCipherVideoId}-${index}`}
                onClick={() => onSelectVideo(index)}
                className={`w-full text-left rounded-2xl border p-4 transition-all ${
                  isActive
                    ? "border-blue-400 bg-blue-500/10 shadow-[0_0_30px_rgba(59,130,246,0.18)]"
                    : "border-white/10 bg-white/5 hover:bg-white/10"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-1 flex h-9 w-9 items-center justify-center rounded-full ${
                      isActive
                        ? "bg-blue-500/20 text-blue-300"
                        : "bg-white/10 text-slate-300"
                    }`}
                  >
                    <PlayCircle size={18} />
                  </div>

                  <div className="flex-1">
                    <p className="text-white font-medium leading-snug">
                      {video.title}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Lecture {index + 1}
                    </p>
                  </div>
                </div>
              </button>
            );
          })
        ) : (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-slate-400">
            No lectures added yet.
          </div>
        )}
      </div>
    </motion.div>
  );
}