import { NextResponse } from "next/server";

export const runtime = "nodejs";
const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

export async function POST(request: Request) {
  const payload = (await request.json().catch(() => null)) as { email?: string } | null;
  if (!payload?.email) {
    return NextResponse.json(
      { success: false, message: "Please enter your email address." },
      { status: 400 },
    );
  }
  try {
    const upstream = await fetch(`${BACKEND_URL}/api/v1/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: payload.email.trim() }),
      cache: "no-store",
    });
    const body = await upstream.json().catch(() => ({}));
    return NextResponse.json(body, { status: upstream.status });
  } catch {
    return NextResponse.json(
      { success: false, message: "Account service is unreachable. Please try again." },
      { status: 503 },
    );
  }
}
