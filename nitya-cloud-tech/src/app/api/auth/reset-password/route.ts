import { NextResponse } from "next/server";

export const runtime = "nodejs";
const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

export async function POST(request: Request) {
  const payload = (await request.json().catch(() => null)) as {
    token?: string;
    new_password?: string;
  } | null;
  if (!payload?.token || !payload?.new_password) {
    return NextResponse.json(
      { success: false, message: "Token and new password are required." },
      { status: 400 },
    );
  }
  try {
    const upstream = await fetch(`${BACKEND_URL}/api/v1/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: payload.token.trim(),
        new_password: payload.new_password,
      }),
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
