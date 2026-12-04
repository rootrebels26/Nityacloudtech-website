import { NextResponse } from "next/server";

import { currentAdmin, currentUser } from "@/lib/adminSession";

export const runtime = "nodejs";
const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

export async function POST(request: Request) {
  const session = (await currentUser()) ?? (await currentAdmin());
  if (!session) {
    return NextResponse.json({ success: false, message: "Sign in required." }, { status: 401 });
  }

  const payload = (await request.json().catch(() => null)) as {
    current_password?: string;
    new_password?: string;
  } | null;

  if (!payload?.current_password || !payload?.new_password) {
    return NextResponse.json(
      { success: false, message: "Current and new passwords are required." },
      { status: 400 },
    );
  }

  try {
    const upstream = await fetch(`${BACKEND_URL}/api/v1/auth/change-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const body = await upstream.json().catch(() => ({}));
    return NextResponse.json(body, { status: upstream.status });
  } catch {
    return NextResponse.json(
      { success: false, message: "Account service is unreachable." },
      { status: 503 },
    );
  }
}
