"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
import { Bell, ChevronRight, LogOut, Menu, Search, UserRound } from "lucide-react";

import { Avatar, Badge, DropdownMenu, IconButton, MenuItem } from "@/Components/ui";
import { ThemeToggle } from "@/Components/theme/theme-toggle";

import { ROLE_LABEL } from "./types";
import type { NavGroup, ShellNotification, ShellUser } from "./types";
import { isItemActive } from "./sidebar";

export default function Topbar({
  productName,
  homeHref,
  nav,
  user,
  notifications,
  onMarkAllRead,
  onOpenDrawer,
  onSignOut,
  signOutLabel = "Sign out",
}: {
  productName: string;
  homeHref: string;
  nav: NavGroup[];
  user: ShellUser;
  notifications: ShellNotification[];
  onMarkAllRead?: () => void;
  onOpenDrawer: () => void;
  onSignOut: () => void;
  signOutLabel?: string;
}) {
  const pathname = usePathname();
  const [query, setQuery] = React.useState("");
  const [bellOpen, setBellOpen] = React.useState(false);

  React.useEffect(() => {
    setBellOpen(false);
    setQuery("");
  }, [pathname]);

  const flat = React.useMemo(
    () => nav.flatMap((group) => group.items.map((item) => ({ group: group.title, item }))),
    [nav],
  );
  const current = flat.find(({ item }) => isItemActive(pathname, item));
  const results = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    return flat.filter(({ item }) => item.label.toLowerCase().includes(needle)).slice(0, 6);
  }, [flat, query]);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--ui-border)] bg-[var(--ui-surface)]/92 backdrop-blur">
      <div className="flex h-14 items-center gap-3 px-3 sm:px-5">
        <IconButton label="Open navigation" className="lg:hidden" onClick={onOpenDrawer}>
          <Menu size={18} />
        </IconButton>

        <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-xs sm:flex">
          <Link href={homeHref} className="text-[var(--ui-text-subtle)] hover:text-[var(--ui-text)]">
            {productName}
          </Link>
          {current ? (
            <>
              <ChevronRight size={12} className="text-[var(--ui-text-subtle)]" aria-hidden="true" />
              <span className="text-[var(--ui-text-subtle)]">{current.group}</span>
              <ChevronRight size={12} className="text-[var(--ui-text-subtle)]" aria-hidden="true" />
              <span className="truncate font-medium text-[var(--ui-text)]">{current.item.label}</span>
            </>
          ) : null}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <ThemeToggle />
          <div className="relative hidden md:block">
            <Search
              size={14}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ui-text-subtle)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Jump to…"
              aria-label="Search pages"
              className="h-9 w-52 rounded-[8px] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] pl-8 pr-2 text-xs text-[var(--ui-text)] placeholder:text-[var(--ui-text-subtle)] focus:border-[var(--ui-brand)] focus:outline-none focus:ring-4 focus:ring-[var(--ui-ring)]"
            />
            {results.length > 0 ? (
              <ul className="ui-rise absolute right-0 top-11 z-50 w-64 rounded-[10px] border border-[var(--ui-border)] bg-[var(--ui-surface)] p-1 shadow-[var(--ui-shadow)]">
                {results.map(({ group, item }) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className="flex items-center gap-2 rounded-[6px] px-2.5 py-2 text-xs text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-muted)] hover:text-[var(--ui-text)]"
                      >
                        <Icon size={14} aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                        <span className="ml-auto shrink-0 text-[10px] text-[var(--ui-text-subtle)]">
                          {group}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>

          <div className="relative">
            <IconButton
              label={
                notifications.length
                  ? `Notifications (${notifications.length} unread)`
                  : "Notifications"
              }
              onClick={() => setBellOpen((value) => !value)}
              aria-expanded={bellOpen}
            >
              <Bell size={17} />
              {notifications.length > 0 ? (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--ui-danger)] px-1 text-[10px] font-semibold text-white">
                  {notifications.length > 9 ? "9+" : notifications.length}
                </span>
              ) : null}
            </IconButton>
            {bellOpen ? (
              <div className="ui-rise absolute right-0 top-11 z-50 w-80 rounded-[10px] border border-[var(--ui-border)] bg-[var(--ui-surface)] p-2 shadow-[var(--ui-shadow)]">
                <div className="flex items-center justify-between px-2 py-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ui-text-subtle)]">
                    Notifications
                  </p>
                  {notifications.length > 0 && onMarkAllRead ? (
                    <button
                      type="button"
                      onClick={() => {
                        onMarkAllRead();
                        setBellOpen(false);
                      }}
                      className="text-[11px] font-medium text-[var(--ui-brand)] hover:underline"
                    >
                      Mark all read
                    </button>
                  ) : null}
                </div>
                {notifications.length === 0 ? (
                  <p className="px-2 py-3 text-xs text-[var(--ui-text-muted)]">
                    Nothing new right now.
                  </p>
                ) : (
                  <ul className="max-h-72 space-y-1 overflow-y-auto">
                    {notifications.map((item) => (
                      <li key={item.id}>
                        <Link
                          href={item.href ?? "#"}
                          onClick={() => setBellOpen(false)}
                          className="block rounded-[6px] px-2 py-2 hover:bg-[var(--ui-surface-muted)]"
                        >
                          <span className="block text-xs font-medium text-[var(--ui-text)]">
                            {item.title}
                          </span>
                          {item.body ? (
                            <span className="mt-0.5 block line-clamp-2 text-[11px] text-[var(--ui-text-muted)]">
                              {item.body}
                            </span>
                          ) : null}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>

          <DropdownMenu
            label="Account menu"
            trigger={
              <span className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 hover:bg-[var(--ui-surface-muted)]">
                <Avatar name={user.name || user.email} />
                <span className="hidden max-w-[150px] truncate text-xs text-[var(--ui-text-muted)] sm:block">
                  {user.email}
                </span>
              </span>
            }
          >
            <div className="px-2.5 py-2">
              <p className="truncate text-xs font-medium text-[var(--ui-text)]">
                {user.name || user.email}
              </p>
              <p className="mt-1">
                <Badge tone="brand">{ROLE_LABEL[user.role] ?? user.role}</Badge>
              </p>
            </div>
            <div className="my-1 h-px bg-[var(--ui-border)]" />
            <MenuItem icon={<UserRound size={14} />}>Signed in as {user.email.split("@")[0]}</MenuItem>
            <MenuItem icon={<LogOut size={14} />} onClick={onSignOut}>
              {signOutLabel}
            </MenuItem>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
