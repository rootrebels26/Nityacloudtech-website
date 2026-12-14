import { NextResponse } from "next/server";

import {
  ADMIN_COOKIE,
  USER_COOKIE,
  buildSession,
  currentAdmin,
  encodeSession,
  sessionCookieOptions,
} from "@/lib/adminSession";

export const runtime = "nodejs";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";
// Staff-side roles: admins run the business, instructors run their courses.
const ADMIN_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "INSTRUCTOR"]);

/** POST /api/admin/session  { email, password } → sets the signed cookie. */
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
    // Never reveal whether the email exists.
    return NextResponse.json(
      { success: false, message: data?.error?.message || "Email or password is incorrect." },
      { status: upstream.status === 429 ? 429 : 401 },
    );
  }

  const role = data?.user?.role as string | undefined;
  if (!role || !ADMIN_ROLES.has(role)) {
    return NextResponse.json(
      { success: false, message: "This account does not have admin access." },
      { status: 403 },
    );
  }

  const response = NextResponse.json({
    success: true,
    user: {
      email: data.user.email,
      name: data.user.full_name,
      role,
      must_change_password: Boolean(data.user.must_change_password),
    },
  });
  const encoded = encodeSession(buildSession(data.access_token, data.user.email, role));
  const opts = sessionCookieOptions(request);
  response.cookies.set(ADMIN_COOKIE, encoded, opts);
  response.cookies.set(USER_COOKIE, encoded, opts);
  return response;
}

/** GET /api/admin/session → who am I (no token returned). */
export async function GET() {
  const session = await currentAdmin();
  if (!session) {
    return NextResponse.json({ success: false }, { status: 401 });
  }
  return NextResponse.json({
    success: true,
    user: { email: session.email, role: session.role },
    expiresAt: session.expiresAt,
  });
}

/** DELETE /api/admin/session → clear the cookie and revoke rotation. */
export async function DELETE(request: Request) {
  const session = await currentAdmin();
  if (session) {
    try {
      await fetch(`${BACKEND_URL}/api/v1/auth/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.token}` },
        cache: "no-store",
      });
    } catch {
      // Logging out locally is enough even if the API is unreachable.
    }
  }
  const response = NextResponse.json({ success: true });
  const clearOpts = { ...sessionCookieOptions(request), maxAge: 0 };
  response.cookies.set(ADMIN_COOKIE, "", clearOpts);
  response.cookies.set(USER_COOKIE, "", clearOpts);
  return response;
}
