"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  BookOpen,
  ClipboardList,
  CreditCard,
  FileText,
  Gift,
  GraduationCap,
  History,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  Mic,
  Settings,
  Sparkles,
  Tag,
  TrendingUp,
  Upload,
  Users,
  Wallet,
} from "lucide-react";

import AppShell from "./app-shell";
import type { NavGroup, ShellNotification } from "./types";

const ADMIN_NAV: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { href: "/admin/dashboard", label: "Business Dashboard", icon: LayoutDashboard, exact: true },
      { href: "/admin/analytics", label: "Revenue & Reports", icon: TrendingUp },
      { href: "/admin/audit-logs", label: "Activity & Audit Logs", icon: History },
    ],
  },
  {
    title: "Education",
    items: [
      { href: "/admin/courses", label: "Courses & Syllabus", icon: BookOpen },
      { href: "/admin/instructors", label: "Instructors", icon: GraduationCap },
      { href: "/admin/users", label: "Students & Users", icon: Users },
      { href: "/admin/enrollments", label: "Enrollments", icon: Award },
      { href: "/admin/chat", label: "All Group Chats", icon: MessageSquare },
    ],
  },
  {
    title: "AI & Trials",
    items: [
      { href: "/admin/ai-resume-builder", label: "AI Resume Builder", icon: FileText },
      { href: "/admin/ai-interview-coach", label: "AI Interview Coach", icon: Mic },
      { href: "/admin/interview-templates", label: "Interview Templates", icon: Sparkles },
      { href: "/admin/ai-products", label: "Trials & Gifts", icon: Gift },
    ],
  },
  {
    title: "Commerce",
    items: [
      { href: "/admin/plans", label: "Plans & Pricing", icon: Wallet },
      { href: "/admin/coupons", label: "Coupons & Campaigns", icon: Tag },
      { href: "/admin/orders", label: "Payments & Refunds", icon: CreditCard },
    ],
  },
  {
    title: "Settings",
    items: [
      { href: "/admin/popups", label: "Announcements & CMS", icon: Megaphone },
      { href: "/admin/settings", label: "Settings & Security", icon: Settings },
    ],
  },
];

const INSTRUCTOR_NAV: NavGroup[] = [
  {
    title: "Teaching",
    items: [
      { href: "/instructor/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
      { href: "/instructor/courses", label: "Courses", icon: BookOpen },
      { href: "/instructor/upload-lecture", label: "Upload Lecture", icon: Upload },
      { href: "/instructor/chat", label: "Course Chat", icon: MessageSquare },
    ],
  },
];

export default function AdminShell({
  email,
  role,
  children,
}: {
  email: string;
  role: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const isAdmin = role === "SUPER_ADMIN" || role === "ADMIN";
  const [notifications, setNotifications] = useState<ShellNotification[]>([]);

  const loadNotifications = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await fetch("/api/user/proxy/lms/me/notifications", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        items?: {
          id: number;
          kind: string;
          title: string;
          body?: string | null;
          link_url?: string | null;
          is_read: boolean;
        }[];
      };
      const unread = (json.items ?? [])
        .filter((n) => !n.is_read && n.kind === "admin_enrollment")
        .slice(0, 15)
        .map((n) => ({
          id: String(n.id),
          title: n.title,
          body: n.body ?? undefined,
          href: n.link_url || "/admin/enrollments",
        }));
      setNotifications(unread);
    } catch {
      // Non-blocking background poll
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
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
  }, [isAdmin, loadNotifications]);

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
      productTagline={isAdmin ? "Admin console" : "Instructor console"}
      homeHref={isAdmin ? "/admin" : "/instructor"}
      nav={isAdmin ? ADMIN_NAV : INSTRUCTOR_NAV}
      user={{ email, role }}
      notifications={isAdmin ? notifications : []}
      onMarkAllRead={isAdmin ? markAllRead : undefined}
      defaultCollapsed
      hoverExpand
      onSignOut={signOut}
    >
      {children}
    </AppShell>
  );
}
