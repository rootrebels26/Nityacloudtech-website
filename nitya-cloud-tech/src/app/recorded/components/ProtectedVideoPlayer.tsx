"use client";

import { useEffect, useMemo, useState } from "react";

type ProtectedVideoPlayerProps = {
  email: string;
  courseSlug: string;
  videoId: string;
};

export default function ProtectedVideoPlayer({
  email,
  courseSlug,
  videoId,
}: ProtectedVideoPlayerProps) {
  const [otpData, setOtpData] = useState<{
    otp: string;
    playbackInfo: string;
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadVideoAccess = async () => {
      try {
        setLoading(true);
        setError("");
        setOtpData(null);

        const res = await fetch("/api/recorded/video_access", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email,
            courseSlug,
            videoId,
          }),
        });

        const data = await res.json();

        if (!res.ok) {
          setError(data?.message || "Failed to load secure video.");
          return;
        }

        if (!data?.otp || !data?.playbackInfo) {
          setError("Invalid secure playback response.");
          return;
        }

        setOtpData({
          otp: data.otp,
          playbackInfo: data.playbackInfo,
        });
      } catch (err) {
        setError("Something went wrong while loading video.");
      } finally {
        setLoading(false);
      }
    };

    if (email && courseSlug && videoId) {
      loadVideoAccess();
    }
  }, [email, courseSlug, videoId]);

  const iframeSrc = useMemo(() => {
    if (!otpData) return "";

    const params = new URLSearchParams({
      otp: otpData.otp,
      playbackInfo: otpData.playbackInfo,
    });

    return `https://player.vdocipher.com/v2/?${params.toString()}`;
  }, [otpData]);

  if (loading) {
    return (
      <div className="aspect-video rounded-xl bg-slate-900 border border-white/10 flex items-center justify-center text-slate-400">
        Loading secure video...
      </div>
    );
  }

  if (error) {
    return (
      <div className="aspect-video rounded-xl bg-slate-900 border border-red-500/20 flex items-center justify-center text-red-400 text-sm px-6 text-center">
        {error}
      </div>
    );
  }

  if (!iframeSrc) {
    return (
      <div className="aspect-video rounded-xl bg-slate-900 border border-white/10 flex items-center justify-center text-slate-400">
        Secure player unavailable.
      </div>
    );
  }

  return (
    <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-white/10 bg-black">
      <iframe
        key={iframeSrc}
        src={iframeSrc}
        className="absolute inset-0 h-full w-full border-0"
        allow="encrypted-media"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        title="Secure Course Video"
      />
    </div>
  );
}