"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, LogOut } from "lucide-react";

import { cn } from "@/Components/ui/cn";

import type { NavGroup, NavItem } from "./types";

export function isItemActive(pathname: string, item: NavItem): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export default function Sidebar({
  productName,
  productTagline,
  homeHref,
  nav,
  collapsed,
  onToggleCollapse,
  onSignOut,
  onNavigate,
  signOutLabel = "Sign out",
}: {
  productName: string;
  productTagline: string;
  homeHref: string;
  nav: NavGroup[];
  collapsed: boolean;
  onToggleCollapse?: () => void;
  onSignOut: () => void;
  onNavigate?: () => void;
  signOutLabel?: string;
}) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex items-center gap-2 px-4 py-4", collapsed && "justify-center px-2")}>
        <Link href={homeHref} onClick={onNavigate} className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[var(--ui-brand)] text-[13px] font-bold text-white">
            NC
          </span>
          {!collapsed ? (
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-[var(--ui-text)]">
                {productName}
              </span>
              <span className="block truncate text-[11px] text-[var(--ui-text-subtle)]">
                {productTagline}
              </span>
            </span>
          ) : null}
        </Link>
      </div>

      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-2 pb-3">
        {nav.map((group) => (
          <div key={group.title} className="mb-4">
            {!collapsed ? (
              <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-[var(--ui-text-subtle)]">
                {group.title}
              </p>
            ) : (
              <div className="mx-auto mb-1.5 h-px w-6 bg-[var(--ui-border)]" />
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isItemActive(pathname, item);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        "flex items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-[13px] transition-colors",
                        collapsed && "justify-center px-2",
                        active
                          ? "bg-[var(--ui-brand-soft)] font-medium text-[var(--ui-brand)]"
                          : "text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-muted)] hover:text-[var(--ui-text)]",
                      )}
                    >
                      <Icon size={16} className="shrink-0" aria-hidden="true" />
                      {!collapsed ? <span className="truncate">{item.label}</span> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-[var(--ui-border)] p-2">
        <button
          type="button"
          onClick={onSignOut}
          className={cn(
            "flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-[13px] text-[var(--ui-text-muted)] transition-colors hover:bg-[var(--ui-surface-muted)] hover:text-[var(--ui-text)]",
            collapsed && "justify-center px-2",
          )}
        >
          <LogOut size={16} aria-hidden="true" />
          {!collapsed ? <span>{signOutLabel}</span> : null}
        </button>
        {onToggleCollapse ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="mt-1 hidden w-full items-center justify-center rounded-[8px] py-1.5 text-[var(--ui-text-subtle)] hover:bg-[var(--ui-surface-muted)] hover:text-[var(--ui-text)] lg:flex"
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        ) : null}
      </div>
    </div>
  );
}
