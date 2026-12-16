"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  Bell,
  BookOpen,
  CalendarCheck,
  ClipboardList,
  CreditCard,
  FileText,
  GraduationCap,
  LayoutDashboard,
  MessageSquare,
  Mic,
  Wallet,
} from "lucide-react";

import AppShell from "./app-shell";
import type { NavGroup, ShellNotification } from "./types";

const NAV: NavGroup[] = [
  {
    title: "Learning",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
      { href: "/dashboard/courses", label: "My courses", icon: BookOpen },
      { href: "/dashboard/assignments", label: "Assignments", icon: ClipboardList },
      { href: "/dashboard/attendance", label: "Attendance", icon: CalendarCheck },
      { href: "/dashboard/chat", label: "Course group chat", icon: MessageSquare },
      { href: "/dashboard/certificates", label: "Certificates", icon: Award },
    ],
  },
  {
    title: "AI tools",
    items: [
      { href: "/dashboard/ai-resume-builder", label: "AI Resume Builder", icon: FileText },
      { href: "/dashboard/interview", label: "Interview Coach", icon: Mic },
    ],
  },
  {
    title: "Account",
    items: [
      { href: "/dashboard/billing", label: "Billing & quotas", icon: Wallet },
      { href: "/dashboard/notifications", label: "Notifications", icon: Bell },
      { href: "/pricing", label: "Plans", icon: CreditCard },
    ],
  },
];

const INSTRUCTOR_NAV: NavGroup[] = [
  {
    title: "Teaching",
    items: [
      { href: "/instructor", label: "Instructor console", icon: LayoutDashboard, exact: true },
      { href: "/instructor/courses", label: "My courses", icon: BookOpen },
      { href: "/instructor/chat", label: "Course group chat", icon: MessageSquare },
    ],
  },
];

export default function LearnerShell({
  email,
  role,
  children,
}: {
  email: string;
  role: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const isStaff = role === "INSTRUCTOR";
  const [notifications, setNotifications] = useState<ShellNotification[]>([]);

  const loadNotifications = useCallback(async () => {
    if (isStaff) return;
    try {
      const res = await fetch("/api/user/proxy/lms/me/notifications", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        items?: {
          id: number;
          title: string;
          body?: string | null;
          link_url?: string | null;
          is_read: boolean;
        }[];
      };
      const unread = (json.items ?? [])
        .filter((n) => !n.is_read)
        .slice(0, 15)
        .map((n) => ({
          id: String(n.id),
          title: n.title,
          body: n.body ?? undefined,
          href: n.link_url || "/dashboard/notifications",
        }));
      setNotifications(unread);
    } catch {
      // Non-blocking background poll
    }
  }, [isStaff]);

  useEffect(() => {
    if (isStaff) return;
    const initTimer = setTimeout(() => {
      void loadNotifications();
    }, 0);
    const timer = setInterval(() => {
      void loadNotifications();
    }, 20000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(timer);
    };
  }, [isStaff, loadNotifications]);

  const markAllRead = async () => {
    setNotifications([]);
    await fetch("/api/user/proxy/lms/me/notifications/read-all", {
      method: "POST",
    }).catch(() => {});
  };

  const signOut = async () => {
    await fetch("/api/session", { method: "DELETE" });
    router.push("/");
    router.refresh();
  };

  return (
    <AppShell
      productName="Nitya CloudTech"
      productTagline="Learning portal"
      homeHref="/dashboard"
      nav={isStaff ? INSTRUCTOR_NAV : NAV}
      user={{ email, role }}
      notifications={notifications}
      onMarkAllRead={markAllRead}
      defaultCollapsed
      hoverExpand
      onSignOut={signOut}
      signOutLabel="Sign out"
    >
      {children}
    </AppShell>
  );
}
