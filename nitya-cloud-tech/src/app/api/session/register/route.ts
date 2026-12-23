import { NextResponse } from "next/server";

import {
  ADMIN_COOKIE,
  USER_COOKIE,
  buildSession,
  encodeSession,
  sessionCookieOptions,
} from "@/lib/adminSession";

export const runtime = "nodejs";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

export async function POST(request: Request) {
  let body: { full_name?: string; email?: string; phone?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, message: "Invalid request." }, { status: 400 });
  }

  try {
    const upstream = await fetch(`${BACKEND_URL}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: (body.full_name || "").trim(),
        email: (body.email || "").trim().toLowerCase(),
        phone: (body.phone || "").trim() || undefined,
        password: body.password || "",
      }),
      cache: "no-store",
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return NextResponse.json(
        {
          success: false,
          message: data?.error?.message || "Could not create your account.",
        },
        { status: upstream.status },
      );
    }

    const role = String(data?.user?.role || "USER");
    const encoded = encodeSession(buildSession(data.access_token, data.user.email, role));
    const opts = sessionCookieOptions(request);

    const response = NextResponse.json({
      success: true,
      user: {
        email: data.user.email,
        name: data.user.full_name,
        phone: data.user.phone || body.phone || "",
        role,
      },
    });
    response.cookies.set(USER_COOKIE, encoded, opts);
    response.cookies.set(ADMIN_COOKIE, "", { ...opts, maxAge: 0 });
    return response;
  } catch {
    return NextResponse.json(
      { success: false, message: "The API is unreachable. Please try again." },
      { status: 503 },
    );
  }
}
