"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Batches have been retired in favor of direct Course + Instructor assignment.
 * Keep this route as a clean redirect so existing links never 404.
 */
export default function BatchesRedirectPage() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    router.replace(pathname?.startsWith("/instructor") ? "/instructor/courses" : "/admin/courses");
  }, [pathname, router]);

  return (
    <div className="p-6 text-sm text-[var(--ui-text-muted)]">
      Redirecting to courses...
    </div>
  );
}
