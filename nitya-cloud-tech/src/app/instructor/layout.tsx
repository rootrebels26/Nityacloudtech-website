import { redirect } from "next/navigation";

import AdminShell from "@/Components/shell/admin-shell";
import { currentAdmin } from "@/lib/adminSession";

export const dynamic = "force-dynamic";

/**
 * Server-side guard for every instructor screen (`/instructor/*`).
 */
export default async function InstructorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await currentAdmin();
  if (!session) {
    redirect("/login");
  }
  if (
    session.role !== "INSTRUCTOR" &&
    session.role !== "ADMIN" &&
    session.role !== "SUPER_ADMIN"
  ) {
    redirect("/dashboard");
  }

  return (
    <AdminShell email={session.email} role={session.role}>
      {children}
    </AdminShell>
  );
}
