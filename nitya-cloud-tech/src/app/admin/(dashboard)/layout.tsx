import { redirect } from "next/navigation";

import AdminShell from "@/Components/shell/admin-shell";
import { currentAdmin } from "@/lib/adminSession";

export const dynamic = "force-dynamic";

/**
 * Server-side guard for every admin screen.
 *
 * Unified `/login` handles Student, Instructor, and Admin authentication cleanly;
 * unauthenticated requests to `/admin/*` redirect to `/login`.
 */
export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await currentAdmin();
  if (!session) {
    redirect("/login");
  }
  if (session.role === "INSTRUCTOR") {
    redirect("/instructor");
  }
  if (session.role !== "ADMIN" && session.role !== "SUPER_ADMIN") {
    redirect("/dashboard");
  }

  return (
    <AdminShell email={session.email} role={session.role}>
      {children}
    </AdminShell>
  );
}
