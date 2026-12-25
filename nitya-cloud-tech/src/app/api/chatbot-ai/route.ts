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
      signal: AbortSignal.timeout(25_000),
    });

    if (upstream.ok) {
      const data = (await upstream.json().catch(() => ({}))) as {
        success?: boolean;
        answer?: string;
      };
      if (data.answer) {
        return NextResponse.json({
          success: Boolean(data.success),
          answer: data.answer,
        });
      }
    }

    // Fallback to live public courses catalog if chat LLM endpoint timed out
    const coursesRes = await fetch(`${BACKEND_URL}/api/v1/public/courses`, {
      cache: "no-store",
      signal: AbortSignal.timeout(4_000),
    }).catch(() => null);

    if (coursesRes?.ok) {
      const body = (await coursesRes.json().catch(() => ({}))) as {
        items?: Array<{ title: string; slug: string; type: string; duration?: string; charge_price?: number; is_free_override?: boolean }>;
      };
      const items = body.items ?? [];
      if (items.length > 0) {
        const lines = items.map((c) => {
          const price = c.is_free_override || !c.charge_price ? "Free" : `INR ${Math.round(c.charge_price)}`;
          return `• ${c.title} — ${c.duration ? `${c.duration} | ` : ""}${price} | /courses/${c.slug}?type=${c.type}`;
        });
        return NextResponse.json({
          success: true,
          answer: `Here are our published programs:\n${lines.join("\n")}\n\nBrowse all at /courses`,
        });
      }
    }

    return NextResponse.json({
      success: false,
      answer: "Please use Contact Us below or visit /courses for detailed batch and course information.",
    });
  } catch {
    return NextResponse.json({
      success: false,
      answer: "Please use Contact Us below or visit /courses for detailed batch and course information.",
    });
  }
}
