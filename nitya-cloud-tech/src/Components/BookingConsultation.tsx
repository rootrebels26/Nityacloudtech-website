"use client";

import { PopupModal } from "react-calendly";
import { useState, useSyncExternalStore } from "react";
import { CalendarDays } from "lucide-react";

const subscribe = () => () => {};

export default function BookMeetingButton() {
  const [open, setOpen] = useState(false);
  const rootElement = useSyncExternalStore(
    subscribe,
    () => document.body,
    () => null,
  );

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-6 py-3 text-sm font-semibold text-white transition-all duration-300 hover:bg-blue-800"
      >
        <CalendarDays size={16} />
        Book a Meeting
      </button>

      {rootElement && (
        <PopupModal
          url="https://calendly.com/freelancedwbi/discovery-call"
          open={open}
          onModalClose={() => setOpen(false)}
          rootElement={rootElement}
        />
      )}
    </>
  );
}