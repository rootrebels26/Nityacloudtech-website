"use client";

import { useRouter } from "next/navigation";
import {
  Activity,
  Award,
  BookOpen,
  ClipboardList,
  CreditCard,
  FileText,
  FlaskConical,
  Gift,
  GraduationCap,
  History,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  Mic,
  Settings,
  ShieldCheck,
  Sparkles,
  Tag,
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
      { href: "/admin", label: "Business Dashboard", icon: LayoutDashboard, exact: true },
      { href: "/admin/audit-logs", label: "Activity & Audit Logs", icon: History },
    ],
  },
  {
    title: "Education",
    items: [
      { href: "/admin/courses", label: "Courses & Syllabus", icon: BookOpen },
      { href: "/admin/batches", label: "Batches & LMS", icon: ClipboardList },
      { href: "/admin/instructors", label: "Instructors", icon: GraduationCap },
      { href: "/admin/users", label: "Students & Users", icon: Users },
      { href: "/admin/enrollments", label: "Enrollments", icon: Award },
    ],
  },
  {
    title: "Communication",
    items: [
      { href: "/admin/chat", label: "All Group Chats", icon: MessageSquare },
      { href: "/admin/popups", label: "Announcements & CMS", icon: Megaphone },
    ],
  },
  {
    title: "AI Products (Unlimited)",
    items: [
      { href: "/admin/ai-resume-builder", label: "AI Resume Builder", icon: FileText },
      { href: "/admin/ai-interview-coach", label: "AI Interview Coach", icon: Mic },
      { href: "/admin/interview-templates", label: "Interview Templates", icon: Sparkles },
    ],
  },
  {
    title: "Commerce",
    items: [
      { href: "/admin/plans", label: "Plans & Pricing", icon: Wallet },
      { href: "/admin/coupons", label: "Coupons & Campaigns", icon: Tag },
      { href: "/admin/orders", label: "Payments & Refunds", icon: CreditCard },
      { href: "/admin/analytics", label: "Revenue & Reports", icon: TrendingUp },
    ],
  },
  {
    title: "Access Management",
    items: [
      { href: "/admin/ai-products", label: "Free Modes, Trials & Grants", icon: Gift },
    ],
  },
  {
    title: "Platform",
    items: [
      { href: "/admin/monitoring", label: "Monitoring & Health", icon: Activity },
      { href: "/admin/testing", label: "Testing Center", icon: FlaskConical },
      { href: "/admin/settings", label: "Settings & Security", icon: Settings },
    ],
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
    items: [{ href: "/dashboard", label: "Student view", icon: ShieldCheck }],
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
    await fetch("/api/session", { method: "DELETE" });
    router.push("/login");
    router.refresh();
  };

  return (
    <AppShell
      productName="Nitya CloudTech"
      productTagline={isAdmin ? "Admin console" : "Instructor console"}
      homeHref="/admin"
      nav={isAdmin ? ADMIN_NAV : INSTRUCTOR_NAV}
      user={{ email, role }}
      defaultCollapsed
      hoverExpand
      onSignOut={signOut}
    >
      {children}
    </AppShell>
  );
}
