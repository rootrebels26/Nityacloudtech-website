import { NextResponse } from "next/server";

import { currentAdmin, currentUser } from "@/lib/adminSession";
import { resolveUserProxyTarget } from "@/lib/proxyPaths";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

type Ctx = { params: Promise<{ path: string[] }> };

/**
 * Authenticated pass-through for the student area (`/me/*`, `/resumes/*`, `/interviews/*`).
 * The token stays in the httpOnly cookie; FastAPI re-checks ownership and entitlement.
 */
async function forward(request: Request, ctx: Ctx): Promise<Response> {
  const session = (await currentUser()) ?? (await currentAdmin());
  if (!session) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Please sign in again." } },
      { status: 401 },
    );
  }

  const { path } = await ctx.params;
  const search = new URL(request.url).search;
  const target = resolveUserProxyTarget(BACKEND_URL, path, search);
  if (!target) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "Unknown API path." } },
      { status: 404 },
    );
  }

  const headers: Record<string, string> = { Authorization: `Bearer ${session.token}` };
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
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    return NextResponse.json(
      { error: { code: "PROVIDER_UNAVAILABLE", message: "The API is unreachable." } },
      { status: 503 },
    );
  }

  const bytes = await upstream.arrayBuffer();
  const responseHeaders = new Headers({
    "Content-Type": upstream.headers.get("content-type") || "application/json",
    "Cache-Control": "no-store",
  });
  const disposition = upstream.headers.get("content-disposition");
  if (disposition) responseHeaders.set("Content-Disposition", disposition);

  return new NextResponse(bytes, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export const GET = forward;
export const POST = forward;
export const PATCH = forward;
export const DELETE = forward;
