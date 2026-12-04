import { NextResponse } from "next/server";

import {
  USER_COOKIE,
  buildSession,
  currentUser,
  encodeSession,
  sessionCookieOptions,
} from "@/lib/adminSession";

export const runtime = "nodejs";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

/** POST /api/session { email, password } → student session cookie. */
export async function POST(request: Request) {
  let body: { email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, message: "Invalid request." }, { status: 400 });
  }

  if (!body.email || !body.password) {
    return NextResponse.json(
      { success: false, message: "Email and password are required." },
      { status: 400 },
    );
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${BACKEND_URL}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: body.email, password: body.password }),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "The API is unreachable. Please try again." },
      { status: 503 },
    );
  }

  const data = await upstream.json().catch(() => ({}));
  if (!upstream.ok) {
    return NextResponse.json(
      { success: false, message: data?.error?.message || "Email or password is incorrect." },
      { status: upstream.status === 429 ? 429 : 401 },
    );
  }

  const response = NextResponse.json({
    success: true,
    user: {
      email: data.user.email,
      name: data.user.full_name,
      role: data.user.role,
      must_change_password: Boolean(data.user.must_change_password),
    },
    is_admin: ["SUPER_ADMIN", "ADMIN"].includes(data.user.role),
  });
  response.cookies.set(
    USER_COOKIE,
    encodeSession(buildSession(data.access_token, data.user.email, data.user.role)),
    sessionCookieOptions(),
  );
  return response;
}

export async function GET() {
  const session = await currentUser();
  if (!session) return NextResponse.json({ success: false }, { status: 401 });
  return NextResponse.json({ success: true, user: { email: session.email, role: session.role } });
}

export async function DELETE() {
  const session = await currentUser();
  if (session) {
    try {
      await fetch(`${BACKEND_URL}/api/v1/auth/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.token}` },
        cache: "no-store",
      });
    } catch {
      // Local logout is enough if the API is unreachable.
    }
  }
  const response = NextResponse.json({ success: true });
  response.cookies.set(USER_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 });
  return response;
}
