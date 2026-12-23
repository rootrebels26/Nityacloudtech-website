import { NextResponse } from "next/server";

import { currentUser } from "@/lib/adminSession";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";
const SAFE_SEGMENT = /^[a-zA-Z0-9._-]+$/;

const ALLOWED_PREFIXES = new Set(["orders", "payments", "guest-checkout"]);

type Ctx = { params: Promise<{ path: string[] }> };

async function forward(request: Request, ctx: Ctx): Promise<Response> {
  const { path } = await ctx.params;
  if (
    !path.length ||
    !ALLOWED_PREFIXES.has(path[0]) ||
    path.some((s) => !s || s === "." || s === ".." || !SAFE_SEGMENT.test(s))
  ) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "Unknown checkout path." } },
      { status: 404 },
    );
  }

  const session = await currentUser().catch(() => null);
  const search = new URL(request.url).search;
  const target = `${BACKEND_URL.replace(/\/+$/, "")}/api/v1/${path.join("/")}${search}`;

  const headers: Record<string, string> = {};
  if (session?.token) {
    headers["Authorization"] = `Bearer ${session.token}`;
  }

  let body: BodyInit | undefined;
  if (request.method !== "GET" && request.method !== "HEAD") {
    const contentType = request.headers.get("content-type") || "";
    if (contentType) headers["Content-Type"] = contentType;
    const buffer = Buffer.from(await request.arrayBuffer());
    if (buffer.length > 0) body = new Uint8Array(buffer);
  }

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    return NextResponse.json(
      { error: { code: "PROVIDER_UNAVAILABLE", message: "Checkout service is unavailable." } },
      { status: 503 },
    );
  }

  const bytes = await upstream.arrayBuffer();
  return new NextResponse(bytes, {
    status: upstream.status,
    headers: {
      "Content-Type": upstream.headers.get("content-type") || "application/json",
      "Cache-Control": "no-store",
    },
  });
}

export const GET = forward;
export const POST = forward;
