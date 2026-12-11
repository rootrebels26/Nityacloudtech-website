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
    <div className="y2k-artboard-grid min-h-screen w-full overflow-x-clip bg-[#FAF8FF] text-[#111111]">
      {navbar}
      <div className="w-full">{children}</div>
    </div>
  );
}
