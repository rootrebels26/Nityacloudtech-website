import type { LucideIcon } from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
};

export type NavGroup = { title: string; items: NavItem[] };

export type ShellUser = { email: string; role: string; name?: string };

export type ShellNotification = {
  id: string;
  title: string;
  body?: string;
  href?: string;
};

export const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: "Super admin",
  ADMIN: "Admin",
  INSTRUCTOR: "Instructor",
  STAFF: "Staff",
  USER: "Student",
};
