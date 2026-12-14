import { redirect } from "next/navigation";

import LearnerShell from "@/Components/shell/learner-shell";
import { currentAdmin, currentUser } from "@/lib/adminSession";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = (await currentUser()) ?? (await currentAdmin());
  if (!session) {
    redirect("/login");
  }
  if (session.role === "INSTRUCTOR") {
    redirect("/instructor");
  }

  return (
    <LearnerShell email={session.email} role={session.role}>
      {children}
    </LearnerShell>
  );
}
