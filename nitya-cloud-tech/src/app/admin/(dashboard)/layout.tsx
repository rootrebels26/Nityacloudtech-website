import { redirect } from "next/navigation";

import AdminShell from "@/Components/shell/admin-shell";
import { currentAdmin } from "@/lib/adminSession";

export const dynamic = "force-dynamic";

/**
 * Server-side guard for every admin screen.
 *
 * `/admin/login` lives outside this route group on purpose, so the login page
 * is reachable while everything else requires a verified session. The shell is
 * only presentation; FastAPI re-checks the role on every request.
 */
export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await currentAdmin();
  if (!session) {
    redirect("/admin/login");
  }

  return (
    <AdminShell email={session.email} role={session.role}>
      {children}
    </AdminShell>
  );
}
