import { NextResponse } from "next/server";

import { allow, clientIp, tooMany } from "@/lib/rateLimit";

const MAX_QUESTION_LENGTH = 600;
const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

export async function POST(req: Request) {
  try {
    if (!allow(`chatbot:${clientIp(req)}`, 20, 60_000)) {
      return tooMany();
    }

    const { question, selectedInterest } = (await req.json()) as {
      question?: string;
      selectedInterest?: string;
    };

    if (!question || question.trim().length < 2) {
      return NextResponse.json(
        { success: false, message: "Please enter a valid question." },
        { status: 400 },
      );
    }

    if (question.length > MAX_QUESTION_LENGTH) {
      return NextResponse.json(
        {
          success: false,
          message: `Please keep your question under ${MAX_QUESTION_LENGTH} characters.`,
        },
        { status: 400 },
      );
    }

    const upstream = await fetch(`${BACKEND_URL}/api/v1/public/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: question.trim(),
        selected_interest: selectedInterest || undefined,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });

    if (upstream.ok) {
      const data = (await upstream.json().catch(() => ({}))) as {
        success?: boolean;
        answer?: string;
      };
      return NextResponse.json({
        success: Boolean(data.success),
        answer:
          data.answer || "Please connect with our team on WhatsApp for more details.",
      });
    }

    return NextResponse.json({
      success: false,
      answer: "Please connect with our team on WhatsApp for detailed batch and course information.",
    });
  } catch {
    return NextResponse.json({
      success: false,
      answer: "Sorry, I couldn't answer right now. Please connect with our team on WhatsApp.",
    });
  }
}
