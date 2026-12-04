"use client";

import { useRouter } from "next/navigation";
import {
  BookOpen,
  CreditCard,
  FileText,
  GraduationCap,
  LayoutDashboard,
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
      { href: "/dashboard/courses", label: "My courses", icon: BookOpen },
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
      { href: "/dashboard/billing", label: "Billing & usage", icon: Wallet },
      { href: "/pricing", label: "Plans", icon: CreditCard },
    ],
  },
];

const INSTRUCTOR_NAV: NavGroup[] = [
  {
    title: "Teaching",
    items: [
      { href: "/admin", label: "Instructor console", icon: LayoutDashboard, exact: true },
      { href: "/admin/courses", label: "My courses", icon: BookOpen },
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
      onSignOut={signOut}
      signOutLabel="Sign out"
    >
      {children}
    </AppShell>
  );
}
