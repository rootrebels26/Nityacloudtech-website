import { NextResponse } from "next/server";

export const runtime = "nodejs";
const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

export async function POST(request: Request) {
  const payload = (await request.json().catch(() => null)) as {
    email?: string;
    otp?: string;
    token?: string;
    new_password?: string;
  } | null;

  const hasOtpOrToken = Boolean(payload?.otp?.trim() || payload?.token?.trim());
  if (!hasOtpOrToken || !payload?.new_password) {
    return NextResponse.json(
      { success: false, message: "OTP and new password are required." },
      { status: 400 },
    );
  }

  try {
    const upstream = await fetch(`${BACKEND_URL}/api/v1/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: payload.email?.trim().toLowerCase() || undefined,
        otp: payload.otp?.trim() || undefined,
        token: payload.token?.trim() || undefined,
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
