import { NextResponse } from "next/server";

const API_BASE =
  process.env.API_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const qs = searchParams.toString();
  const target = `${API_BASE}/api/v1/public/courses${qs ? `?${qs}` : ""}`;
  try {
    const upstream = await fetch(target, { cache: "no-store" });
    const data = await upstream.json();
    return NextResponse.json(data, { status: upstream.status });
  } catch {
    return NextResponse.json({ items: [] }, { status: 200 });
  }
}
