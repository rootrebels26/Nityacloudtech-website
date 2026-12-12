"use client";

import React from "react";
import { usePathname } from "next/navigation";

export default function Y2KCanvasShell({
  children,
  navbar,
}: {
  children: React.ReactNode;
  navbar?: React.ReactNode;
}) {
  const pathname = usePathname();

  const isPortal =
    pathname?.startsWith("/dashboard") || pathname?.startsWith("/admin");

  if (isPortal) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-white text-[#111827]">
      {navbar}
      {children}
    </div>
  );
}
