"use client";

import { motion } from "framer-motion";
import ProtectedVideoPlayer from "../components/ProtectedVideoPlayer";

type RecordedVideo = {
  title: string;
  vdoCipherVideoId: string;
};

type RecordedVideoSectionProps = {
  email: string;
  courseSlug: string;
  selectedVideo: RecordedVideo | null;
  selectedVideoIndex: number;
  totalVideos: number;
  level: string;
};

export default function RecordedVideoSection({
  email,
  courseSlug,
  selectedVideo,
  selectedVideoIndex,
  totalVideos,
  level,
}: RecordedVideoSectionProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div className="rounded-3xl border border-white/10 bg-[#0b1120]/90 backdrop-blur-xl shadow-[0_20px_80px_rgba(0,0,0,0.45)] overflow-hidden">
        <div className="border-b border-white/10 px-6 py-5">
          <div className="flex flex-wrap items-center gap-3 mb-3">
            <span className="text-xs uppercase tracking-[0.25em] text-blue-300/80">
              Now Playing
            </span>

            <span className="text-xs px-3 py-1 rounded-full bg-blue-500/10 text-blue-300 border border-blue-400/20">
              Lecture {selectedVideoIndex + 1} of {totalVideos}
            </span>
          </div>

          <h2 className="text-2xl font-bold text-white">
            {selectedVideo?.title || "Lecture"}
          </h2>

          <p className="text-sm text-slate-400 mt-2">
            Continue learning at your own pace with lifetime access.
          </p>
        </div>

        <div className="p-4 md:p-6">
          {selectedVideo ? (
            <ProtectedVideoPlayer
              email={email.trim().toLowerCase()}
              courseSlug={courseSlug}
              videoId={selectedVideo.vdoCipherVideoId}
            />
          ) : (
            <div className="aspect-video rounded-xl bg-slate-900 border border-white/10 flex items-center justify-center text-slate-400">
              No lecture available.
            </div>
          )}
        </div>

        <div className="border-t border-white/10 px-6 py-5 grid md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
            <p className="text-xs text-slate-400 uppercase tracking-wider mb-2">
              Course Access
            </p>
            <p className="text-white font-semibold">Lifetime Access</p>
          </div>

          <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
            <p className="text-xs text-slate-400 uppercase tracking-wider mb-2">
              Mode
            </p>
            <p className="text-white font-semibold">Recorded Learning</p>
          </div>

          <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
            <p className="text-xs text-slate-400 uppercase tracking-wider mb-2">
              Level
            </p>
            <p className="text-white font-semibold">{level}</p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}