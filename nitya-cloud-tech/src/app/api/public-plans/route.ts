import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

export async function GET() {
  try {
    const upstream = await fetch(`${BACKEND_URL}/api/v1/public/plans`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    const data = await upstream.json().catch(() => ({ items: [] }));
    return NextResponse.json(data, { status: upstream.status });
  } catch {
    return NextResponse.json({ items: [] }, { status: 503 });
  }
}
