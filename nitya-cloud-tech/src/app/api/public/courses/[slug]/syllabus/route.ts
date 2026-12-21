import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

export async function GET(
  request: Request,
  ctx: { params: Promise<{ slug: string }> },
) {
  const { slug } = await ctx.params;
  let cleanSlug = slug;
  try {
    cleanSlug = decodeURIComponent(slug);
  } catch {
    // keep raw slug if malformed
  }
  const url = new URL(request.url);
  const type = url.searchParams.get("type");
  const qs = type ? `?type=${encodeURIComponent(type)}` : "";

  try {
    const upstream = await fetch(
      `${BACKEND_URL}/api/v1/public/courses/${encodeURIComponent(cleanSlug)}/syllabus${qs}`,
      { cache: "no-store", signal: AbortSignal.timeout(15_000) },
    );
    if (!upstream.ok) {
      return NextResponse.json(
        { error: { message: "Syllabus PDF not found." } },
        { status: upstream.status },
      );
    }
    const bytes = await upstream.arrayBuffer();
    const headers = new Headers({
      "Content-Type": upstream.headers.get("content-type") || "application/pdf",
      "Cache-Control": "no-store",
    });
    const disposition = upstream.headers.get("content-disposition");
    if (disposition) headers.set("Content-Disposition", disposition);
    return new NextResponse(bytes, { status: 200, headers });
  } catch {
    return NextResponse.json(
      { error: { message: "Could not load syllabus PDF." } },
      { status: 503 },
    );
  }
}
