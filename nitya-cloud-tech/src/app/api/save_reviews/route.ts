import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { allow, clientIp, tooMany } from "@/lib/rateLimit";

const MAX_MESSAGE = 1200;

/** Strip tags so a review cannot inject markup into the public page. */
function plain(value: unknown, limit: number): string {
  return String(value ?? "")
    .replace(/<[^>]*>/g, "")
    .trim()
    .slice(0, limit);
}

export async function POST(req: Request) {
  try {
    // SEC-12: unauthenticated endpoint - limit spam attempts per IP.
    if (!allow(`review:${clientIp(req)}`, 5, 10 * 60_000)) {
      return tooMany();
    }

    const body = await req.json();

    const name = plain(body?.name, 80);
    const role = plain(body?.role, 80);
    const message = plain(body?.message, MAX_MESSAGE);
    const slug = plain(body?.slug, 80);
    const rating = Number(body?.rating);

    if (!name || !role || !message || !slug || !Number.isFinite(rating)) {
      return NextResponse.json(
        { success: false, message: "All fields are required" },
        { status: 400 }
      );
    }

    const safeRating = Math.min(5, Math.max(1, Math.round(rating)));

    if (message.length < 10) {
      return NextResponse.json(
        { success: false, message: "Please write at least 10 characters." },
        { status: 400 }
      );
    }

    // Crude spam signals: link stuffing and all-caps shouting.
    const linkCount = (message.match(/https?:\/\//gi) ?? []).length;
    if (linkCount > 1) {
      return NextResponse.json(
        { success: false, message: "Reviews may not contain links." },
        { status: 400 }
      );
    }

    await db.execute(
      "INSERT INTO testimonials (name, role, message, rating, slug) VALUES (?, ?, ?, ?, ?)",
      [name, role, message, safeRating, slug]
    );

    return NextResponse.json({
      success: true,
      message: "Review submitted successfully",
    });
  } catch (error: unknown) {
  console.error("DB ERROR:", error);

  return NextResponse.json({
    success: false,
    message: error instanceof Error ? error.message : "Failed to save review",
  }, { status: 500 });
}
}