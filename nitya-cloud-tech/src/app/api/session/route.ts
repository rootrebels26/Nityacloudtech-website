import { NextResponse } from "next/server";

import {
  ADMIN_COOKIE,
  USER_COOKIE,
  buildSession,
  currentAdmin,
  currentUser,
  encodeSession,
  sessionCookieOptions,
} from "@/lib/adminSession";

export const runtime = "nodejs";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";
const STAFF_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "INSTRUCTOR"]);

/** POST /api/session { email, password } -> sets verified user cookie and staff cookie when role authorizes it. */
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

  const role = String(data?.user?.role || "USER");
  const isStaff = STAFF_ROLES.has(role);
  const encoded = encodeSession(buildSession(data.access_token, data.user.email, role));
  const opts = sessionCookieOptions(request);

  const response = NextResponse.json({
    success: true,
    user: {
      email: data.user.email,
      name: data.user.full_name,
      role,
      must_change_password: Boolean(data.user.must_change_password),
    },
    is_admin: ["SUPER_ADMIN", "ADMIN"].includes(role),
    is_staff: isStaff,
  });
  response.cookies.set(USER_COOKIE, encoded, opts);
  if (isStaff) {
    response.cookies.set(ADMIN_COOKIE, encoded, opts);
  } else {
    response.cookies.set(ADMIN_COOKIE, "", { ...opts, maxAge: 0 });
  }
  return response;
}

export async function GET() {
  const session = (await currentUser()) ?? (await currentAdmin());
  if (!session) return NextResponse.json({ success: false }, { status: 401 });

  let fullName: string | undefined;
  let phone: string | undefined;
  try {
    const upstream = await fetch(`${BACKEND_URL}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${session.token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (upstream.ok) {
      const profile = (await upstream.json().catch(() => ({}))) as {
        full_name?: string;
        phone?: string | null;
      };
      fullName = profile.full_name || undefined;
      phone = profile.phone || undefined;
    }
  } catch {
    // Fall back to cookie identity when backend profile fetch fails.
  }

  return NextResponse.json({
    success: true,
    user: {
      email: session.email,
      role: session.role,
      full_name: fullName,
      phone,
    },
  });
}

export async function DELETE(request: Request) {
  const session = (await currentUser()) ?? (await currentAdmin());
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
  const clearOpts = { ...sessionCookieOptions(request), maxAge: 0 };
  response.cookies.set(USER_COOKIE, "", clearOpts);
  response.cookies.set(ADMIN_COOKIE, "", clearOpts);
  return response;
}
