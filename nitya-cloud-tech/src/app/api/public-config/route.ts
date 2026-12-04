import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const revalidate = 0;

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

/**
 * Public, non-secret configuration for client components (branding, feature
 * flags, whether an AI provider key is configured). Never proxies secrets.
 */
export async function GET() {
  try {
    const response = await fetch(`${BACKEND_URL}/api/v1/public/config`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      return NextResponse.json({ error: "unavailable" }, { status: 502 });
    }
    return NextResponse.json(await response.json());
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
