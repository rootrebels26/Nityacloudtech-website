"use client";

import { PopupModal } from "react-calendly";
import { useState, useSyncExternalStore } from "react";
import { CalendarDays } from "lucide-react";

const subscribe = () => () => {};

export default function BookMeetingButton() {
  const [open, setOpen] = useState(false);
  const rootElement = useSyncExternalStore(
    subscribe,
    () => document.getElementById("__next") ?? document.body,
    () => null,
  );

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="y2k-btn-accent inline-flex items-center gap-2 px-6 py-3 text-sm"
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