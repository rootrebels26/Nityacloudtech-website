"use client";

import { BatchChatWorkspace } from "@/Components/chat/BatchChatWorkspace";

export default function AdminGroupChatPage() {
  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
          Course &amp; Batch Group Chat
        </h1>
        <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
          Admins retain an official Admin badge across all cohorts. Instructors participate and
          moderate only their assigned batches.
        </p>
      </header>
      <BatchChatWorkspace />
    </div>
  );
}
