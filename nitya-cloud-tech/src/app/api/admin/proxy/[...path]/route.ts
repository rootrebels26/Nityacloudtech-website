import { NextResponse } from "next/server";

import { currentAdmin } from "@/lib/adminSession";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";
const SAFE_SEGMENT = /^[a-zA-Z0-9._-]+$/;

type Ctx = { params: Promise<{ path: string[] }> };

/**
 * Authenticated pass-through to the FastAPI admin API.
 *
 * The access token stays in the httpOnly cookie: the browser can only reach
 * endpoints through this route, and FastAPI re-checks the role and permission
 * on every call. Nothing here is trusted for authorization.
 */
async function forward(request: Request, ctx: Ctx): Promise<Response> {
  const session = await currentAdmin();
  if (!session) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Please sign in again." } },
      { status: 401 },
    );
  }

  const { path } = await ctx.params;
  if (!path.length || path.some((s) => !s || s === "." || s === ".." || !SAFE_SEGMENT.test(s))) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "Invalid API path." } },
      { status: 404 },
    );
  }

  const search = new URL(request.url).search;
  const target = `${BACKEND_URL}/api/v1/admin/${path.join("/")}${search}`;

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
      redirect: "manual",
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "PROVIDER_UNAVAILABLE",
          message: "The business API is unreachable. Please try again.",
        },
      },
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
export const PUT = forward;
export const DELETE = forward;
