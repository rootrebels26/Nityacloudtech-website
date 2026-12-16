import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("slug")?.trim();
  const type = searchParams.get("type")?.trim() || "live";
  if (!slug) {
    return NextResponse.json({ error: { message: "Course slug is required." } }, { status: 400 });
  }
  try {
    const upstream = await fetch(
      `${BACKEND_URL}/api/v1/public/courses/${encodeURIComponent(slug)}?type=${encodeURIComponent(type)}`,
      { cache: "no-store", signal: AbortSignal.timeout(5000) },
    );
    const data = await upstream.json().catch(() => ({}));
    return NextResponse.json(data, { status: upstream.status });
  } catch {
    return NextResponse.json({ error: { message: "Could not load course." } }, { status: 503 });
  }
}
