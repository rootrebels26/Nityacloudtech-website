"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { CheckCircle2, MessageCircle } from "lucide-react";

type RecordedAccessTopBarProps = {
  whatsappLink?: string;
  onRemoveAccess: () => void;
};

export default function RecordedAccessTopBar({
  onRemoveAccess,
}: RecordedAccessTopBarProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-5 py-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 size={22} className="text-emerald-400 mt-0.5" />
          <div>
            <p className="text-white font-semibold">Access Verified</p>
            <p className="text-sm text-slate-300">
              You now have lifetime access to this recorded course.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/dashboard/chat"
            className="px-4 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/20 text-emerald-200 hover:bg-emerald-500/20 transition text-sm font-medium flex items-center gap-2"
          >
            <MessageCircle size={16} />
            Open Course Chat
          </Link>

          <button
            onClick={onRemoveAccess}
            className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10 transition text-sm"
          >
            Remove Access
          </button>
        </div>
      </div>
    </motion.div>
  );
}