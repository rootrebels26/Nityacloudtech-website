"use client";

import { usePathname } from "next/navigation";
import Chatbot from "@/Components/Chatbot";

export default function ChatbotVisibility() {
  const pathname = usePathname();

  if (pathname !== "/") return null;

  return <Chatbot />;
}