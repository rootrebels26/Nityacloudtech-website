"use client";

import { ShieldCheck } from "lucide-react";

import StudentResumeBuilderPage from "@/app/dashboard/ai-resume-builder/page";
import { Alert } from "@/Components/ui";

export default function AdminResumeBuilderPage() {
  return (
    <div className="space-y-4">
      <Alert tone="info" title="Admin Unlimited Access · Same Student Experience">
        <span className="flex items-center gap-2 text-xs">
          <ShieldCheck size={14} />
          You are using the full AI Resume Studio with server-enforced unlimited generations, ATS
          checks, and exports. Zero student credits or balances are deducted.
        </span>
      </Alert>
      <StudentResumeBuilderPage />
    </div>
  );
}
