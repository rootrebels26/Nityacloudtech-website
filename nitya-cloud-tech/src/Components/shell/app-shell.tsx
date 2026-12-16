"use client";

import Link from "next/link";
import * as React from "react";

import { Button, ToastProvider } from "@/Components/ui";
import { cn } from "@/Components/ui/cn";

import Sidebar from "./sidebar";
import Topbar from "./topbar";
import type { NavGroup, ShellNotification, ShellUser } from "./types";

export default function AppShell({
  productName,
  productTagline,
  homeHref,
  nav,
  user,
  notifications = [],
  onMarkAllRead,
  onSignOut,
  signOutLabel,
  defaultCollapsed = false,
  hoverExpand = false,
  children,
}: {
  productName: string;
  productTagline: string;
  homeHref: string;
  nav: NavGroup[];
  user: ShellUser;
  notifications?: ShellNotification[];
  onMarkAllRead?: () => void;
  onSignOut: () => void;
  signOutLabel?: string;
  defaultCollapsed?: boolean;
  hoverExpand?: boolean;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = React.useState(defaultCollapsed);
  const [hovered, setHovered] = React.useState(false);
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  React.useEffect(() => {
    const saved = window.localStorage.getItem("nct:sidebar-collapsed");
    if (saved === "1") setCollapsed(true);
    else if (saved === "0" && !hoverExpand) setCollapsed(false);
  }, [hoverExpand]);

  const toggle = () => {
    setHovered(false);
    setCollapsed((current) => {
      window.localStorage.setItem("nct:sidebar-collapsed", current ? "0" : "1");
      return !current;
    });
  };

  const effectiveCollapsed = collapsed && !(hoverExpand && hovered);

  return (
    <ToastProvider>
      <div className="product-scope">
        <div className="flex min-h-screen flex-col bg-[var(--ui-bg)]">
          <Topbar
            productName={productName}
            productTagline={productTagline}
            homeHref={homeHref}
            nav={nav}
            user={user}
            notifications={notifications}
            onMarkAllRead={onMarkAllRead}
            onOpenDrawer={() => setDrawerOpen(true)}
            onSignOut={onSignOut}
            signOutLabel={signOutLabel}
          />

          <div className="flex min-h-0 flex-1">
            <aside
              onMouseEnter={() => hoverExpand && setHovered(true)}
              onMouseLeave={() => hoverExpand && setHovered(false)}
              className={cn(
                "sticky top-14 hidden h-[calc(100vh-3.5rem)] shrink-0 overflow-hidden border-r border-[var(--ui-border)] bg-[var(--ui-surface)] transition-[width] duration-300 ease-out lg:block",
                effectiveCollapsed ? "w-[68px]" : "w-[248px]",
              )}
            >
              <Sidebar
                productName={productName}
                productTagline={productTagline}
                homeHref={homeHref}
                nav={nav}
                collapsed={effectiveCollapsed}
                onToggleCollapse={toggle}
                onSignOut={onSignOut}
                signOutLabel={signOutLabel}
              />
            </aside>

            {drawerOpen ? (
              <div className="fixed inset-0 z-[75] lg:hidden">
                <div
                  className="absolute inset-0 bg-[#0b1526]/45"
                  onClick={() => setDrawerOpen(false)}
                  aria-hidden="true"
                />
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Navigation menu"
                  className="ui-rise absolute inset-y-0 left-0 w-[84%] max-w-xs bg-[var(--ui-surface)] shadow-[var(--ui-shadow-lg)]"
                >
                  <Sidebar
                    productName={productName}
                    productTagline={productTagline}
                    homeHref={homeHref}
                    nav={nav}
                    collapsed={false}
                    showBrandHeader
                    onSignOut={onSignOut}
                    onNavigate={() => setDrawerOpen(false)}
                    signOutLabel={signOutLabel}
                  />
                </div>
              </div>
            ) : null}

            <div className="flex min-w-0 flex-1 flex-col">
              <main className="mx-auto w-full max-w-[1680px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
                {children}
              </main>

              <footer className="mx-auto w-full max-w-[1680px] px-4 pb-6 pt-2 sm:px-6 lg:px-8">
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ui-border)] pt-3 text-[11px] text-[var(--ui-text-subtle)]">
                  <span>© {new Date().getFullYear()} Nitya CloudTech</span>
                  <span className="flex items-center gap-3">
                    <Link href="/" className="hover:text-[var(--ui-text)]">
                      Public site
                    </Link>
                    <Link href="/pricing" className="hover:text-[var(--ui-text)]">
                      Pricing
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-[11px]"
                      onClick={onSignOut}
                    >
                      {signOutLabel ?? "Sign out"}
                    </Button>
                  </span>
                </div>
              </footer>
            </div>
          </div>
        </div>
      </div>
    </ToastProvider>
  );
}
