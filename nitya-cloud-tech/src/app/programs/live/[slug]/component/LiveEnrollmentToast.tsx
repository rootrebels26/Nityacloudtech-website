"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Flame,
  TrendingUp,
  Users,
  Radio,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

interface EnrollmentData {
  success: boolean;
  names: string[];
  total: number;
  todayTotal: number;
  recentTotal: number;
}

type ActivityItem = {
  type: "name" | "message" | "count";
  value: string;
};

const fallbackNames = [
  "Aarav K",
  "Priya",
  "Rohit S",
  "Sneha",
  "Aditya VS",
  "Nisha",
  "Kunal",
  "Meera Naik",
  "Sophia",
  "Ethan",
  "Liam",
  "Olivia R",
  "Noah",
  "George",
];

const fallbackMessages = [
  "Someone recently enrolled in this program",
  "A learner just joined this live batch",
  "New enrollment activity detected",
  "Learners are actively joining this program",
  "Spots are filling fast in this program",
  "This live batch is getting strong interest",
];

const timeLabels = ["Just now", "1 min ago", "2 min ago", "A few moments ago"];

function getRandomNumber(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function getRandomItem<T>(arr: T[]) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function maskName(name: string) {
  if (!name) return "Learner";
  return name.length <= 3
    ? name
    : `${name[0]}${"*".repeat(name.length - 2)}${name[name.length - 1]}`;
}

export default function LiveEnrollmentToast() {
  const [data, setData] = useState<EnrollmentData>({
    success: false,
    names: [],
    total: 0,
    todayTotal: 0,
    recentTotal: 0,
  });

  const [show, setShow] = useState(false);
  const [currentItem, setCurrentItem] = useState<ActivityItem | null>(null);
  const [timeLabel, setTimeLabel] = useState("Just now");

  const [fallbackRecentCount, setFallbackRecentCount] = useState(2);
  const [fallbackTodayCount, setFallbackTodayCount] = useState(5);

  const fetchEnrollments = async () => {
    try {
      const res = await fetch("/api/live-enrollments", {
        cache: "no-store",
      });

      const result = await res.json();

      setData({
        success: Boolean(result.success),
        names: Array.isArray(result.names) ? result.names : [],
        total: Number(result.total || 0),
        todayTotal: Number(result.todayTotal || 0),
        recentTotal: Number(result.recentTotal || 0),
      });
    } catch (error) {
      console.error("Failed to fetch enrollments:", error);
    }
  };

  useEffect(() => {
    const t0 = setTimeout(() => {
      void fetchEnrollments();
    }, 0);

    const refreshInterval = setInterval(fetchEnrollments, 30000);

    return () => {
      clearTimeout(t0);
      clearInterval(refreshInterval);
    };
  }, []);

  const hasRealEnrollments = data.names.length > 0;
  const hasRecentEnrollments = data.recentTotal > 0;
  const hasTodayEnrollments = data.todayTotal > 0;

  const activityItems = useMemo<ActivityItem[]>(() => {
    if (hasRealEnrollments) {
      return data.names.map((name) => ({
        type: "name",
        value: name,
      }));
    }

    return [
      {
        type: "name",
        value: getRandomItem(fallbackNames),
      },
      {
        type: "message",
        value: getRandomItem(fallbackMessages),
      },
      {
        type: "count",
        value: `${getRandomNumber(1, 3)} learners joined recently`,
      },
      {
        type: "count",
        value: `${getRandomNumber(4, 9)} enrollments today`,
      },
    ];
  }, [hasRealEnrollments, data.names]);

  useEffect(() => {
    if (activityItems.length === 0) return;

    let timeoutId: NodeJS.Timeout;
    let hideTimeoutId: NodeJS.Timeout;

    const showRandomToast = () => {
      const randomItem = getRandomItem(activityItems);

      setCurrentItem(randomItem);
      setTimeLabel(getRandomItem(timeLabels));
      setFallbackRecentCount(getRandomNumber(1, 3));
      setFallbackTodayCount(getRandomNumber(4, 9));
      setShow(true);

      hideTimeoutId = setTimeout(() => {
        setShow(false);
      }, getRandomNumber(4200, 5200));

      timeoutId = setTimeout(() => {
        showRandomToast();
      }, getRandomNumber(9000, 15000));
    };

    const firstDelay = setTimeout(showRandomToast, 2500);

    return () => {
      clearTimeout(firstDelay);
      clearTimeout(timeoutId);
      clearTimeout(hideTimeoutId);
    };
  }, [activityItems]);

  if (!currentItem) return null;

  const mainMessage = hasRealEnrollments
    ? `${currentItem.value} recently enrolled`
    : currentItem.type === "name"
      ? `${maskName(currentItem.value)} is exploring this program`
      : currentItem.value;

  const recentCount = hasRecentEnrollments
    ? data.recentTotal
    : fallbackRecentCount;

  const todayCount = hasTodayEnrollments
    ? data.todayTotal
    : fallbackTodayCount;

  return (
    <div className="fixed bottom-6 left-6 z-[9998] hidden md:block">
      <AnimatePresence>
        {show && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="relative w-full overflow-hidden rounded-2xl border border-white/15 bg-slate-950/95 p-3 text-white shadow-2xl backdrop-blur-xl sm:w-[360px] sm:rounded-3xl sm:p-4 md:w-[390px]"
          >
            <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-cyan-400/20 blur-3xl sm:h-32 sm:w-32" />
            <div className="absolute -bottom-12 -left-12 h-28 w-28 rounded-full bg-emerald-400/20 blur-3xl sm:h-32 sm:w-32" />

            <div className="relative mb-2 flex items-center justify-between gap-2 sm:mb-3">
              <div className="flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 sm:px-3 sm:py-1.5">
                <span className="relative flex h-2 w-2 sm:h-2.5 sm:w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400 sm:h-2.5 sm:w-2.5" />
                </span>
                <span className="text-[10px] font-semibold text-emerald-200 sm:text-[11px]">
                  Live Activity
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1 text-[10px] text-slate-400 sm:text-[11px]">
                <Radio size={11} className="sm:h-3 sm:w-3" />
                {timeLabel}
              </div>
            </div>

            <div className="relative flex items-start gap-2.5 sm:gap-3">
              <motion.div
                animate={{ scale: [1, 1.07, 1] }}
                transition={{ duration: 1.8, repeat: Infinity }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/20 bg-emerald-500/15 text-emerald-300 sm:h-11 sm:w-11 sm:rounded-2xl"
              >
                {hasRealEnrollments ? (
                  <CheckCircle2 size={18} />
                ) : (
                  <TrendingUp size={18} />
                )}
              </motion.div>

              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-xs font-semibold leading-snug sm:text-sm">
                  {mainMessage}
                </p>

                <p className="mt-1 line-clamp-1 text-[11px] leading-relaxed text-slate-300 sm:text-xs">
                  Microsoft Fabric Data Engineering Live Program
                </p>

                <div className="mt-2 grid gap-1.5 sm:mt-3 sm:gap-2">
                  <div className="flex items-center gap-1.5 rounded-full border border-cyan-400/15 bg-cyan-400/10 px-2.5 py-1.5 sm:gap-2 sm:px-3 sm:py-2">
                    <Flame size={12} className="shrink-0 text-cyan-300 sm:h-3.5 sm:w-3.5" />
                    <p className="truncate text-[10px] font-medium text-slate-100 sm:text-[11px]">
                      {recentCount} learner{recentCount > 1 ? "s" : ""} joined recently
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 rounded-full border border-emerald-400/15 bg-emerald-400/10 px-2.5 py-1.5 sm:gap-2 sm:px-3 sm:py-2">
                    <Users size={12} className="shrink-0 text-emerald-300 sm:h-3.5 sm:w-3.5" />
                    <p className="truncate text-[10px] font-medium text-slate-100 sm:text-[11px]">
                      {todayCount} enrollment{todayCount > 1 ? "s" : ""} today
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="relative mt-2.5 h-1 overflow-hidden rounded-full bg-white/10 sm:mt-3">
              <motion.div
                key={`${currentItem.value}-${timeLabel}`}
                initial={{ width: "100%" }}
                animate={{ width: "0%" }}
                transition={{ duration: 5, ease: "linear" }}
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-400 to-emerald-400"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}