import { NextResponse } from "next/server";

import {
  USER_COOKIE,
  buildSession,
  encodeSession,
  sessionCookieOptions,
} from "@/lib/adminSession";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

/**
 * Student registration.
 *
 * Public signup is student-only: FastAPI creates the USER role itself and the
 * response is re-issued as an httpOnly session, so the browser never sees the
 * access token. Instructor and admin accounts cannot be created here.
 */
export async function POST(request: Request) {
  const payload = (await request.json().catch(() => null)) as
    | { full_name?: string; email?: string; password?: string; phone?: string; college_name?: string }
    | null;

  if (!payload?.full_name || !payload?.email || !payload?.password || !payload?.phone?.trim()) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Name, email, phone number and password are required." } },
      { status: 422 },
    );
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${BACKEND_URL}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: payload.full_name,
        email: payload.email,
        password: payload.password,
        phone: payload.phone || undefined,
      }),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "PROVIDER_UNAVAILABLE",
          message: "The account service is unreachable. Please try again.",
        },
      },
      { status: 503 },
    );
  }

  const body = await upstream.json().catch(() => ({}));

  if (!upstream.ok) {
    return NextResponse.json(body, { status: upstream.status });
  }

  const token = (body as { access_token?: string }).access_token;
  const user = (body as { user?: { email?: string; role?: string } }).user;

  if (!token || !user?.email) {
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Unexpected response from the account service." } },
      { status: 502 },
    );
  }

  const response = NextResponse.json({ user }, { status: 201 });
  const session = buildSession(token, user.email, user.role ?? "USER");
  response.cookies.set(USER_COOKIE, encodeSession(session), sessionCookieOptions(request));
  return response;
}
