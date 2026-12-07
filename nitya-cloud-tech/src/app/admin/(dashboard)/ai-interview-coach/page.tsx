"use client";

import { ShieldCheck } from "lucide-react";

import StudentInterviewCoachPage from "@/app/dashboard/interview/page";
import { Alert } from "@/Components/ui";

export default function AdminInterviewCoachPage() {
  return (
    <div className="space-y-4">
      <Alert tone="info" title="Admin Unlimited Access · Same Student Experience">
        <span className="flex items-center gap-2 text-xs">
          <ShieldCheck size={14} />
          You are running the live AI Interview Coach with server-authoritative unlimited sessions,
          minutes, and template access. Zero student balances are consumed.
        </span>
      </Alert>
      <StudentInterviewCoachPage />
    </div>
  );
}
