"use client";

import { useRouter } from "next/navigation";
import {
  Activity,
  BookOpen,
  ClipboardList,
  CreditCard,
  FlaskConical,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";

import AppShell from "./app-shell";
import type { NavGroup } from "./types";

const ADMIN_NAV: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
      { href: "/admin/analytics", label: "Analytics", icon: TrendingUp },
      { href: "/admin/monitoring", label: "Monitoring & logs", icon: Activity },
      { href: "/admin/testing", label: "Testing center", icon: FlaskConical },
    ],
  },
  {
    title: "People",
    items: [
      { href: "/admin/users", label: "Students & instructors", icon: Users },
      { href: "/admin/enrollments", label: "Enrollments", icon: BookOpen },
    ],
  },
  {
    title: "Learning",
    items: [
      { href: "/admin/courses", label: "Courses & classes", icon: BookOpen },
      { href: "/admin/batches", label: "Batches & LMS", icon: ClipboardList },
      { href: "/admin/chat", label: "Group chat", icon: MessageSquare },
      { href: "/admin/orders", label: "Orders", icon: CreditCard },
    ],
  },
  {
    title: "Business",
    items: [
      { href: "/admin/ai-products", label: "AI access & grants", icon: ShieldCheck },
      { href: "/admin/plans", label: "Plans & pricing", icon: Wallet },
      { href: "/admin/popups", label: "Announcements", icon: Megaphone },
    ],
  },
  {
    title: "Website",
    items: [{ href: "/admin/settings", label: "Settings & controls", icon: Settings }],
  },
];

const INSTRUCTOR_NAV: NavGroup[] = [
  {
    title: "Teaching",
    items: [
      { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
      { href: "/admin/batches", label: "My batches & LMS", icon: ClipboardList },
      { href: "/admin/courses", label: "My courses", icon: BookOpen },
      { href: "/admin/chat", label: "Batch chat", icon: MessageSquare },
    ],
  },
  {
    title: "Account",
    items: [{ href: "/dashboard", label: "Student view", icon: Users }],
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

  const signOut = async () => {
    await fetch("/api/admin/session", { method: "DELETE" });
    router.push("/admin/login");
  };

  return (
    <AppShell
      productName="Nitya CloudTech"
      productTagline={isAdmin ? "Admin console" : "Instructor console"}
      homeHref="/admin"
      nav={isAdmin ? ADMIN_NAV : INSTRUCTOR_NAV}
      user={{ email, role }}
      onSignOut={signOut}
    >
      {children}
    </AppShell>
  );
}
