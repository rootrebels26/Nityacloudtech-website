"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";

const Chatbot = dynamic(() => import("@/Components/Chatbot"), { ssr: false });

export default function ChatbotVisibility() {
  const pathname = usePathname();

  if (pathname !== "/") return null;

  return <Chatbot />;
}