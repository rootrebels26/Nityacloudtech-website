"use client";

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
import type { NavGroup } from "./types";

const NAV: NavGroup[] = [
  {
    title: "Learning",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
      { href: "/dashboard/courses", label: "My courses & batches", icon: BookOpen },
      { href: "/dashboard/assignments", label: "Assignments", icon: ClipboardList },
      { href: "/dashboard/attendance", label: "Attendance", icon: CalendarCheck },
      { href: "/dashboard/chat", label: "Batch group chat", icon: MessageSquare },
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
      { href: "/admin", label: "Instructor console", icon: LayoutDashboard, exact: true },
      { href: "/admin/batches", label: "My batches & LMS", icon: ClipboardList },
      { href: "/admin/courses", label: "My courses", icon: BookOpen },
      { href: "/admin/chat", label: "Batch chat", icon: MessageSquare },
    ],
  },
  {
    title: "Student view",
    items: [{ href: "/dashboard", label: "Learning dashboard", icon: GraduationCap, exact: true }],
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

  const signOut = async () => {
    await fetch("/api/session", { method: "DELETE" });
    router.push("/login");
  };

  return (
    <AppShell
      productName="Nitya CloudTech"
      productTagline="Learning portal"
      homeHref="/dashboard"
      nav={isStaff ? INSTRUCTOR_NAV : NAV}
      user={{ email, role }}
      defaultCollapsed
      hoverExpand
      onSignOut={signOut}
      signOutLabel="Sign out"
    >
      {children}
    </AppShell>
  );
}
