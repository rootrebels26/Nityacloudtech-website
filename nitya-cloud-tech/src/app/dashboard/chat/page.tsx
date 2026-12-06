"use client";

import { BatchChatWorkspace } from "@/Components/chat/BatchChatWorkspace";

export default function StudentChatPage() {
  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
          Batch Group Chat
        </h1>
        <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
          Collaborate with peers, instructors, and support staff inside your enrolled course batch.
        </p>
      </header>
      <BatchChatWorkspace />
    </div>
  );
}
